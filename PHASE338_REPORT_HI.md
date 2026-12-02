# JGB Phase338 — TypeScript त्रुटि सुधार एवं Android APK जाँच

आपकी अपलोड की गई `JGB_PHASE336_TypeScript_Errors.txt` रिपोर्ट में कुल **38** TypeScript त्रुटियाँ थीं, जो **5** TSX फाइलों से संबंधित हैं।

## सुधारी गई फाइलें

- `src/components/KP315SourceRulesPanel.tsx`
- `src/components/KP317EvidencePhalitPanel.tsx`
- `src/components/KundliMatchmakingView.tsx`
- `src/components/Owner323CertifiedRulesPanel.tsx`
- `src/components/SutraOneClick3503Panel.tsx`
- `src/engine/kp318SourceDecision.mjs`
- `src/engine/owner323SutraEvaluator.mjs`

1. KP315: स्रोत-साक्ष्य पंक्ति को बिना निराधार type assertion के सुरक्षित रूप से पहचानना।
2. KP317: वास्तविक KP दशा चेन का इनपुट प्रकार स्पष्ट; प्रमाणित level rendering में स्पष्ट types।
3. गुण-मिलान: पारस्परिक SAV के अपेक्षित परिणाम-field उपलब्ध हों तभी प्रदर्शित करना।
4. स्वामी के 109 नियम: KP/अष्टकवर्ग/इन्दु/दशा इनपुट के प्रकार स्पष्ट, nullable evidence rows सुरक्षित।
5. 3503 पैनल: अलग-अलग सूत्रों की evidence union में केवल उपलब्ध planetValues/bhavaRows पढ़ना, खाली जाँचें सुरक्षित, callback types स्पष्ट।

## सुरक्षित छोड़ी चीजें

- Phase337 की PNG: प्रथम पृष्ठ केंद्र में।
- शेष कुंडली-PDF पृष्ठों का आधिकारिक logo-watermark।
- D1/D9, KP, SAV/BAV, गणना-इंजन के निर्णय, कुल 3,695 स्रोत रिकॉर्ड, PDF पृष्ठ क्रम।
- मूल `package.json`, `package-lock.json`, Gradle/Capacitor Android config।

## इस वातावरण में हुए परीक्षण

- Node `.mjs` regression: **1,213 PASS, 0 FAIL, 0 SKIP**।
- बदलाव वाले पाँच TSX की TypeScript parser/transpiler syntax जाँच: **0 syntax errors**।
- दो बदले `.mjs` फाइलों की `node --check`: **PASS**।
- Phase337 की चार PDF cover/watermark जाँच: **PASS**।
- ZIP के सभी सदस्यों की अखंडता ZIP CRC से जाँची जाएगी।

## स्पष्ट सीमा

**पूर्ण `npm run lint` / `tsc --noEmit` का सफल होना अभी सत्यापित नहीं किया जा सका।** यहाँ npm registry DNS `EAI_AGAIN` असफल है और Node.js v22 है (Phase338 को Node.js ≥24.12 चाहिए)। इसलिए केवल TSX syntax और मौजूदा tests पास होने के आधार पर निश्चित Android APK सफलता का दावा नहीं किया गया है। Windows पर `CHECK_JGB_PHASE338_WINDOWS.cmd` चलाकर जाँच पूरी करनी होगी।

## Windows पर आगे

`npm ci --include=dev` (यदि पहले इंस्टॉल नहीं), फिर `CHECK_JGB_PHASE338_WINDOWS.cmd`। PASS होने पर `BUILD_JGB_ANDROID_PHASE338_WINDOWS.cmd`। त्रुटि हो तो `JGB_PHASE338_TypeScript_Errors.txt` अपलोड करें।
