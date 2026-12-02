# चरण 185 · Windows पर Android APK के लिए तैयार प्रोजेक्ट

**एप्लीकेशन:** ज्योतिषाचार्य गणेश बहुगुणा  
**प्लेटफ़ॉर्म:** React/TypeScript + Capacitor 8 + Android Gradle  
**तारीख:** 11 नवम्बर 2026

## ZIP में पहले से तैयार सामग्री

- `android/` के अंदर native Java कोड, Manifest, Launcher Icon, Splash, Gradle फ़ाइलें, Windows `gradlew.bat` एवं **Gradle Wrapper JAR**।
- Android `applicationId`: `in.jyotishacharyaganeshbahuguna.app`।
- `compileSdkVersion=36`, `targetSdkVersion=36`, `minSdkVersion=24`।
- ऐप के ऑफलाइन चलने के लिए `android/app/src/main/assets/public/` में तैयार web assets, PDF फ़ॉन्ट, पंचांग व सूत्र डेटा।
- `package-lock.json` और `capacitor.config.ts`; सभी Capacitor 8 plugins के native Gradle references।
- `BUILD_ANDROID_APK_WINDOWS.cmd` और `CHECK_ANDROID_WINDOWS.cmd` — नए स्वचालित साधन।

## Windows कंप्यूटर पर एक बार स्थापित करें

1. **Node.js 22 या नया** स्थापित करें और CMD में `node -v` तथा `npm -v` से जाँचें।
2. **Android Studio 2025.2.1 या नया** स्थापित करें। Capacitor 8 के लिए आवश्यक है।
3. Android Studio में **Tools → SDK Manager** से Android SDK Platform **API 36**, Android SDK Build-Tools तथा Android SDK Platform-Tools स्थापित करें।
4. Android Studio के अंदर मिलने वाला **JDK (Gradle JDK)** उपयोग करें। यदि Windows CMD को Java न मिले तो `JAVA_HOME` में Android Studio के `jbr` फ़ोल्डर का पथ सेट करें।
5. पहली बार Gradle चलाने पर इंटरनेट आवश्यक हो सकता है, क्योंकि Gradle और Android निर्भरताएँ डाउनलोड होती हैं। बाद में कैश रहने पर कई काम ऑफलाइन चलेंगे।

## सबसे आसान तरीका — दो बार क्लिक करें

1. ZIP को पहले पूरा **Extract** करें। ZIP के भीतर से `.cmd` न चलाएँ।
2. निकाले गए `app_work` में **`CHECK_ANDROID_WINDOWS.cmd`** चलाएँ। यह केवल जाँच करेगा, कुछ हटाएगा नहीं।
3. सभी आवश्यकताएँ पूरी हों तो **`BUILD_ANDROID_APK_WINDOWS.cmd`** चलाएँ।
4. यह क्रम से `npm ci`, `npm run build`, `npm run android:sync`, स्रोतों की जाँच और `gradlew.bat :app:assembleDebug` चलाएगा।
5. सफल होने पर APK यहाँ मिलेगी: `app_work\APK_READY\Jyotishacharya_Ganesh_Bahuguna_Debug.apk`।

### CMD द्वारा वैकल्पिक तरीका

```cmd
cd /d "D:\YourExtractedFolder\app_work"
npm run android:apk:check
npm run android:apk:debug
```

ऊपर `D:\YourExtractedFolder` केवल उदाहरण है; अपने कंप्यूटर का वास्तविक फ़ोल्डर चुनें।

### Android Studio से बनाना हो

ZIP के हल्के संस्करण में `node_modules/` नहीं है। **Android Studio के Gradle Sync से पहले** `app_work` में CMD खोलकर `npm ci` अवश्य चलाएँ; अन्यथा Capacitor Gradle modules नहीं मिलेंगे। इसके बाद `android/` खोलें, Gradle Sync पूरा होने दें और **Build → Build APK(s)** चुनें।

## हस्ताक्षर और सुरक्षा

- स्वचालित कमांड **debug APK** बनाती है, जो निजी परीक्षण के लिए है।
- दूसरों को वितरित करने या Play Store पर देने के लिए Android Studio → **Generate Signed App Bundle / APK** से अपने सुरक्षित key store का उपयोग करें।
- किसी भी `.jks`, `.keystore`, `local.properties`, `.env` या पासवर्ड को साझा ZIP में न डालें।
- पहले से स्थापित ऐप को अपडेट करने के लिए उसी signing key की ज़रूरत हो सकती है; Debug और Release हस्ताक्षर अलग होते हैं।
- Release versionCode को आवश्यकतानुसार बढ़ाएँ; वर्तमान ऐप का पहचानकर्ता/लोगो नहीं बदला गया है।

## सीमाएँ और गुणवत्ता जाँच

यह प्रोजेक्ट में Android बिल्ड की आवश्यक स्क्रिप्ट व विन्यास तैयार करता है; आपके अपने Windows सिस्टम पर Android Studio, SDK या signing key अपने-आप नहीं लगा सकता। यदि SDK/JDK नहीं मिलेगा तो स्क्रिप्ट हिंदी में कारण बताकर **APK बनाने से पहले रुकेगी**।

`npm run verify:release-phase183` सभी 3,503 स्रोतों और Android की web assets का अक्षरशः मिलान करता है। इस चरण में ज्योतिषीय सूत्रों, मूल ग्रंथ-पाठ या निजी फलादेश के नियम नहीं बदले गए।
