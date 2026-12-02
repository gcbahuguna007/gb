# Phase361 — वास्तु सर्वेक्षण की सामान्य Encrypted Backup में सुरक्षित समावेशिता

दिनांक: 16 नवम्बर 2026

## सत्यापित दोष

`VastuHouseSurveyView.tsx` के सर्वेक्षण `jgb_vastu_survey_v1_${userScope}` के नाम से स्थानीय संग्रह में रहते हैं। Phase360 की `backupStorageAdapter.ts` allowlist में यह prefix नहीं था, इसलिए `collectBackupEntries()` और सामान्य AES-GCM/portable ZIP backup में वे शामिल नहीं होते थे। स्वतंत्र JSON export उपलब्ध होने से सामान्य ऐप-बैकअप की यह कमी दूर नहीं होती थी।

## किए गए सुधार

1. `backupStorageAdapter.ts`: सीमित, मान्य `jgb_vastu_survey_v1_<owner>` keys को backup allowlist में जोड़ा। असंगत survey key को अनदेखा करके गलत तरीके से “पूर्ण बैकअप” नहीं कहा जाता; fail-visible त्रुटि दी जाती है। 6,000,000 अक्षरों तक वास्तु सर्वेक्षण के वैध v1 JSON, 30 घर की सीमा और `validateSurvey()` के अनुसार सभी सर्वेक्षणों व अद्वितीय IDs की जाँच होती है। बाकी backup सामग्री के लिए मौजूदा 3,250,000 प्रति-entry और 20,000,000 कुल सीमा बरकरार है।
2. `clientBackupScope.ts`: Restore से पहले खाते की स्पष्ट अलग पहचान। A के सत्र में B का वास्तु सर्वेक्षण नहीं लिखा जाता। guest-only ऐप key `guest-local` और backup के `guest_local` scope के बीच मौजूद ऐतिहासिक असंगति सुरक्षित रूप से संभाली गई है। ऐसी archive जिसमें सिर्फ दूसरे खाते की निजी वास्तु सामग्री हो, उससे वर्तमान खाते में shared settings भरने की अनुमति नहीं है।
3. `backupStorageAdapter.ts`: डिफ़ॉल्ट merge restore में वर्तमान घरों को नष्ट किए बिना अलग-ID के घर जोड़े जाते हैं। समान-ID पर अलग विवरण होने पर पुराना स्थानीय घर बना रहता है, और preview में conflict count बताया जाता है। 30 घर की सीमा पार होने या वर्तमान JSON अमान्य होने पर मौजूदा डेटा संरक्षित रहता है। स्पष्ट रूप से चुना गया replace mode अलग है।
4. `BackupRestoreCenter.tsx`: preview और अंतिम सफलता संदेश में जुड़े हुए वास्तु सर्वेक्षणों एवं टकरावों की गणना दिखाई जाती है।
5. `src/tests/phase361VastuSurveyBackupRoundTrip.test.mjs`: 20 नए runtime/security regression tests।

## वास्तविक जाँच

- 20/20 नए वास्तु बैकअप tests PASS।
- पूर्ण उपलब्ध `.mjs` suite: 1420 PASS, 0 FAIL (full rerun के बाद दर्ज परिणाम)।
- पुराने Phase360 + नए Phase361 39/39 संबंधित tests PASS।
- `scripts/test-backup-runtime.mjs`: PASS; `scripts/test-zip-archive-engine.mjs`: PASS।
- TypeScript 5.8.3 parser: बदली TS/TSX फाइलों में 0 syntax diagnostics।
- ZIP CRC / file-content checks: packaging step में अलग प्रमाणित।
- Full `npm test` / Vite build / Android APK / staging devices: यहाँ प्रमाणित नहीं।

## सीमाएँ / रिलीज़

- ऐप `readSurveyList` पहले से 6,000,000 अक्षरों से बड़े सर्वेक्षण नहीं पढ़ता। ऐसे बड़े survey का backup **चुपचाप छोड़ा नहीं जाएगा**: पूरा archive export त्रुटि के साथ रुक जाएगा। कई बड़े surveys का कुल आकार 20,000,000 सीमा पार करे तो भी स्पष्ट त्रुटि होगी।
- सामान्य बैकअप के भीतर दूसरे खाते की private content encrypted archive में सुरक्षित रहती है, लेकिन उसे अलग खाते में लॉगिन करने के बाद ही restore किया जा सकता है। बिना सत्यापित मूल account identity के portable backup किसी को दूसरे खाते की सामग्री नहीं देता।
- यह offline encrypted backup/restore परिवर्तन है; इस Phase361 के लिए `firestore.rules` में कोई बदलाव नहीं है। पहले के Phase358 gender-sync rules यदि production पर अभी deploy नहीं हुए हैं तो उनका deployment अलग से आवश्यक है।
- ZIP में आवश्यक नौ font binaries पहले की तरह उपलब्ध नहीं हैं; इसे पूर्ण self-contained offline production build package न समझें।
