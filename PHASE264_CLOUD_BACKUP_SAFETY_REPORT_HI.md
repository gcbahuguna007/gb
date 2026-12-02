# Phase 264 — ग्राहक बैकअप और सुरक्षित क्लाउड संघर्ष-जाँच
**ज्योतिषाचार्य गणेश बहुगुणा | v1.46.28 | 13 नवंबर 2026**

## उद्देश्य
Phase 263 के ग्राहक नाम/जन्म रिकॉर्ड/नोट/डुप्लिकेट/एन्क्रिप्टेड बैकअप के ऊपर डेटा सुरक्षा में सुधार, विशेषकर गलत खाते में बैकअप आयात और एक साथ कई उपकरणों पर रिकॉर्ड संपादन के बीच।

## इस चरण में लागू बदलाव
1. **Owner-scoped restore gate** (`src/engine/clientBackupScope.ts`): बैकअप में `jyotish_kundlis_v2_*` कुंजी केवल वर्तमान अधिकृत खाते से मेल खानी चाहिए। कुंजी के अन्दर हर रिकॉर्ड का `userId` उसी owner का और `id` अद्वितीय होना चाहिए। असंगत, टूटे JSON, विदेशी owner और पुराने unscoped `jyotish_saved_kundlis` स्वतः-रिस्टोर में रोके जाते हैं। पुराने डेटा के लिए अलग स्वामित्व-पुष्टि वाला recovery flow बना हुआ है।
2. **प्रीव्यू और कमिट दोनों जगह जाँच** (`BackupRestoreCenter.tsx`): उपयुक्त खाते का सत्यापन केवल पूर्वावलोकन पर नहीं, वास्तविक storage write के ठीक पहले भी होता है। गलत खाते की फाइल पर अलग त्रुटि दिखती है। सामान्य `merge`/`replace` रणनीति, सही owner के लिए यथावत है।
3. **Cloud conflict policy** (`cloudKundliConflictPolicy.ts`): क्लाउड और स्थानीय कुंडली के वास्तविक sync fields के मिलान पर ही identical माना जाता है। असमान remote record तभी update होता है जब उसकी exact पढ़ी गई revision की पहचान हो और स्थानीय revision बाद की हो; अन्यथा conflict।
4. **Firestore transaction** (`cloudSyncEngine.ts`): read/compare/update एक transaction में किया जाता है। Remote बदलने के बाद blind `updateDoc` रोका गया। असंगत कुंडलियाँ स्वतः प्रतिस्थापित नहीं होतीं; अन्य सुरक्षित रिकॉर्डों की जाँच जारी रह सकती है।
5. **Cloud pull सुरक्षा**: नया remote-only chart सामान्य birth/time/location validation से गुज़रकर ही स्थानीय संग्रह में आता है; मौजूद स्थानीय रिकॉर्ड की भिन्न सामग्री पर स्वचालित overwrite बंद। Remote input के अमान्य होने पर अन्य snapshot events रुकते नहीं, संबंधित रिकॉर्ड review में जाता है।
6. **Cloud delete सुरक्षा**: दूसरे उपकरण पर बदले हुए remote की अनजाने में deletion रोकने के लिए last acknowledged revision आवश्यक है। यह सावधानी कुछ offline deletion को दूसरे उपकरण तक स्वतः न पहुँचने दे सकती है।
7. **नोट और स्कीमा की सही सीमा**: स्थानीय ग्राहक नोट की 4,000-अक्षर सीमा बनी हुई है; Firestore `notes` सीमा 2,000 है। अब अधिक लंबे नोट काटकर अपलोड नहीं होते और UI में सूचना आती है। `defaultDivision != 1` जैसी क्लाउड द्वारा न समर्थित गणना सेटिंग भी बिना lossless support अपलोड नहीं होती।
8. **वर्जन**: `package.json`, `package-lock.json`, Android `versionName` = **1.46.28**, `versionCode` = **75**।

## टेस्ट और बिल्ड
- `node --experimental-strip-types --test src/tests/*.test.mjs`: **375/375 पास** (Phase263 के 361 + 14 नए)।
- `node --experimental-strip-types --check` द्वारा बदली engine TypeScript फाइलों की syntax-जाँच सफल।
- Global `tsc` से बदली TSX/TS फाइलों की parse-level जाँच में syntax error नहीं मिला, लेकिन project typecheck पूरे रूप में नहीं चल सकता: `vite/client` एवं npm packages अनुपलब्ध।
- `npm ci --offline --ignore-scripts`: **ENOTCACHED** (`yauzl` tarball missing) और Node 22.16 पर Node>=24.12 आवश्यकता की चेतावनी। सफल React production build नहीं हुआ।
- `node scripts/android-apk-builder.mjs --check`: JDK21 ठीक, Android SDK API36 अनुपस्थित। **APK नहीं बना, किसी वास्तविक फोन/Emulator पर परीक्षण नहीं हुआ।**
- वास्तविक Firebase multi-device integration, Firestore transaction rules integration, restore on Android hardware अभी **परीक्षित नहीं** हैं।

## सीमाएँ एवं आगे के आवश्यक कार्य
- नया conflict guard डेटा सुरक्षित रखता है, **अलग-अलग संस्करणों का स्वचालित merge/रिज़ॉल्यूशन नहीं करता**। दोनों उपकरणों पर अलग एन्क्रिप्टेड बैकअप लेकर मानव समीक्षा जरूरी है।
- क्लाउड नोट्स और जन्म विवरण Google Firestore के owner-restricted रिकॉर्ड हैं; **end-to-end encryption लागू नहीं है**।
- Cloud schema में जन्म-कुंडली के कुछ स्थानीय metadata (उदाहरण gender, locationId, non-default defaultDivision) नहीं हैं। गैर-समर्थित तत्व के लिए lossless sync का अतिरिक्त schema/rules बदलाव और deploy आवश्यक है।
- पुराने generic बैकअप में दूसरे खातों की सूची हो तो नया सुरक्षित generic restore उसे अस्वीकार करेगा। यह अपेक्षित है; एक-एक खाते से अलग बैकअप बना/रिस्टोर करें।
- मोबाइल पर PDF Download/AI Copy के केवल कुंडली व मिलान ⋮ मेनू की नीति को इस चरण में नहीं बदला गया है।

## फ़ाइलें
- `src/engine/clientBackupScope.ts` (नई)
- `src/engine/cloudKundliConflictPolicy.ts` (नई)
- `src/engine/cloudSyncEngine.ts`
- `src/engine/kundliStorageEngine.ts`
- `src/components/BackupRestoreCenter.tsx`
- `src/components/AuthProfileModal.tsx`
- `src/components/KundliManagerView.tsx`
- `src/tests/phase264DataProtection.test.mjs` (नई)
- Version files एवं दस्तावेज़
