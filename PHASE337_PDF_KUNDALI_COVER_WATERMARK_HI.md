# JGB Phase337 — जन्मकुंडली PDF कवर एवं Watermark

## स्वामी द्वारा निर्धारित लक्ष्य
- **पहला PDF पृष्ठ:** उपयोगकर्ता-प्रदत्त `Ganesha with Astrology Chart and Quill(1).png` को केंद्र में, उसके मूल अनुपात और alpha transparency के साथ दिखाना। पहले पृष्ठ पर ऐप लोगो-watermark नहीं।
- **पृष्ठ 2 से अंतिम पृष्ठ:** एप्लिकेशन के मौजूदा आधिकारिक लोगो को प्रत्येक पृष्ठ के मध्य बहुत हल्के watermark के रूप में दिखाना, ताकि पाठ पढ़ा जा सके।
- ग्रह, राशि, भाव, KP/APA नियम, पृष्ठ-संख्याएँ, संख्यात्मक गणना तथा अन्य एप्लिकेशन फीचर अपरिवर्तित।

## बदली गई वास्तविक PDF प्रणालियाँ
1. `src/components/Kundli46PageDocument.tsx`: वास्तविक Android WebView/HTML **18/46 A4 पृष्ठों** के प्रथम कवर का चित्र निश्चित स्थानीय PNG हो गया। मौजूदा ऐप लोगो को कवर में नहीं लगाया जाता। पहले से मौजूद HTML watermark CSS पृष्ठ 2 से आगे उपयोग होती है।
2. `src/index.css`: आगे के पृष्ठों में वास्तविक ऐप लोगो का सूक्ष्म watermark अब श्वेत कार्ड के ऊपर भी 5% opacity पर दिखाई देता है; संपर्क/टैप व्यवहार नहीं बदलता।
3. `src/engine/personalityCanvasPdf.ts`: `referenceKundli` का पहले पृष्ठ का चित्र पृष्ठ की दोनों दिशाओं के सटीक केंद्र में। अन्य Kundli Canvas मोड में भी वही कवर चित्र। PDF का प्रथम पृष्ठ बिना watermark, उसके बाद के प्रत्येक पृष्ठ पर वास्तविक लोगो **एक बार** 5.5% opacity पर; कक्ष/चार्ट के अलग लोगो दोबारा नहीं लगाए जाते। अन्य, गैर-कुंडली Canvas रिपोर्ट की पुरानी watermark व्यवस्था सुरक्षित।
4. `src/engine/kundliPdfCoverAssets.ts`: HTML और Canvas द्वारा साझा स्थानीय cover-asset URL।
5. `public/assets/pdf/ganesh-kundali-cover.png`: उपयोगकर्ता का मूल PNG अक्षरशः कॉपी; SHA-256 `8226a6513c63ba876cc351ed6b96df024f8b8ac5c86be22d9990e82f67ff5eac`।
6. `src/tests/phase242NativePrintIntegration.test.mjs`: पुराने 'किसी भी चुने हुए लोगो को कवर पर दिखाओ' परीक्षण को नई स्वामी-निर्देशित स्थायी कवर शर्त के अनुरूप बदला।
7. `src/tests/phase337KundliCoverWatermark.test.mjs`: कवर PNG, WebView print-पथ, Canvas PDF का प्रथम/बाद के पृष्ठों का इमेज-ड्रा-काउंट तथा वास्तविक ऐप-लोगो-परिचय जाँच।

## परिणाम
- **Node `.test.mjs` संग्रह:** 1,209/1,209 pass।
- बदली हुई TS/TSX फाइलों की TypeScript **syntax** पार्सिंग सफल।
- Canvas PDF इमेज-ड्रा टेस्ट: प्रथम पृष्ठ पर PNG एक बार, लोगो शून्य; बाद के प्रत्येक पृष्ठ पर लोगो एक बार; प्रथम चित्र का केंद्र व aspect ratio जाँचा।
- Chromium की स्वतंत्र 3-पृष्ठीय दृश्य fixture: PDF बनाया और रेंडर छवियाँ देखकर cover, watermark, हिंदी अक्षर व text readability देखी। यह **पूरा ऐप चलाकर निकाली गई PDF नहीं** है।
- Android native WebView के वास्तविक डिवाइस पर 18/46-पृष्ठीय छपाई, पूर्ण npm/TypeScript build और APK निर्माण **इस वातावरण में सत्यापित नहीं हुए**; Windows पर Phase336 बिल्ड/प्रीफ्लाइट प्रक्रियाएँ पहले की तरह आवश्यक हैं।

## Windows पर आगे
- यदि पुराना **Phase336** पूरा Extract है, तो `JGB337_Fix.zip` से फाइलें उसकी उसी folder hierarchy में Replace करें।
- यदि पहले Phase333/334/335 चला रहे हैं, तो `JGB337_Full.zip` को नए फोल्डर में Extract करें, पुराने फोल्डर को न मिटाएँ।
- JDK 21 (`java -version` और `echo %JAVA_HOME%`) तथा SDK API36 की जाँच के बाद **इसी Phase337 फोल्डर** में `CHECK_JGB_PHASE337_WINDOWS.cmd` और PASS के बाद `BUILD_JGB_ANDROID_PHASE337_WINDOWS.cmd` चलाएँ। दोनों wrapper पिछली जाँची हुई Phase336 बिल्ड प्रक्रिया को बिना बदलाव चलाते हैं।
- सफल वास्तविक APK बिल्ड के बाद 18/46 पृष्ठों की PDF अपने Android डिवाइस पर निर्यात करके पहले, दूसरे और अंतिम पृष्ठ का दृश्य परीक्षण करें।
