# ज्योतिष ऐप — सुधार और सत्यापन

## स्थिति
दिया गया स्रोत समझकर IMPROVEMENT_PROMPT_HI.md तैयार किया गया और उसके अनुसार यह सुधार चरण लागू हुआ। पूरी ऐप की हर कमी दूर होने अथवा हर गणना स्वतंत्र रूप से प्रमाणित होने का दावा नहीं है।

## ऐप संरचना
React 19 + TypeScript + Vite; Astronomy Engine पर ग्रह/पंचांग गणनाएँ; अलग दशा, वर्ग, KP, जैमिनी, अष्टकवर्ग, मुहूर्त, मिलान और फलादेश इंजन। Firebase तथा स्थानीय संग्रह, IndexedDB calculation cache, Web Worker, service worker और Capacitor configuration मौजूद हैं। वास्तविक Android project ZIP में नहीं था।

## लागू सुधार
1. मुख्य localTimeToUtc अब उसी सख्त IANA resolver का उपयोग करता है जो जन्म-समय audit करता था। DST fold/gap, गलत timezone और गायब/अमान्य UTC offset पर चुपचाप IST या दूसरा समय नहीं चुना जाता। स्पष्ट fixed offset से ambiguous समय चुना जा सकता है।
2. कुंडली submit पर वास्तविक समय conversion की जाँच के बाद ही auto-save होता है। unresolved जन्म विवरण पर result screen नहीं खुलती और manual save रुकता है। संपादन के दौरान hooks के लिए आंतरिक placeholder बना रहता है, लेकिन वह जन्मकुंडली के रूप में दिखाई/सेव नहीं होता।
3. मुख्य जन्मकुंडली में चुना हुआ houseSystem और nodeMode लागू होता है; memo dependencies, background Worker request और Worker cache key में भी ये विकल्प शामिल हैं।
4. सामान्य save और auto-save अब चुने हुए भाव/नोड विकल्प लिखते हैं। रिकॉर्ड load करने पर UI में उपलब्ध saved विकल्प लौटते हैं। KP का पृथक निश्चित अयनांश व्यवहार रखा गया है।
5. WholeSign cusps राशि के शून्य अंश से शुरू होते हैं; Equal में लग्न के अंश बने रहते हैं। ग्रहों का house field पारंपरिक राशि-आधारित ही है; quadrant bhava/chalit mapping का संपूर्ण स्वतंत्र सत्यापन बाकी है।
6. इस इंजन की Placidus सीमा (|latitude| >= 66°) पर Equal fallback अब metadata में Equal कहलाता है और स्क्रीन पर चेतावनी आती है। यह सार्वभौमिक Placidus सीमा का दावा नहीं, वर्तमान implementation की सीमा है।
7. ऐतिहासिक timezone offsets के seconds सुरक्षित हैं। वर्ष 1–99 की UTC construction, leap day और year overflow ठीक किए गए।
8. गणना cache keys की revision बदली गई ताकि पुराने ग्रह/जन्म/Worker परिणाम संशोधित गणना पर लागू न हों। उपयोगकर्ता की saved कुंडलियाँ नहीं हटाई गईं।
9. मुख्य engine metadata में अप्रमाणित “JPL DE405” दावा हटाकर वास्तव में इस्तेमाल हो रहे Astronomy Engine और उसकी upstream accuracy target की पहचान दी गई।
10. npm dependency installation से package-lock.json बनाया गया।

## परीक्षण
- मूल baseline: 323 tests, 311 pass, 12 fail.
- अंतिम: 328 tests, 316 pass, 12 fail; नया कोई असफल test नहीं।
- पाँच नए regression tests: DST rejection/explicit offset, ऐतिहासिक seconds एवं early-year dates, settings-sensitive cache, WholeSign बनाम Equal, polar fallback disclosure.
- npm run lint: PASS (यह TypeScript check है; ESLint नहीं)।
- npm run build: PASS; मुख्य bundle लगभग 1.24 MB और >500 kB warning बनी है।
- पुराने स्रोत-जाँच tests में केवल नए validation guard, options argument और सत्य engine label की अपेक्षाएँ बदली गईं। संख्यात्मक reference values या tolerances नहीं बदले।
- विस्तृत logs: validation/baseline-tests.log, validation/final-tests.log, validation/types.log, validation/build.log.

