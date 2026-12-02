# JGB Phase363 — Cloud Profile Remote-First Data Safety (F-01 और F-02)

**तारीख:** 16 नवम्बर 2026  
**इनपुट:** `JGB_Phase362_Vastu_Corrupt_Storage_Protected_Full_Source.zip`  
**उद्देश्य:** Deep Audit के सात दोषों में **केवल F-01 (private contact overwrite)** और **F-02 (customization overwrite)** को सीमित, नियंत्रित चरण में ठीक करना। अन्य पाँच दोष अभी खुले हैं।

## 1. पहले की स्थिति

- `ensureParentUserProfileSynced()` मौजूदा `/users/{uid}` दस्तावेज़ को पढ़कर भी नया `customizationJson` (`{}` सहित) लिखता था; नए डिवाइस पर पुरानी settings मिट सकती थीं।
- `/users/{uid}/private/contact` में हर login/sync पर स्थानीय `phone`/`organization` से निकले `phone`, `whatsapp`, `address` लिखे जाते थे, भले ही वे इस डिवाइस पर खाली हों।
- कोई सत्यापित Cloud-to-local profile baseline नहीं थी और दो डिवाइसों की simultaneous edits के लिए compare-and-set नहीं था।

## 2. Phase363 source परिवर्तन

### `src/engine/cloudSyncEngine.ts`

- पहले मौजूदा Cloud public/private document पढ़ा जाता है। **Existing profile पर खाली/local fallback से सभी fields को लिखना बंद** किया गया।
- नए/साफ डिवाइस पर `customization` key अनुपस्थित हो तो वैध Cloud JSON localStorage में वापस रखी जाती है; readback और account identity सत्यापित होती है।
- Cloud profile न होने पर create path सुरक्षित रखा गया। Existing profile पर केवल पहले स्वीकार किए गए, उसी local owner + Firebase UID से जुड़े baseline के आधार पर customization update किया जाता है।
- **Three-way compare:** (1) स्वीकृत BASE digest, (2) स्थानीय field, (3) वर्तमान Cloud field। यदि केवल स्थानीय field बदली हो और remote अभी BASE हो, तो `runTransaction` में वर्तमान दस्तावेज़ और identity दोबारा जाँचकर सिर्फ वही field अपडेट होती है। यदि केवल remote बदला हो, तो local field अपडेट होती है। दोनों बदलें तो conflict/warning; कोई automatic overwrite नहीं।
- बिना baseline के पहले से अलग स्थानीय और Cloud customization को दोनों जगह सुरक्षित छोड़ दिया जाता है; नया login अनुमान से किसी एक प्रति को प्राथमिकता नहीं देता।
- Private contact में `phone` और `address` को स्वतंत्र रूप से merge किया गया। **WhatsApp का अलग local field उपलब्ध नहीं है**, अतः पहले से मौजूद Cloud WhatsApp को फोन से फिर नहीं लिखा जाता।
- Profile और contact के पुराने baseline raw values की जगह अलग account-scoped **SHA-256 digest** के रूप में रखे जाते हैं; journal में phone/address/customization का पूरा plaintext नहीं रहता।
- Global customization की account-owner marker बनाई गई। दूसरी account identity पर पहले खाते की settings Cloud में नहीं चढ़ेंगी, **भले ही नए Google खाते का public profile अभी मौजूद न हो**; पूर्ण per-account UI customization isolation अभी अलग कार्य है।
- Cloud public `locationName` को private स्थानीय `organization/address` का replacement नहीं माना गया। केवल स्थानीय branding में ग़ायब professionalName/designation भरने की अनुमति है।
- Profile warnings अंतिम full sync state में दिखती हैं; उन्हें सामान्य Kundli conflict से अलग रखा गया है।
- Cloud account-switch, invalid schema, corrupt journal, invalid JSON, localStorage write failure और transaction के बीच बदलते Cloud/local state पर fail-closed behavior है।

### `src/engine/cloudKundliConflictPolicy.ts`

- मौजूदा सत्यापित SHA-256 implementation को सामान्य text digest helper `sha256TextSync` के रूप में पुन: उपयोग किया। पुराने Kundli deletion/revision digests का canonical input और output अपरिवर्तित रखा गया।

