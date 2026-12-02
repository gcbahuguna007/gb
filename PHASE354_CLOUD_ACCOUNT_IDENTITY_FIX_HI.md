# Phase354 — Google Cloud ↔ Local Account Identity Isolation (Security Repair)

## जोखिम (स्रोत से पुष्टि, लाइव घटना नहीं)

`src/engine/cloudSyncEngine.ts` में `bridgeFirebaseUserToLocalAuth()` की विफलता पर `regAttempt.user || getActiveUser()` से दूसरे सक्रिय स्थानीय खाते को Google खाते से जोड़ देने का जोखिम था। साथ ही मिलते-जुलते ईमेल को अकेले स्वीकार करने वाला shortcut तथा manual/full sync, delete, save hook और live snapshot में साझा UID/local-owner guard नहीं था। Firestore में असंबंधित ग्राहक रिकॉर्ड चढ़ने या आयात होने का जोखिम था। **किसी लाइव खाते के डेटा के लीक होने का प्रमाण नहीं मिला; लाइव खाते जाँचे नहीं गए।**

## सुधार

1. **Fail-closed bridge:** स्थानीय `loginUserSecure` सफल हो और उसी का प्रोफ़ाइल active हो, तभी Google से linking होगी; login में account not found होने पर ही registration की अनुमति है। Failed login, wrong password, duplicate registration या storage failure पर `getActiveUser()` fallback बिल्कुल नहीं है।
2. **Runtime identity binding:** Google का पूरा `uid`, verified email, स्थानीय खाते का `id` और email सभी मेल खाने पर ही अस्थायी (in-memory) binding बनती है। इसे localStorage में सहेजा नहीं जाता।
3. **प्रत्येक sync entry पर gate:** Public/private profile, full sync, single Kundli save/delete, realtime snapshot import तथा manual sync सभी में binding अनिवार्य है। Local Kundli के `userId` की पुष्टि होती है।
4. **Async race safety:** Firestore transaction में remote read के बाद एवं write/delete से ठीक पहले पहचान दोबारा जाँची जाती है। Promise completion और snapshot callback में भी पहचान पुनः जाँची जाती है।
5. **Local deletion owner:** `kundliStorageEngine.ts` के cloud hook को delete के साथ उसी समय का `ownerId` मिलता है। दूसरे user से आया stale delete cloud से रिकॉर्ड नहीं हटाता।
6. **Switch/logout invalidation:** Google account change या sign-out पर पुरानी binding, remote listener और acknowledged revisions हट जाते हैं। ऐसे समय पुराने खाते का नाम cloud-connected नहीं दिखता। पुराने account की pending operation नए valid account की binding नहीं हटाती।
7. **Duplicate bridge serialization:** एक ही UID के लिए concurrent login और registration requests single-flight होती हैं, ताकि duplicate user creation का जोखिम कम हो।
8. **असत्यापित या गलत UID:** असत्यापित/missing Google email और path-unsafe UID पर sync block है; UID को चुपचाप बदलकर Firestore path नहीं बनाया जाता।

## परिवर्तन की फाइलें

- `src/engine/cloudSyncEngine.ts` (cloud paths पर validation)
- `src/engine/cloudSyncIdentityPolicy.ts` (नई, स्वतंत्र pure security policy)
- `src/engine/kundliStorageEngine.ts` (delete hook owner)
- `src/tests/phase354CloudAccountIsolation.test.mjs` (13 policy/source tests)
- `src/tests/phase354CloudSyncRuntime.test.mjs` (10 mocked-runtime tests)
- `PHASE354_CLOUD_ACCOUNT_IDENTITY_FIX_HI.md` (यह रिपोर्ट)

## सत्यापन

- **23 / 23 नए security tests PASS**।
- **1,308 / 1,308 उपलब्ध `.mjs` suite PASS, 0 FAIL, 0 SKIP** (`node --experimental-strip-types --test src/tests/*.test.mjs`)।
- TypeScript 5.8.3 transpilation syntax checks पर तीनों संबंधित `.ts` files: **0 syntax diagnostics**।
- Runtime tests वास्तविक `cloudSyncEngine.ts` transpile करके mocked Firebase/Firestore और local auth का इस्तेमाल करते हैं। इनमें गलत Google/local account, password failure, registration failure, स्विच के बाद sync/delete, transaction read के बीच local switch, पुराने onSnapshot से import, same-email अलग UID, unverified email और पुरानी operation के कारण नई binding टूटने की स्थिति शामिल हैं।
- वातावरण: Node 22.16.0 और स्थानीय TypeScript 5.8.3। Runtime test में `JGB_TS_COMPILER_PATH` से यही TypeScript उपलब्ध कराया गया था। सामान्य CI में pinned `typescript-compiler-api` 5.9.3 का उपयोग किया जा सकता है।

## अप्रमाणित और बाकी कार्य

- वास्तविक Google/Firebase खाते या live Firestore डेटा **नहीं** छुआ गया; production leak होने का दावा नहीं है। Staging में दो अलग-अलग test accounts (A और B), account switch और offline-queue replay के end-to-end tests अभी आवश्यक हैं।
- समूचा TS/TSX `npm test`, full `npm run build` और Android APK release **यहाँ सत्यापित नहीं** हुए: Node 24.12+, पूरी npm dependencies और fonts इस वातावरण में उपलब्ध नहीं हैं।
- नौ आवश्यक font binaries स्रोत ZIP में अभी भी नहीं हैं; यह **source archive** है, पूर्ण offline build package नहीं।
- **पूर्व-मौजूद वास्तुकला संबंधी सुधार का अलग विषय:** स्थानीय Google bridge password `uid` के पहले 12 अक्षरों से तय होता है। इसे भविष्य में server-verified, explicit UID-linked migration से बदलना चाहिए; वर्तमान patch ने पुराने stored accounts को अचानक निष्क्रिय करने से बचने के लिए credential format नहीं बदला है।

## सुरक्षित release प्रक्रिया

मौजूदा ग्राहक डेटा का encrypted backup लें। Staging में Google Account A और Account B के अलग-अलग local records बनाकर manual/cloud sync तथा switch के बाद save/delete/remote import जाँचें; Firestore `request.auth.uid` owner rules भी server-side सत्यापित करें। इसके बाद ही production rollout करें।
