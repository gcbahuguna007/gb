# JGB Phase340–343 — Android APK के लिए सरल निर्देश

## क्या बदला है
- **Phase340:** Windows में Java/SDK, लॉकफाइल के अनुसार npm install, पूर्ण TypeScript जाँच और हर त्रुटि का अलग लॉग।
- **Phase341:** कुंडली के प्रथम पृष्ठ पर मूल गणेश जी का चित्र ज्यामितीय केंद्र में; पृष्ठ 2 से हर पृष्ठ पर मूल ऐप लोगो 5.5% opacity पर। WebView/HTML व Canvas कुंडली PDF में नीति एक समान। अन्य PDF की सेटिंग नहीं बदली।
- **Phase342:** पहले से स्वीकृत ज्योतिषीय इंजन में बदलाव नहीं। पाँच मूल owner-certified इंजन फाइलों के SHA256 लॉक और विशेष regression tests।
- **Phase343:** एक Windows बिल्ड-स्क्रिप्ट सभी चरण जाँचकर Android Debug APK बनाती है। विफल चरण के लिए अलग पाठ्य-लॉग बनता है।

## सबसे आसान तरीका
1. **JGB_Phase343_Full_Source.zip** को नया, खाली फोल्डर बनाकर उसमें Extract करें। पुराने Phase337–339 फोल्डरों से फाइलें मिलाएँ नहीं।
2. उस फोल्डर में `package.json` देखें।
3. इंटरनेट चालू रखें। Java 21, Node.js 24.12+ और Android API 36/Build-Tools 36 इंस्टॉल होने चाहिए।
4. केवल **`BUILD_JGB_ANDROID_PHASE343_WINDOWS.cmd`** डबल-क्लिक करें। चरणों के पूरा होने तक CMD बंद न करें।
5. सफलता पर APK: `APK_READY\Jyotishacharya_Ganesh_Bahuguna_Debug.apk`। यह **Debug APK** है, Play Store रिलीज़ नहीं।

## त्रुटि आए तो क्या भेजें?
मुख्य फोल्डर में `JGB_RELEASE_LOGS` बनेगा। विफल चरण का `.txt` लॉग अपलोड करें। काली CMD में वही फाइल का नाम दिखाई देगा। पुरानी Phase336 की त्रुटि-फाइल भेजने की ज़रूरत नहीं।

## अलग-अलग चरण जाँचना हो तो
- `CHECK_JGB_PHASE340_WINDOWS.cmd` — Node, Java, SDK, npm निर्भरता और TypeScript।
- `CHECK_JGB_PHASE341_PDF_WINDOWS.cmd` — गणेश कवर तथा logo watermark tests।
- `CHECK_JGB_PHASE342_ASTRO_WINDOWS.cmd` — ग्रह-भाव पीड़ा और स्वामी-प्रमाणित नियमों के regression tests।
- `BUILD_JGB_ANDROID_PHASE343_WINDOWS.cmd` — उपरोक्त और पूरे ऐप के npm tests, नौ आवश्यक फॉन्ट तैयार करना, Web build, Capacitor sync, Gradle और APK सत्यापन।

## महत्वपूर्ण सीमाएँ
- इस स्रोत ZIP में आवश्यक Google Noto, Vesper और Sumana फॉन्ट की binaries **शामिल नहीं हैं**; `npm run prepare:fonts` उन्हें लाइसेंस और सत्यापन के साथ build के दौरान प्राप्त करता है।
- इस स्रोत ZIP में तैयार APK शामिल **नहीं** है। इस वातावरण में npm dependencies/Java 21/Android SDK का पूरा build उपलब्ध नहीं है, अतः पूर्ण TypeScript 7 semantic check और Gradle APK compile का सफल परिणाम अभी **अप्रमाणित** है।
- PNG कवर और watermark दोनों रास्तों के automated tests सफल हैं, पर **वास्तविक Android WebView से निकली पूरी 18/46-पृष्ठीय PDF** का दृश्य परीक्षण Windows/Android के बाद करना होगा।
- ज्योतिषीय owner policy के गणना-सूत्र अपरिवर्तित हैं; पांच source SHA256 hashes `validation/PHASE342_OWNER_LOGIC_SOURCE_LOCK.json` में रखे हैं।
