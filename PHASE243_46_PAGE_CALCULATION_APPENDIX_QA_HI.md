# Phase 243 — 46-पृष्ठीय गणनात्मक परिशिष्ट (v1.46.4)

**तारीख:** 12 नवम्बर 2026  
**आधार:** Phase 242 v1.46.3 ZIP  
**नया संस्करण:** 1.46.4 · Android `versionCode 51`  
**रिलीज़ स्थिति:** स्रोत-सुधार और सीमित परीक्षण पूर्ण; **वास्तविक APK, Android WebView PDF प्रिंट और 46 भौतिक A4 शीट का सत्यापन नहीं हुआ।**

## क्या नया जोड़ा गया

1. **46-पृष्ठ का वास्तविक गणनात्मक विकल्प:** PDF Studio में `मूल 18 पृष्ठ` तथा `विस्तारित 46 पृष्ठ` का स्पष्ट चयन। पहले 18 पृष्ठ जस के तस हैं। नया पृष्ठ 19–45 = 27 पृष्ठ: नौ विंशोत्तरी महादशाओं के **उपलब्ध वास्तविक** सभी अन्तरदशा व उनके प्रत्यन्तर की शुरुआत/समाप्ति। प्रत्येक अन्तरदशा सिर्फ एक बार; 27 पृष्ठों में गणना के अनुसार 2–3 अन्तरदशाओं का विभाजन। पृष्ठ 46 = स्रोत जन्म विवरण, पूरी दशा गिनती, शुरुआती शेष दशा तथा 365.2425 दिन/वर्ष convention की सूचना।
2. **शेष जन्म दशा को सही संभाला:** पहली महादशा जन्म से पहले शुरू हुई हो सकती है। इसीलिए 81 अन्तरदशाएँ हर जन्मपत्रिका में नहीं होतीं: पहली की समाप्त अवधि हट जाती है, आगे की आठ महादशाओं में नौ-नौ अन्तरदशाएँ होती हैं। परिशिष्ट **73–81 उपलब्ध अन्तरदशाओं** को समेटता है; पिछली तारीखें या काल्पनिक फलादेश नहीं भरता।
3. **अपूर्ण रिपोर्ट का सुरक्षा नियम:** नौ महादशाओं का क्रम या किसी जरूरी अन्तर/प्रत्यन्तर की तारीख न हो तो विस्तारित विकल्प disabled दिखता है; ऐप झूठे 46 पृष्ठ या खाली तालिकाएँ नहीं बनाता।
4. **A4 HTML प्रिंट-पथ:** चुने गए 18/46 पृष्ठ React में माउंट होने के बाद browser Ctrl+P और Android PrintManager को वही active print view दिया जाता है। मोबाइल plugin का प्रिंट-स्रोत अब `web-preview` generic है, ताकि नाम भ्रामक न हो।
5. **PDF का सटीक नाम/मार्ग:** 46-पृष्ठीय **प्रिंट → Save as PDF** विकल्प को सामने दिखाया है। अलग `गणना-आधारित PDF डाउनलोड` अभी Canvas renderer है और उसका पृष्ठक्रम भिन्न हो सकता है; उसे 46-पृष्ठ PDF घोषित नहीं किया।
6. **प्रलेखन/वर्ज़न:** `KUNDLI_46_PAGES_MAPPING.md` में historical फलादेश 19–46 तथा नया गणनात्मक 19–46 स्पष्ट अलग बताए, README, Windows verification, package version, Android versionCode 51 अपडेट।

## बदली/नई फाइलें

- `src/engine/vimshottariAppendix.mjs` (नई स्रोत-सत्यापन व 27-पृष्ठ आवंटन गणना)
- `src/components/Kundli46PageDocument.tsx` (पृष्ठ 19–46, बिना फलादेश)
- `src/components/AdminPDFStudio.tsx` (18/46 स्विच, पेज-जंपर, प्रिंट)
- `src/engine/capacitorBridge.ts` तथा `android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/NativePdfPrintPlugin.java`
- `src/tests/phase243CalculationAppendix.test.mjs` (नई 3 जाँचें)
- पुराने phase240/241/242 source-assertion tests को 18/46 वास्तविक व्यवहार के लिए अपडेट किया; कोई पुरानी गणना परीक्षा जानबूझकर नहीं हटाई
- `VERIFY_PHASE243_WINDOWS.cmd` (नई), `package.json`, `package-lock.json`, `android/app/build.gradle`, `README.md`, `KUNDLI_46_PAGES_MAPPING.md`

## परीक्षण परिणाम

| जाँच | परिणाम |
|---|---|
| Phase 237+238+240+241+242+243 लक्षित `node --test` | **37/37 PASS** (पुरानी 34 और नई 3) |
| नए सारणी-विभाजन में 1/2/5/9 जन्म-अन्तरदशाएँ | PASS, 27 पूर्ण पृष्ठ और unique numbering |
| अधूरा स्रोत या प्रत्यन्तर तारीख | PASS, 46-पृष्ठ UI disabled रहने की शर्त |
| बदली TS/TSX फाइलों की global TypeScript `transpileModule` syntax | PASS; पूर्ण TypeScript typecheck नहीं |
| Android print Java source की स्थानीय stub APIs पर javac | PASS; Android SDK Gradle compile नहीं |
| `npm ci`, project tsc, full unit tests, web production build | **नहीं चल सके:** Node.js 22.16; lockfile के कई पैकेज Node.js 24.12+ मांगते हैं; node_modules उपलब्ध नहीं |
| Android SDK के साथ APK और वास्तविक Android/प्रिंटर पर 46-पृष्ठ physical output | **नहीं हुआ:** Android SDK/निर्भरताएँ/डिवाइस उपलब्ध नहीं |
| स्वतंत्र 46 A4 PDF screenshots, font shaping, overlap/clipping | **अभी सत्यापित नहीं** |

## Windows पर कैसे पूरा सत्यापित करें

1. Node.js 24.12+, npm internet access, JDK 17+, Android Studio SDK API36 और Gradle उपलब्ध हों।
2. `app_work/VERIFY_PHASE243_WINDOWS.cmd` चलाएँ। लक्षित 37 tests → npm ci → TypeScript lint → सारे tests → web build → Capacitor sync → APK checks/assemble क्रम में चलेंगे।
3. ऐप PDF Studio में `विस्तारित 46 पृष्ठ` क्लिक करें। सक्रिय दशा पूरी हो तो dropdown में पृष्ठ 19–46 खुलने चाहिए। हर पृष्ठ में सचमुच भरे हुए दिनांक/स्वामी जाँचें; पृष्ठ 46 में गणना-सारांश देखें।
4. वेब ब्राउज़र में Print → Save as PDF और Android PrintManager → Save as PDF से दोनों दस्तावेज़ की **वास्तविक 46 पृष्ठ** गिनें; पाठ, देवनागरी shaping, A4 क्लिपिंग, सिरहाने-फुटर और source-preserving data जाँचें।
5. डाउनलोड बटन से बनी Canvas PDF को अलग परिणाम मानें। अभी यह HTML से समान PDF प्रमाणित नहीं है। Release APK signing व Android multi-device regression अलग शेष हैं।

**मुख्य सीमा:** यह 46-पृष्ठीय **गणना-दशा परिशिष्ट**, पुरानी 19–46 फलादेश पत्रिका या समान 46-पृष्ठ binary PDF export नहीं है। 46-पृष्ठीय विकल्प स्रोत में जोड़ा है; end-to-end runtime verification बाकी है।
