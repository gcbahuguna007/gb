# JGB Phase355 — Cloud Kundli Deletion Propagation और डेटा सुरक्षा

## समस्या और मूल कारण
- `onSnapshot` listener में केवल `added` और `modified` बदलाव संसाधित होते थे; `removed` events छोड़ दिए जाते थे।
- `syncAllLocalDataToCloud()` स्थानीय कुण्डली पहले अपलोड करता था। इसलिए दूसरे डिवाइस पर पुराना रिकॉर्ड मौजूद होने की स्थिति में, cloud hard-delete के बाद वही ID फिर से बन सकती थी।
- केवल `removed` event पर स्थानीय डेटा मिटाना असुरक्षित है: cached snapshot या query से बाहर जाने को सर्वर-प्रमाणित deletion नहीं मान सकते।

## लागू समाधान — fail-closed, privacy-preserving
1. **स्थायी server tombstone**: अब सफल cloud deletion Firestore document को `CloudKundliTombstone` में बदलती है; वास्तविक customer fields हट जाते हैं। Tombstone में केवल `id`, `ownerUid`, `createdAt`, `updatedAt`, `deletedAt`, `deletedDigest` (SHA-256) बचते हैं।
2. **No resurrection**: upload transaction पहले remote record पढ़ता है। यदि tombstone है तो पुराने local chart को cloud में दोबारा नहीं बनाता।
3. **Cross-device deletion**: `modified` tombstone पर local chart की canonical facts का SHA-256 मिलाकर और verified Firebase/local identity फिर जाँचकर, उसके बाद ही localStorage व IndexedDB से उसी record की scoped deletion होती है।
4. **Unsynced edits remain safe**: digest अलग, local revision बदलने, malformed storage, या account mismatch पर local chart स्वतः मिटता नहीं; conflict दर्ज होता है।
5. **Legacy `removed` handling**: पुराने hard-delete events के लिए `getDocFromServer` से वास्तविक अनुपस्थिति जाँची जाती है। Offline/cache-only/pending-write notification को deletion नहीं माना जाता।
6. **No feedback loop**: remote deletion के लिए नया `removeKundliRecordFromCloud` तरीका cloud delete hook फिर नहीं चलाता।
7. **Immutable Firebase rules**: updated `firestore.rules` केवल सख्त schema वाला one-way tombstone transition स्वीकार करती है; `allow delete: if false` लगाकर legacy hard-delete व deleted ID का पुन: उपयोग रोकती है। `firebase-blueprint.json` को union schema से समन्वित किया गया है।
8. **Account isolation preserved**: Phase354 का verified UID/local-email binding, owner scope, stale listener और async session guards बरकरार हैं।

## बदलाव
- `src/engine/cloudSyncEngine.ts`
- `src/engine/kundliStorageEngine.ts`
- `src/engine/cloudKundliConflictPolicy.ts`
- `firestore.rules`
- `firebase-blueprint.json`
- `src/tests/phase354CloudSyncRuntime.test.mjs`
- `src/tests/phase354CloudAccountIsolation.test.mjs`
- नए: `src/tests/phase355CloudDeletionRules.test.mjs`
- नए: `src/tests/phase355LocalDeletionRuntime.test.mjs`

## परीक्षण (स्थानीय, mocked; कोई लाइव खातों पर बदलाव नहीं)
- सभी उपलब्ध `.mjs` tests: **1325 PASS, 0 FAIL, 0 skipped**।
- Scenario checks: tombstone generation; deletion पर व्यक्तिगत विवरण Firestore से हटना; offline दूसरे डिवाइस के पुराने chart का upload-block; realtime modified; server-confirmed legacy removed; query-only removal; cache-only/pending-write; local edits; wrong account; account switch; stale revision; corrupt localStorage; no recursive delete.
- TS syntax parsing: बदली तीनों TypeScript files में 0 parse errors; Blueprint JSON valid।
- Production `npm test`, Node 24+, Android APK, real Firestore security rules emulator और live Firebase multi-device verification **नहीं चलाए गए** (इस वातावरण में npm dependencies/fonts/toolchain पूरे नहीं हैं)।

## अनिवार्य deployment क्रम
1. **पहले** नए `firestore.rules` को staging Firebase project में deploy करें और Security Rules Emulator पर verified-owner/non-owner, normal update, tombstone transition, repeated deletion, forbidden hard-delete, forbidden revive को जाँचें।
2. **फिर** इसी Phase355 client version के साथ दो अलग test devices पर A की cloud deletion और B की online/offline reconnect जाँचें।
3. पुरानी client versions को upgrade करने के बाद ही production में release करें। पुराने clients का `deleteDoc()` नए rules में असफल होगा; यह जानबूझकर रखा गया सुरक्षा नियम है।
4. पुराने client द्वारा **इन rules से पहले** hard-delete किए रिकॉर्ड, जिनके tombstones मौजूद नहीं हैं, offline डिवाइस पर पूर्णतः सुरक्षित नहीं माने जा सकते; उनके लिए अलग owner-reviewed cleanup/migration आवश्यक है।
5. Offline रहते हुए बिना verified Google session के केवल local delete की cloud delivery की गारंटी नहीं है; उसके लिए durable pending-delete queue और अलग verified migration का काम बाकी है।
6. फॉन्ट binaries अभी भी source ZIP में 0/9 हैं; यह self-contained offline release package नहीं है।

## निष्कर्ष
इस संस्करण में cloud deletion का सामान्य online और बाद में reconnect होने वाले offline-device मामले में पुन: upload रोका गया है, और verified unchanged local copy ही हटती है। **लाइव production सुरक्षित होने का अंतिम दावा staging Firebase emulator तथा वास्तविक device QA से पहले नहीं किया जाता।**
