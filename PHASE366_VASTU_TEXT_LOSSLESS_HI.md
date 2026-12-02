# Phase366 — वास्तु सर्वेक्षण का पाठ बिना कटौती सुरक्षित रखना

## मूल दोष
`src/engine/vastuHouseSurveyEngine.ts` में `shortText(v,max)` `.trim().slice(0,max)` चलाता था और `validateSurvey()` के कई स्थानों में यह helper बिना over-limit error उपयोग होता था। इसलिए पहले से सुरक्षित लंबे घर/स्थान/नियम/मंजिल के पाठ को `readSurveyList()` सफल मानकर छोटा करता और अगले सामान्य save में खो देता था। सामान्य Backup भी इसका पता नहीं लगा पाता था। `VastuHouseSurveyView.tsx` के JSON Import में अधिकतम 120-अक्षर वाले घर के नाम में `(आयात)` जोड़कर `.slice` चलाने से नाम कटने का दूसरा रास्ता था।

## बदलाव
- `validateSurvey` अब house, placement, ownerRules, floorPlans की सभी bounded string fields, IDs और आवश्यक titles की स्पष्ट सीमा जाँचता है।
- मान्य input text में leading/trailing spaces समेत पूरा मूल पाठ लौटता है; `.trim().slice` नहीं। आवश्यक title/ID केवल whitespace होने पर reject।
- सीमा से अधिक या अमान्य प्रकार वाली field पर **पूरा** stored survey अस्वीकार होता है। `readSurveyList` और `writeSurveyList` पुराने डेटा को overwrite नहीं करते।
- सामान्य encrypted backup की validation और restore planning अब इन्हीं सख्त validation rules को लागू करते हैं।
- JSON Import में 120-अक्षर वाला नाम नहीं काटते; suffix केवल तभी जोड़ते हैं जब पूरा original + suffix सीमा में आता हो।
- UI create/save placement पर उन text fields को काटने के स्थान पर validation दी गई जो free-text input के रूप में आती हैं।
- पुरानी Vastu key structure, `SURVEY_STORAGE_VERSION=1`, encryption, Cloud rules और अन्य ऐप modules अपरिवर्तित हैं।

## जाँच
- `src/tests/phase366VastuTextLossless.test.mjs` — 27 नए runtime checks PASS: house 10 fields, placements 6, rules 3, floorPlans 2, Unicode max boundaries, unmodified local bytes on corrupt read/write, encrypted backup/restore guards, UI import, non-text/blank fields।
- `.mjs` complete suite: 1548 PASS, 0 FAIL, 0 SKIP (`/mnt/data/phase366_full_mjs.log`)।
- Backup script: PASS (9 runtime assertions); ZIP engine script: PASS।
- TypeScript/TSX parser: 757 files, 0 syntax errors; **यह semantic typecheck नहीं है**।
- Full/Updates ZIP CRC तथा content check; पिछले Phase365 की अपरिवर्तित फाइलों का SHA256-byte comparison।

## सीमाएँ
- पहले से किसी पुराने save में कट चुका पाठ स्वतः वापस नहीं आएगा; असली backup जरूरी।
- JSON में अज्ञात/भविष्य के fields को बचाकर रखने वाला schema migration इस चरण का हिस्सा नहीं; केवल समर्थित text fields के silent truncation पर काम हुआ।
- Input maxLength/browser constraints और device-specific editing का वास्तविक Android UI QA नहीं हुआ।
- Full `npm test`, semantic TypeScript, production build, Firebase और Android APK QA अभी सत्यापित नहीं। आवश्यक font binaries नहीं हैं।

## अगला
Phase367 — Firestore list-read failure पर false Sync Success रोकना; Phase368 — समग्र सुरक्षा और device QA।
