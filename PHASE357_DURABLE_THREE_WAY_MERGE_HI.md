# Phase357 — Multi-Device Kundli Revision/Conflict Repair

दिनांक: 16 नवंबर 2026

## समस्या

पिछले Cloud listener में `sameCloudKundliFacts(local, remote) === false` होने पर रिकॉर्ड सीधे conflict में चला जाता था। `acknowledgedCloudRevisions` सिर्फ JavaScript memory में रखा जाता था और login/sign-out/restart पर साफ हो जाता था। इसके कारण दूसरे डिवाइस का सामान्य बदलाव भी उसी डिवाइस पर स्थानीय बदलाव न होने के बावजूद conflict बन जाता था। `syncAllLocalDataToCloud()` पहले upload करता था, इसलिए listener तक पहुँचने से पहले ही conflict बन सकता था।

## लागू समाधान

1. **Persistent per-record baseline:** `cloudSyncEngine.ts` में `jyotish_cloud_revision_baseline_v1_<localOwner>/<firebaseUid>/<kundliId>` के अंतर्गत पिछला स्वीकार किया हुआ `clientUpdatedAt` और canonical facts का SHA-256 fingerprint सुरक्षित रहता है। मूल नाम, जन्मतिथि, समय, coordinates और notes journal में नहीं रखे जाते। Storage audit में नई scoped-key prefix शामिल है। यह journal encrypted backup से जानबूझकर बाहर है ताकि दूसरे डिवाइस का आधार अंधाधुंध restore न हो।
2. **Three-way comparison:** BASE (पिछला verified cloud), LOCAL (वर्तमान local) और REMOTE (Firestore का वर्तमान दस्तावेज) की तुलना। LOCAL = BASE और REMOTE अलग हो तो validated download; REMOTE = BASE और LOCAL अलग हो तो transaction के भीतर सुरक्षित upload; दोनों बदले हों तो conflict। पहले से समान LOCAL/REMOTE की स्थिति में baseline refresh किया जाता है।
3. **Listener:** सिर्फ server-backed, non-pending writes से confirmed updates आयात। पहले से मौजूद local record को केवल ऊपर के नियमों के अनुरूप `saveKundliRecord()` के birth/time/location validation और owner guard से update किया जाता है। नई cloud-only Kundli के import का व्यवहार बरकरार है।
4. **Restart:** Memory का revision cache साफ होने से disk पर रखी owner/UID-scoped baseline नहीं मिटती। सिंक शुरू होने पर उसी verified पहचान के लिए पिछला आधार दोबारा पढ़ा जाता है।
5. **Concurrency:** Firestore transaction में remote read के बाद और create/update write से पहले local owner, current record facts, pending deletion और Firebase identity फिर जाँची जाती है। दूसरे account की baseline मान्य नहीं होती।
6. **Deletion:** पुराने Phase355/356 की tombstone तथा टिकाऊ pending-delete रोक यथावत है। Confirmed cloud deletion के बाद उसी ID की baseline best-effort हटाई जाती है; tombstone स्थायी रहता है।

### स्पष्ट सुरक्षा सीमाएँ

- पहले से अलग local और remote रिकॉर्ड के लिए **पुरानी verified baseline उपलब्ध न हो** तो स्वचालित overwrite नहीं होगा; manual conflict आवश्यक रहेगा। यह पुराने version से सुरक्षित migration है, regression नहीं।
- यदि दो उपकरणों ने एक साथ वास्तविक chart facts बदले, तो automatic field-level merge नहीं किया गया है; दोनों प्रतियाँ सुरक्षित रखकर conflict दिखता है।
- Firebase `clientUpdatedAt` की भरोसेमंदता सीमित है; baseline facts का fingerprint और Firestore transaction भी compare होते हैं। बिना प्रमाण revision match करके data overwrite नहीं किया जाता।
- `localStorage` journal unavailable/corrupt होने पर sync fail-closed रहता है।

## परीक्षण

- नए Phase357 mocked-runtime tests **13/13 PASS**: प्रारम्भिक baseline, privacy, दूसरे डिवाइस का सामान्य बदलाव, restart, offline local edit, concurrent edits, missing/corrupt baseline, stale cache/pending writes, UID guard, लगातार revisions, बाद की local edit, cloud-only import।
- पूरे उपलब्ध `.mjs` suite **1,360 PASS / 0 FAIL / 0 SKIP** (`node --experimental-strip-types --test --test-concurrency=4 src/tests/*.test.mjs`; local compiler path `JGB_TS_COMPILER_PATH` supplied)। पुराने static assertions को नए वास्तविक सुरक्षा guards से जोड़ा गया; कोई test हटाया या skip नहीं किया गया।
- TypeScript parser: **823 `.ts/.tsx/.mts/.cts` source files, 0 syntax errors** (TypeScript 5.8.3 local compiler)।
- Full `tsc -p tsconfig.json` नहीं चल सका: `vite/client` types इस वातावरण में इंस्टॉल नहीं। Full `npm test`, `npm run build`, Android APK तथा live Firebase multi-device E2E **अप्रमाणित** हैं।
- आवश्यक 9 font binaries अभी भी source ZIP में नहीं हैं; पिछली तरह font preparation अलग चाहिए।

## Production से पहले

Node 24.12+ पर dependencies (`npm ci`) व fonts की तैयारी, full `npm test` और `npm run build` चलाएँ। Staging Firebase पर दो अलग डिवाइस और एक ही Google खाते के साथ चार scenarios जाँचें: (i) सिर्फ दूसरे डिवाइस पर edit, (ii) offline local-only edit, (iii) दोनों डिवाइसों पर edit, (iv) restart और फिर sync। पुराने tombstone rules Firebase पर पहले से deploy होने चाहिए।

## बदले/नए स्रोत

- `src/engine/cloudSyncEngine.ts`
- `src/engine/kundliStorageEngine.ts`
- `src/tests/phase264DataProtection.test.mjs`
- `src/tests/phase354CloudAccountIsolation.test.mjs`
- `src/tests/phase354CloudSyncRuntime.test.mjs`
- `src/tests/phase357CloudRevisionBaselineRuntime.test.mjs` (नया)
- `PHASE357_DURABLE_THREE_WAY_MERGE_HI.md` (यह रिपोर्ट)

कुंडली-गणना, PDF लेआउट, वास्तु-नियम और ज्योतिषीय सूत्र नहीं बदले गए।
