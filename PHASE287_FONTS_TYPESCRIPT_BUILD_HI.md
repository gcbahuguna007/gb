# Phase287 — आधिकारिक Noto फ़ॉन्ट, TS/TSX टेस्ट और production build तैयारी

**एप्लिकेशन:** ज्योतिषाचार्य गणेश बहुगुणा v1.46.52  
**दिनांक:** 14 नवंबर 2026  
**स्थिति:** SOURCE UPDATED / RELEASE NOT VERIFIED

## लागू किए गए सुधार

1. `npm run setup:fonts` — नई dependency-free स्क्रिप्ट `scripts/setup-phase287-official-noto-fonts.mjs` द्वारा build समय पर आधिकारिक स्रोत से तीन आवश्यक फ़ॉन्ट प्राप्त करने का प्रावधान। Google Fonts CSS से Devanagari और Latin के वास्तविक *variable* WOFF2 subset URL लिए जाते हैं; Noto के आधिकारिक repository से PDF हेतु regular TTF लिया जाता है। यह ऐप के runtime पर इंटरनेट नहीं माँगता। डाउनलोड के पहले HTTPS/host, size, WOFF2/TTF structure जाँचे जाते हैं। पहले से वैध इंस्टॉल होने पर नेटवर्क नहीं चाहिए। बाहरी डाउनलोड यहाँ नेटवर्क अनुपलब्ध होने के कारण चलाकर सत्यापित नहीं किया जा सका।
2. `npm run verify:fonts` — तीनों required file paths की जाँच। `scripts/verify-phase285-fonts.mjs` के `validateFontBuffer` को पुनः प्रयोग करके इंस्टॉलर डाटा जाँचता है। स्रोत फ़ॉन्ट कॉपी करने का पुराना `npm run install:fonts -- /directory` विकल्प बना हुआ है।
3. `npm run verify:toolchain` — `scripts/check-phase287-toolchain.mjs` अब Node `24.12.0+` और 8 आवश्यक स्थानीय npm packages को जाँचता है। `npm test`, `npm run lint`, `npm run build` के पहले स्पष्ट error देता है, न कि 358 `.ts`/`.tsx` फ़ाइलों पर भ्रामक fail messages।
4. `prebuild` में prerequisites और स्वचालित फ़ॉन्ट bootstrap जोड़ा। `verify:release-preflight` में भी यही क्रम। `.github/workflows/stage2-source-android-validation.yml` के web/Android jobs में `npm ci` के बाद `setup:fonts` और `verify:fonts` लगाये। Node 24.12 पर वास्तविक TS/TSX tests, semantic typecheck, Vite build, Android APK निर्माण के मौजूदा चरण सुरक्षित हैं।
5. `src/tests/phase287FontBootstrap.test.mjs` और `src/tests/phase287ToolchainPreflight.test.mjs` — फ़ॉन्ट स्रोत/सबसेट/host/header, Node version और missing dependencies पर regression tests जोड़े। कोई मूल 3,503 सूत्र नहीं बदले।

## इस वातावरण में किए गए वास्तविक परीक्षण

| परीक्षण | परिणाम |
|---|---|
| Node `.mjs` regression suite | **668/668 PASS, 0 FAIL**; 2 नई test suites में कुल 9 नए assertions शामिल |
| आधिकारिक स्रोत से live Font download | **नहीं चला**; नेटवर्क DNS उपलब्ध नहीं |
| स्थानीय उपलब्ध असली Noto TTF के साथ smoke check | TTF संरचना सही |
| स्थानीय fonts से परिवर्तित WOFF2 का structure check | दोनों WOFF2 संरचना सही; *ये static परीक्षण फ़ॉन्ट हैं*, official variable subsets के विकल्प नहीं |
| `npm ci --offline` | **असफल**: `yauzl@2.10.0` npm cache में नहीं |
| `npm test` पूर्ण `.mjs` + `.ts` + `.tsx` | **नहीं चल सका**: `tsx` और project dependencies अनुपस्थित; पहले raw attempt में 358 entries फ़ाइल-लोड स्तर पर असफल हुईं, इसे वास्तविक 358 assertion failures न समझें |
| 23 चुनी हुई `.ts` फ़ाइलें सीधे Node 22 strip-types के साथ | **88 reported tests: 67 pass, 21 fail**; कुछ dependency/blocker errors तथा कुछ पुराने UI expectations की वास्तविक source assertions fail हुईं; ये full TS/TSX result नहीं |
| `npm run lint` | **असफल/नहीं चला**: `vite/client` type definitions अनुपस्थित |
| `npm run build` | **असफल/नहीं चला**: Node 24.12+ तथा dependencies अनुपस्थित |
| Android APK / वास्तविक डिवाइस | नहीं चला |

## उपयोग (आवश्यक: Node.js 24.12.0+, working internet)

```bash
npm ci
npm run setup:fonts
npm run verify:fonts
npm run verify:toolchain
npm run lint
npm test
npm run build
npm run android:apk:check
npm run android:sync
# Android SDK + Java 21 होने पर:
cd android && ./gradlew :app:assembleDebug
```

`npm run build` से पहले `setup:fonts` अपने-आप चलेगा। यदि डाउनलोड इंटरनेट से संभव नहीं हो, तो अलग से अधिकृत फ़ॉन्ट फ़ाइलें एक folder में रखकर `npm run install:fonts -- /path/to/fonts` का उपयोग करें। **यह सोर्स ZIP फ़ॉन्ट बाइनरी का वितरण नहीं करता**; setup script ज़रूरत पड़ने पर उन्हें आपके build environment में लाती है। ऐप को वास्तविक APK में offline चलाने के लिए फ़ॉन्ट डाउनलोड build के समय पूरा होना ज़रूरी है। Noto के SIL Open Font License का नोटिस `public/fonts/NOTO_LICENSE_AND_NOTICES.txt` में है।

**सीमा:** 23 चुने हुए TS फ़ाइलों के नतीजों में पुराने UI source assertions भी विफल हुए हैं; उन्हें code ठीक किए बिना चुपचाप PASS नहीं किया गया। 3,503 ज्योतिष-सूत्रों के interpretation/expert verification का काम इस चरण में नहीं किया गया। TypeScript semantic check, full TS/TSX test results, actual Google Fonts variable asset check, Vite production build और Android PDF rendering को PASS कहना अनुचित होगा जब तक समुचित environment में वे वास्तव में सफल न हों।
