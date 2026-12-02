# JGB Phase336 — पूर्ण पुनः-जाँच और बची TypeScript समस्याओं के लिए सुधार

## वास्तविक स्थिति

- **Phase335 के 2,359 स्रोत फाइलों में से 2,352 अपरिवर्तित** हैं।
- **7 मौजूदा फाइलें बदलीं, 4 नई फाइलें जोड़ीं, 0 हटाईं**।
- **1,205/1,205 उपलब्ध Node `.mjs` परीक्षण सफल**, `--experimental-strip-types` के साथ। इसमें 6 नए Phase336 परीक्षण और अद्यतन Android launcher परीक्षण शामिल हैं।
- **1,364 संरचनात्मक जांचें, शून्य syntax त्रुटि:** 602 `.ts`, 162 `.tsx`, 50 `.mts`, 318 `.mjs`, 232 `.json`।
- **12/12 Android मूल-स्रोत जाँच सफल**। APK या Windows पर पूर्ण `npm run lint` का दावा नहीं।

## आपके स्क्रीनशॉट की त्रुटियों पर बदलाव

1. `SutraOneClick3503Panel.tsx` में `UNVERIFIED`, `HELD`, `SOURCE_ONLY`, `SOURCE_DISPUTED` और `APPLIED` की TypeScript मान्यता के लिए `phase280UniversalSutraScan.mjs` में छह कुंजियों का `Record<...>` annotation। यह सिर्फ प्रकार है—कोई नया ज्योतिषीय नियम नहीं।
2. `phase268AutomaticSynthesis.mjs` में category समूह और MATCH पंक्तियों के लिए सही संरचित डेटा-प्रकार दिए। इससे implicit-any callback के कारण होने वाली कुछ TS7006 त्रुटियाँ टलती हैं।
3. `phase261EvidenceSynthesis.ts` में वास्तविक `DashaPeriod` callback प्रकार जोड़े, महादशा/अन्तर्दशा निर्णय यथावत।
4. `SutraOneClick3503Panel.tsx` में विशेषज्ञ-समीक्षा प्रश्नों की डायनामिक `Record<string,string>` इंडेक्सिंग सुधारी।
5. Phase185 का पुराना परीक्षण नए सुरक्षित Windows launcher के 8 चरणों के साथ संगत बनाया। पुराने launcher को सीधे Gradle की ओर मोड़ने से TypeScript सुरक्षा-जाँच बायपास हो सकती थी, इसलिए ऐसा नहीं किया।
6. **JDK 27 का गलत PASS रोका।** Android बिल्ड JDK 21 पर ही चलेगा; प्रोजेक्ट Gradle 8.14.3 और Java 21 source पर आधारित है।

## कौन-सी गणना और दस्तावेज़ सुरक्षित हैं?

आपके प्रमाणित 109 नए सूत्र, 3,503 APA रिकॉर्ड, 83 KP रिकॉर्ड, Phase328 की ग्रह-पीड़ा/भाव-पीड़ा प्रणाली, स्रोत-ID, मूल पाठ, PDF कोड, कुंडली UI, Native PDF/Compass और Android application ID नहीं बदले गए। उपरोक्त सुरक्षा/बिल्ड-संबंधी स्थानों के अतिरिक्त मूल गणना में कोई बदलाव नहीं।

## Windows पर क्या करें?

**अनुशंसित तरीका:** `JGB336_Full.zip` को नए फोल्डर में Extract करें। पुराने Phase335 फोल्डर या APK को हटाएँ नहीं।

1. `CHECK_JGB_PHASE336_WINDOWS.cmd` चलाएँ। यह पहले Android, Node, JDK, SDK जाँचेगा; उसके बाद पूर्ण TypeScript जाँच।
2. **JAVA_HOME में JDK 21** चुनें। आपके पहले के स्क्रीनशॉट में Java 27 था, जो यहाँ स्वीकार नहीं होगा। Windows CMD में `echo %JAVA_HOME%`, `where java`, `java -version` से सही Java पता जाँचें। BellSoft JDK 21 पहले से इंस्टॉल हो तो उसका वास्तविक फ़ोल्डर चुनें।
3. जाँच का परिणाम PASS हो तो `BUILD_JGB_ANDROID_PHASE336_WINDOWS.cmd` चलाएँ। सफल APK `APK_READY` फोल्डर में होगी।
4. TypeScript FAIL पर **`JGB_PHASE336_TypeScript_Errors.txt` की पूरी फाइल** अपलोड करें। Java/SDK FAIL पर `JGB_PHASE336_Android_Environment.txt` अपलोड करें। इससे किसी बची त्रुटि का अनुमान नहीं लगाना पड़ेगा।

यदि Phase335 पहले से है और नया पूरा ZIP नहीं लगाना चाहते, तो `JGB336_Fix.zip` Extract करके उसकी फाइलें Phase335 फोल्डर में **same relative folders**, Replace के साथ कॉपी करें। **Phase333/334 पर छोटा Phase336 ZIP अकेला न लगाएँ**, क्योंकि इसमें Phase335 के पहले के 17 सुधार नहीं होंगे।

## सीमाएँ

इस Linux वातावरण में npm registry का DNS `EAI_AGAIN` है और Node 22 उपलब्ध है, जबकि वास्तविक प्रोजेक्ट Node ≥24.12 माँगता है। `node_modules` उपलब्ध नहीं। इसलिए पूर्ण TS7, React, Vite, Gradle बिल्ड अथवा आपके Windows की शेष सभी 68 त्रुटियों का पूर्ण निदान सिद्ध नहीं है। स्क्रीनशॉट के दिखाई देने वाले कारण सुधारे हैं, मगर **TypeScript PASS तभी माना जाएगा जब आपके कंप्यूटर का वास्तविक `npm run lint` सफल हो**।

## बदली फाइलें

- `scripts/android-apk-builder.mjs`
- `scripts/phase333-android-readiness.mjs`
- `src/components/SutraOneClick3503Panel.tsx`
- `src/engine/phase261EvidenceSynthesis.ts`
- `src/engine/phase268AutomaticSynthesis.mjs`
- `src/engine/phase280UniversalSutraScan.mjs`
- `src/tests/androidApkBuilderPhase185.test.mjs`

## नई फाइलें

- `BUILD_JGB_ANDROID_PHASE336_WINDOWS.cmd`
- `CHECK_JGB_PHASE336_WINDOWS.cmd`
- `PHASE336_README_HI.md`
- `src/tests/phase336TypeBoundaryAndroidAudit.test.mjs`
