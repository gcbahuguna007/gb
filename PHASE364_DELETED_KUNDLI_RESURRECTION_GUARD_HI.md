# JGB Phase364 — Deleted Kundli Resurrection Guard

## मुख्य समस्या
Phase363 और उससे पुराने source में IndexedDB history से और सामान्य encrypted backup से restore करते समय लंबित Cloud deletion या पहले हटाई गई कुंडली-ID का स्थायी निषेध नहीं किया जाता था। इससे हटाया गया record वापस आ सकता था।

## Phase364 सुधार
- नया `src/engine/localKundliDeletionGuard.ts`: owner-scoped `jyotish_local_deleted_kundlis_v1_<owner>/<id>` marker; record का नाम, जन्म विवरण या notes नहीं रखता।
- `kundliStorageEngine.ts`: हटाने से पहले marker write-ahead, विफल save पर marker rollback; IndexedDB history, recovery, legacy import, Cloud tombstone import और नया save path निषिद्ध ID को पहचानते हैं। असमय IndexedDB recovery पूरा होने पर नवीनतम scoped record list और markers पुनः पढ़े जाते हैं।
- `cloudPendingDeletionQueue.ts`: सर्वर-पुष्टि के बाद भी marker बनाए रखा जाता है; पुराना pending journal भी पुराने backup को restore करने नहीं देता।
- `backupStorageAdapter.ts`: plan तथा commit के दौरान deletion protection; merge एवं replace में protected ID छोड़कर बाकी सुरक्षित रिकॉर्ड restore। खराब journal/marker fail-closed।
- `BackupRestoreCenter.tsx`: restore summary में छोड़ी गई deleted कुंडलियों की संख्या प्रदर्शित।
- `cloudSyncEngine.ts`: server-confirmed tombstone में स्थानीय रिकॉर्ड absent होने पर भी IDB stale record रोकने के लिए marker।
- tests: नया `phase364DeletionResurrectionGuard.test.mjs` तथा पुराने mock आधारित tests में नई dependency।

## प्रमाणित जाँच
- Phase364 runtime tests: 24/24 PASS।
- उपलब्ध `.mjs` full suite: 1501 PASS, 0 FAIL, 0 skipped (`/mnt/data/phase364_full_mjs_final.log`)।
- TypeScript/TSX parser scan: 757 source files, parse errors नहीं मिले (`/mnt/data/phase364_syntax_result.json`)।
- मूल Phase363 की गैर-संशोधित फाइलें SHA256 byte comparison से मिलाई गईं। दोनों ZIP CRC और file-content matched.

## सीमाएँ
- पुराने backup में marker शामिल नहीं रहता; दूसरे नए device पर server tombstone/import ordering की live Firebase जाँच बाकी है।
- Marker स्थानीय account ID और Kundli ID से संबंधित है और पुराने deleted ID को स्वतः reuse करने नहीं देता; बाद में सचेत recovery/undelete workflow अलग चाहिए।
- `npm test`, semantic TypeScript type-check, Vite production build, Android APK और live Firebase two-device परीक्षण इस वातावरण में अप्रमाणित हैं। आवश्यक fonts binaries भी source package से अनुपस्थित हैं।
- `firestore.rules` इस चरण में अपरिवर्तित है; पूर्व Phase358 gender नियम deploy की अलग आवश्यकता बनी रहती है।

## आगे
Phase365: Cloud Kundli payload के अप्रमाणित truncation/डेटा loss को रोकना।
