# JGB Phase333 — Android एप्लिकेशन तैयार करने हेतु अंतिम स्रोत-पैक

यह **Android-ready source project** है; इसमें पहले के Phase332 तक के ज्योतिष सूत्र, UI, PDF, KP, APA, अष्टकवर्ग और कस्टम Native Plugin सुरक्षित हैं। यह अपने-आप बना हुआ APK नहीं है। APK बनाने के लिए आपके Windows कंप्यूटर पर Android SDK और इंटरनेट पर npm/Gradle निर्भरताओं की आवश्यकता है।

## कंप्यूटर पर एक बार स्थापित करें

1. **Node.js 24.12.0 या नया** (`node -v` से देखें)। Node.js 22 इस प्रोजेक्ट की लॉक की गई release आवश्यकता पूरी नहीं करता।
2. **Android Studio 2025.2.1 या नया**, इसमें SDK Manager से **Android API 36**, **SDK Build-Tools 36.x**, **Platform-Tools**, SDK Command-line Tools स्थापित करें। Android Studio का Gradle JDK **21 या नया** चुनें। आपके पास BellSoft Liberica OpenJDK 21 है तो वह भी चल सकता है; `JAVA_HOME` सही पथ पर सेट करें।
3. पहली बार बिल्ड में इंटरनेट आवश्यक है: `npm ci` के पैकेज, आधिकारिक लाइसेंस वाले देवनागरी फ़ॉन्ट और Gradle निर्भरताएँ डाउनलोड होंगी। **फ़ॉन्ट बाइनरी, Android SDK और npm node_modules को स्रोत ZIP में जानबूझकर नहीं रखा गया है।**
4. ZIP को Windows में अंग्रेज़ी वर्णों वाले छोटे फोल्डर में Extract करें, उदाहरण `C:\JGB\Phase333\`। ZIP के भीतर `android/` और `scripts/` फ़ोल्डर वैसे ही रहने दें।

## एक क्लिक से तैयार करें

**पहला चरण:** `CHECK_JGB_ANDROID_PHASE333_WINDOWS.cmd` खोलें। यदि कोई `[FAIL]` दिखे तो बताई हुई Node/JDK/SDK आवश्यकता पूरी करें।

**दूसरा चरण:** `BUILD_JGB_ANDROID_PHASE333_WINDOWS.cmd` चलाएँ। यह क्रमशः npm के निश्चित संस्करण स्थापित करता है, TypeScript जाँचता है, टेस्ट चलाता है, वेब बंडल बनाता है, केवल नवीन वेब assets Android में डालता है, native release source-check करता है और Gradle debug APK बनाता है। पहली विफलता पर रुक जाता है; सफलता का झूठा संदेश नहीं देता।

**बनी हुई APK:** `APK_READY\Jyotishacharya_Ganesh_Bahuguna_Debug.apk`। कमांड उसकी SHA-256 भी दिखाएगा।

Android Studio से जाँचना हो तो **Open** में स्रोत का `android` फोल्डर चुनें। Gradle Sync के बाद `Build > Build APK(s)`। लेकिन पहले वेब build और Capacitor copy आवश्यक हैं—केवल Android Studio खोलने से React ऐप के assets नहीं बनेंगे।

## यदि command न चले

- `node` नहीं मिला: Node 24.12+ इंस्टॉल कर नया Terminal खोलें।
- `JDK 21+ unavailable`: `JAVA_HOME` अपने वास्तविक JDK 21 folder पर सेट करें; Android Studio > Settings > Build Tools > Gradle में भी JDK 21 चुनें।
- `SDK API 36`/`Build-Tools 36.x` नहीं मिला: Android Studio > Tools > SDK Manager से स्थापित करें; आवश्यकता हो तो `ANDROID_HOME` सेट करें।
- `npm ci` या Fonts fetch विफल: इंटरनेट/प्रॉक्सी और npm registry जाँचें। किसी अज्ञात वेबसाइट से JDK/फ़ॉन्ट या Gradle JAR न लें।
- `TypeScript check`/`Tests` विफल: बिल्ड वहीं रोकें, त्रुटि की पंक्तियों को ठीक करें; यह प्रमाण नहीं कि Android APK सफल है।
- `Android WebView index.html नहीं मिली`: `npm run build`, फिर `npm run android:sync` चलाएँ।
- APK पहले से इंस्टॉल है लेकिन नई debug APK नहीं लग रही: Android को update करने के लिए **वही package ID और वही signing key** आवश्यक है; debug बनाम release key बदलने पर install/update विफल हो सकता है। **पुरानी ऐप अनइंस्टॉल करके अपने सहेजे डेटा का नुकसान न करें।** Backup और signing-key की पुष्टि के बाद ही अपडेट करें।

## सुरक्षा और रिलीज़

- यह स्क्रिप्ट **debug APK** बनाती है। Google Play / सार्वजनिक रिलीज़ हेतु Android Studio में Signed App Bundle/AAB और आपकी स्वयं की **स्थायी सुरक्षित signing key** आवश्यक है। अपनी निजी signing key, पासवर्ड या `google-services.json` सार्वजनिक ZIP या चैट में न भेजें।
- रिलीज़ का `versionCode` अपने पूर्ववर्ती प्रकाशित APK से अधिक होना चाहिए; अभी मूल परियोजना का संस्करण यथावत रखा गया है।
- स्क्रिप्ट कोई birth chart, उपयोगकर्ता डेटा या जातक की कुंडली नहीं मिटाती। नया APK बनाते समय स्रोत के मौजूदा गणना/स्क्रीन नियम नहीं बदले गए।
- कोई नया चिकित्सकीय निदान या औषधि-निर्देश सक्रिय नहीं किया गया है।

## सत्यापन सीमा

स्रोत और परीक्षणों की स्थानीय जाँच ZIP के साथ दी गई रिपोर्ट में है। यह वातावरण Android SDK / API36 तथा Node 24/npm निर्भरताओं से सुसज्जित नहीं था; इसलिए **इस ZIP के भीतर संकलित APK, सफल Android Studio Run, या वास्तविक डिवाइस सत्यापन का दावा नहीं किया जाता।**