### `src/engine/kundliStorageEngine.ts`

- Storage audit में नए account-scoped profile-baseline keys तथा customization owner marker को पहचाना जाता है; इन्हें अन्य ग्राहकों की कुंडली-keys नहीं माना जाता।

### Tests

- नया `src/tests/phase363CloudProfileRemoteFirstRuntime.test.mjs`: **25 runtime tests**, वास्तविक transpiled Cloud sync engine, mock Firestore transactions, दो accounts/devices, restart, network/storage failures, conflict cases, phone/WhatsApp/address और SHA-256 journal पर।
- पुराना `phase359CloudCustomizationJsonIntegrity.test.mjs` test harness अब असली Conflict Policy helper प्रदान करता है; Phase359 की JSON size/security assertions यथावत हैं।

## 3. सत्यापन

- 25/25 नए Phase363 tests: **PASS**।
- सभी उपलब्ध `.mjs` tests: **1477 PASS, 0 FAIL, 0 SKIP** (24 नए शामिल); Node 22.16.0 पर TypeScript 5.8.3 compiler runtime harness के साथ।
- बदले `.ts` files: TypeScript transpilation/syntax diagnostics **0**; यह पूर्ण type-check नहीं।
- Phase362 ZIP की अपरिवर्तित entries byte-identical; ZIP CRC और Updates→Full मिलान पैकेज verification में दर्ज।
- `firestore.rules` बदला नहीं; Phase358 वाला gender deployment अगर अभी शेष है तो उसे अलग से deploy करना होगा।

## 4. शेष सीमाएँ और स्पष्ट स्थिति

1. **Live Firestore/Firebase E2E नहीं चला।** विशेषकर Cloud transaction, offline, network restore तथा multi-device Android staging आवश्यक है।
2. Full `npm test`, full TypeScript checking, Vite/web build, Android APK नहीं चले: environment Node v22.16.0, प्रोजेक्ट Node ≥24.12.0 माँगता है; npm dependencies/फ़ॉन्ट binaries अनुपस्थित हैं।
3. Existing public branding fields का स्वचालित push जानबूझकर रोका गया है; भविष्य में explicit, revision-aware branding editor sync चाहिए।
4. Private WhatsApp का अलग local editor/field नहीं है; existing remote WhatsApp सुरक्षित रहेगा, लेकिन उसे स्वयं edit/sync करने का अलग रास्ता अभी आवश्यक है।
5. Existing data और local data पहली बार अलग हों तथा विश्वसनीय baseline न हो तो **स्वतः merge नहीं होगा**। यह deliberate safety tradeoff है; explicit conflict-resolution UI अगला enhancement है।
6. Global customization UI key अभी shared है। दूसरी account पर Cloud upload marker से रोका जाता है, लेकिन पूर्ण account-scoped UI preference migration अलग कार्य है।
7. Storage में digest one-way है, फिर भी owner marker और जर्नल device localStorage में रहते हैं; local device security assumptions यथावत हैं।

## 5. अगला चरणबद्ध क्रम

- **Phase364:** F-03 + F-04 — IndexedDB recovery और backup restore को durable pending-delete guard से जोड़ना; किसी deleted Kundli की auto-resurrection नहीं।
- **Phase365:** F-05 — पूरा Cloud Kundli field-by-field lossless round-trip, चुपचाप truncation/default रोकना।
- **Phase366:** F-06 — वास्तु reader से silent text truncation समाप्त करना और explicit migration policy।
- **Phase367:** F-07 — Firestore list/read failures पर `FAILED`/`PARTIAL` status तथा misleading success timestamp रोकना।
- **Phase368 / release gate:** पुराने Google-derived local credential design और global customization account scoping की समीक्षा, full Node24 build और दो वास्तविक Firebase/Android डिवाइसों पर परीक्षण।

**इस deliverable का दायरा Phase363 के F-01/F-02 source-level fixes तक सीमित है। शेष पाँच audit दोष अभी सुधरे नहीं हैं। Production Release अभी स्वीकृत नहीं है।**