## बची असफलताओं का वर्गीकरण
Node runner 12 failures रिपोर्ट करता है; nested parent failures के साथ नीचे 10 root assertions हैं:
- छह Android assertions: android project, synced assets, logo copies, launcher/splash resources, manifest/styles, android offline HTML उपलब्ध नहीं। dist बन चुका है, पर Android folder नहीं।
- वर्ग-कुंडली source test: पूरी स्क्रीन में D1 planets को मना करता है, जबकि फलादेश के natal chart में वही अपेक्षित है; वर्ग chart स्वयं vargaChart.planets लेता है।
- back-navigation source test: unavailable-menu का “← लग्न कुंडली” button पुराने prohibition से टकराता है।
- पंचांग tab test: पुराने “📜 पंचांग विवरण” label को खोजता है; वर्तमान label “विवरण” है।
- compact layout test: पुराने fixed source-string margin की अपेक्षा वर्तमान layout से मेल नहीं खाती।
इन पुराने assertions को केवल हरा करने के लिए सुविधाएँ/डिज़ाइन नहीं बदले गए। इन्हें browser व्यवहार आधारित tests से बदलना बाकी है।

## सत्यापन सीमाएँ और आगे का काम
- Browser binary नहीं मिली; UI/device/end-to-end परीक्षण नहीं हुआ। स्थानीय dev server में इस environment का network-interface enumeration error भी मिला। production build सफल है।
- Swiss Ephemeris तुलना के लिए Python binding स्थापित करने का प्रयास compiler अनुपलब्ध होने से विफल हुआ। कोई स्वतंत्र external ephemeris comparison पूर्ण होने का दावा नहीं।
- Astronomy Engine का upstream लक्ष्य लगभग ±1 arcminute है; यह ऐप के अयनांश, True Node, Placidus, वर्ग boundaries या भविष्यवाणी की वही precision प्रमाणित नहीं करता।
- Placidus iterative solver, अयनांश मॉडल, True Node, sunrise/polar cases, पंचांग पर्व/परंपरा नियम, KP boundary और दशा वर्ष मानक की multi-date/multi-location reference matrix चाहिए।
- ऐप में बाकी पुराने VERIFIED/सटीकता labels की व्यापक समीक्षा चाहिए। केवल इस रिपोर्ट के tests को प्रमाणित माना जाए।
- कुछ अन्य transit/export/विशेष विश्लेषण मार्ग अभी अपने defaults/fallbacks इस्तेमाल करते हैं; मुख्य जन्म-कुंडली settings सुधार को सभी modules की एकसमानता का प्रमाण न मानें।
- DST ambiguous time के लिए अलग earlier/later selector नहीं जोड़ा गया; explicit fixed-offset location की सहायता उपलब्ध है, अन्यथा गणना रुकेगी।
- Placidus को गलत रूप से “श्रीपति / प्लासिडस” कहने वाला UI label सुधारा गया है। अलग श्रीपति विकल्प जोड़ने से पहले storage/cloud schema विस्तार और संख्यात्मक तुलना चाहिए।
- Android APK, वास्तविक फोन layout, backup/restore की device जाँच और offline-update lifecycle बाकी हैं।

## चलाना
Node.js 24 में `npm ci`, `npm run lint`, `npm run build`, `npm test`। विकास के लिए `npm run dev`। dist production output है। secrets शामिल नहीं किए गए; मूल .env.example उपलब्ध है।

## संदर्भ
- https://github.com/cosinekitty/astronomy — upstream accuracy target एवं ephemeris implementation.
- https://tc39.es/proposal-temporal/docs/timezone.html — civil time ambiguity का संदर्भ; ऐप Temporal पर निर्भर नहीं है।
