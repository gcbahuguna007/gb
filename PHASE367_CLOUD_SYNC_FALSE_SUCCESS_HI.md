# Phase367 — Cloud Sync false-success और offline-cache status सुरक्षा

## पुष्टि हुआ दोष
`src/engine/cloudSyncEngine.ts` के `syncAllLocalDataToCloud()` में Firestore `getDocs(q)` की त्रुटि पर `catch` के अंदर `handleFirestoreError(...)` के बाद function आगे बढ़ता था। इसके बाद स्थानीय रिकॉर्डों की संख्या को Cloud total मानकर `lastSyncedAt` बदल देता और caller को सफल `{uploadedCount,totalCloudCount,conflictCount}` लौटाता था। UI में अधूरा sync सफल लग सकता था।

## कोड सुधार
- Firestore सूची पढ़ने में error हो तो log करने के **बाद exception अनिवार्य रूप से आगे भेजी जाती है**। outer catch `isSyncing:false` और `errorMessage` सेट कर फिर error throw करता है।
- `lastSyncedAt` और `syncedKundliCount` असफल प्रयास पर पिछले सफल समय/गिनती से नहीं बदले जाते।
- `getDocs` का offline-cache-only या `hasPendingWrites` snapshot वर्तमान सर्वर सूची का प्रमाण नहीं है; ऐसे में भी पूरा sync असफल मानकर स्पष्ट त्रुटि दी जाती है।
- यदि पहले कुछ uploads सफल हो चुके हैं, फिर list-read विफल हो, तो **इस कोशिश का परिणाम पूर्ण sync नहीं है**। Partial writes वापस हटाने का जोखिमपूर्ण प्रयास नहीं किया जाता। अगली सामान्य sync उन्हें reconcile करेगी।
- पुराने Phase363 account binding, Phase364 deletion markers, Phase365 Kundli validation तथा Phase366 Vastu data safety अपरिवर्तित। `firestore.rules` नहीं बदले।

## परीक्षण
- `src/tests/phase367CloudListFailureStatus.test.mjs`: 8 नए mocked Firestore runtime tests PASS—list failure, prior timestamp/count संरक्षण, warn+failure, अगली सफल retry, account B, first-ever failure, cached list और source guard।
- Full `.mjs` suite: 1556 PASS, 0 FAIL, 0 skipped (`/mnt/data/phase367_full_mjs.log`)।
- Backup and ZIP runtime scripts: PASS।
- TypeScript/TSX parser: 757 files, 0 syntax errors; **semantic typecheck नहीं**।
- Full Source एवं Updates Only ZIP CRC/content तथा अपरिवर्तित Phase366 source का SHA256-byte मिलान।

## शेष सीमाएँ
- `lastSyncedAt` UI में पिछली **सफल** sync का समय बना रहना सही है; failure स्पष्ट `errorMessage` के साथ दिखेगा।
- Firestore listener के snapshot updates और Cloud profile conflict statuses की पूर्ण live-device जाँच अभी नहीं हुई।
- Existing `getDocs` के server-backed परिणाम को ही सफल माना जाता है; automated mock और वास्तविक Android नेटवर्क व्यवहार समान होना गारंटी नहीं।
- Full `npm test`, semantic TypeScript check, production build, वास्तविक Firebase तथा Android APK टेस्ट अप्रमाणित। Source package में नौ आवश्यक font binaries नहीं हैं।

## आगे
Phase368: समग्र release-gate QA — full dependencies/fonts, Firestore rules deployment, दो-device cloud conflict/restore और APK पर manually verified flows।
