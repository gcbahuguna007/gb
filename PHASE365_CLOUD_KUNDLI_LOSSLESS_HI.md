# JGB Phase365 — Cloud Kundli Lossless Validation

## समस्या का कारण
`src/engine/cloudSyncEngine.ts` में `buildValidatedCloudKundliPayload()` के अंदर `clampString(..., maxLen)` लागू होने से लंबा `personName`, `birthDate`, `birthTime`, `cityName`, `stateName`, `countryName`, `timezoneId`, `notes` और `clientUpdatedAt` Cloud में बिना सूचना छोटा हो सकता था। इतना ही नहीं, गलत latitude/longitude/timezone को निर्धारित सीमा में clamp कर दिया जाता था और गलत गणना enum के लिए default प्रयुक्त हो जाता था। एक सुरक्षित Cloud प्रति बनाने का अर्थ स्थानीय जानकारी को बदलना नहीं है।

## लागू सुधार
- `cloudKundliText(...)`: मूल स्थानीय field को *जैसा है* वैसा ही स्वीकार या अधिकतम सीमा/required field error पर ठुकराता है। किसी Kundli field पर `.slice()` या `.trim()` द्वारा upload normalization नहीं होता।
- नाम (120), जन्मतिथि (20, कम-से-कम 8), समय (16, कम-से-कम 4), जन्मस्थान (160), राज्य/देश (120), timezone ID (80), नोट (2000), timestamp (64) की सीमा जाँची जाती है।
- ग़लत latitude/longitude/timezone offset को गलत default/कटी सीमा से बदलने के बजाय त्रुटि; explicit invalid ayanamsha/house system/node type भी reject।
- जहाँ पुराने legacy Kundli record में optional fields अनुपस्थित हैं, पूर्व स्थापित sensible defaults (जैसे country `India`, timezone `Asia/Kolkata`) बरकरार हैं। केवल स्पष्ट रूप से मौजूद अमान्य मान को default नहीं किया जाता।
- Over-limit chart sync से पहले exception; local record और उसका पूरा मूल्य सुरक्षित।
- Existing Phase364 account/deletion isolation तथा Phase363 profile merge नीति यथावत। Firestore rules और blueprint में कोई परिवर्तन नहीं।

## परीक्षण और अखंडता
- `src/tests/phase365CloudKundliLossless.test.mjs`: 20 runtime tests PASS, including limit boundaries, Hindi names, excessive fields, invalid ranges, enums, original string preservation और mocked Firestore write suppression।
- Full `.mjs` test suite: 1521 PASS, 0 FAIL, 0 skipped (`/mnt/data/phase365_full_mjs.log`)।
- Backup runtime script PASS (9 assertions), ZIP engine runtime script PASS।
- TypeScript/TSX parser: 757 source files, 0 syntax diagnostics; यह semantic/type-check नहीं है।
- दोनों ZIP CRC, content matching और Phase364 की अपरिवर्तित फाइलों का SHA256 byte comparison किया गया।

## सीमाएँ और आगे
- पुराने रिकॉर्ड जिनकी Cloud प्रति पहले से कट चुकी है, स्वतः पुराने पूर्ण रूप में ठीक नहीं होंगे; मूल स्थानीय/सत्यापित backup से recovery आवश्यक।
- Existing Firestore schema में समर्थित न होने वाले extra fields (जैसे `locationId` या पूरे `city` object के अन्य optional attributes) इस चरण में भी Cloud sync नहीं होते। इन्हें lossless मानकर प्रमाणित नहीं किया गया।
- Full `npm test`, semantic TypeScript, production build, Android APK, वास्तविक Firebase multi-device QA अप्रमाणित; आवश्यक font binaries अनुपस्थित हैं।
- शेष Phase366: वास्तु text read→save loss; Phase367: Cloud list-read failure पर false success; Phase368: समग्र QA।
