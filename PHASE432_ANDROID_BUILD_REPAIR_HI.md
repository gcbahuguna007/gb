# Phase 432 — Android APK Build / PDF Repair (हिंदी)

**ऐप:** ज्योतिषाचार्य गणेश बहुगुणा · **संस्करण:** `1.46.89` · **Android versionCode:** `136`

## क्या सुधारा गया

- `NativePdfPrintPlugin.java` में Android SDK के गैर-सार्वजनिक `LayoutResultCallback` एवं `WriteResultCallback` Constructors को सीधे बनाने वाला असमर्थित कोड हटाया। इससे पहले Java compile में 4 errors आते थे।
- 18/46 पृष्ठों वाले HTML कुंडली प्रीव्यू की A4 PDF के लिए **Android Print → Save as PDF** का समर्थित तरीका रखा। केवल प्रिंट संवाद खुलने को `Saved` नहीं बताया जाता। उपयोगकर्ता को फ़ाइल स्वयं सेव कर उसकी पृष्ठ-संख्या जाँचनी होगी।
- **Share** के लिए अलग गणना-आधारित PDF मार्ग रखा। इसकी पृष्ठ-संख्या/लेआउट HTML A4 प्रीव्यू से अलग हो सकते हैं।
- पुराने सीधे WebView-PDF byte-extraction bridge को साफ Error देने वाला बनाया; वह बिना संवाद Downloads में PDF सेव होने का झूठा परिणाम नहीं देगा। स्वतंत्र **Milan PDF** सेव/प्रिंट और निजी Cached PDF प्रिंट विधियों को नहीं बदला।
- पिछले CMD लॉग में मिले 25 TypeScript diagnostics के संबंधित 5 स्रोतों में type guards, nullable data checks, cloud identity checks, numeric checks और metadata typing सुधारी। वास्तविक TypeScript typecheck का अंतिम प्रमाण Windows पर `npm run lint` है।
- `npm run build` से पहले ऑफ़लाइन फ़ॉन्ट तथा exclusive export UI gate जाँचने की स्क्रिप्ट जोड़ी।
- पुराने अष्टकूट, योनि मिलान, कुंडली चार्ट, वक्री `*`, अस्त `^` तथा बाकी ऐप फीचर सुरक्षित रखे।

## सबसे आसान तरीका — Windows लैपटॉप

1. नवीनतम ZIP को किसी नए फोल्डर में **Extract All** करें। पुराने Phase 431 फोल्डर के ऊपर फाइलें न चढ़ाएँ।
2. Node.js **24.12+**, JDK **21**, Android Studio के SDK Manager में Android API 36 और Build-Tools स्थापित करें। `ANDROID_HOME` न हो तो CMD स्क्रिप्ट सामान्य `%LOCALAPPDATA%\Android\Sdk` पथ उपयोग करेगी।
3. निकाले गए मुख्य फोल्डर में `BUILD_PHASE432_ANDROID_DEBUG_WINDOWS.cmd` पर डबल-क्लिक करें। यह सॉफ्टवेयर जाँच, फ़ॉन्ट, TypeScript, Web build, Android sync, release assets और APK build क्रम से चलाती है; त्रुटि पर रुक जाती है।
4. सफल होने पर फोल्डर `APK_READY\JGB_Phase432_Debug.apk` खुलेगा। यह **Debug APK** है, Play Store का Signed Release AAB नहीं।

## हाथ से CMD कमांड

मुख्य फोल्डर में CMD खोलकर अलग-अलग चलाएँ:

```bat
npm ci --include=dev
npm run prepare:fonts
npm run lint
npm run build
npm run android:sync
npm run test:release-artifacts
cd android
gradlew.bat :app:assembleDebug --no-daemon
```

यदि SDK पथ नहीं मिलता:

```bat
set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
echo sdk.dir=C:/Users/gcbah/AppData/Local/Android/Sdk>android\local.properties
```

**ऊपर `gcbah` केवल पिछले उपयोगकर्ता के Windows फोल्डर के लिए उदाहरण है।** अन्य कंप्यूटर पर अपना सही पथ लिखें। CMD स्क्रिप्ट पहले से `ANDROID_HOME` सेट करती है और सामान्यतः `local.properties` की आवश्यकता नहीं पड़ती।

## सत्यापन तथा सीमाएँ

- 4 Java compile errors पैदा करने वाले दोनों गैर-सार्वजनिक Callback constructors के उपयोग स्रोत से हटा दिए गए हैं।
- लक्ष्य-विशिष्ट Node.js परीक्षण एवं TypeScript source AST parsing किए गए हैं।
- इस वातावरण में npm registry और Android SDK/Gradle निर्भरताएँ उपलब्ध नहीं होने से पूरा `npm ci`, `npm run lint`, तथा `assembleDebug` यहाँ चलाना संभव नहीं था। वास्तविक **APK डिवाइस टेस्ट अभी आवश्यक** है।
- `BUILD SUCCESSFUL` केवल **Gradle** की अंतिम लाइन आने पर ही मानेँ; अन्य स्क्रिप्ट के `SUCCESS` से APK बनने का दावा नहीं होता।
- पहले से इंस्टॉल किसी दूसरे हस्ताक्षर की APK को अपडेट करने के लिए उसी signing key की आवश्यकता होगी। पुरानी ऐप हटाने से पहले कुंडलियों का बैकअप करें।

## 19 नवंबर 2026 की स्रोत-परीक्षण रिपोर्ट

- संबंधित Android print/PDF, Ashtakoot/Yoni और पिछले संस्करणों के **43 लक्षित परीक्षण पास**।
- 345 TypeScript स्रोत फ़ाइलों की Compiler AST Parsing: **0 Syntax Errors** (यह पूर्ण `tsc --noEmit` नहीं है)।
- Approved UI Export Gate: **56 TSX फ़ाइलें और 437 controls जाँचे; PASS** (संगत TS 5.8.3 Compiler API)।
- विस्तृत पुराने `.test.mjs` परीक्षण: **1119/1128 पास**, **9 असफल**। शेष पुराने परीक्षणों में हटाए गए फलित मॉड्यूल, पुराने source-lock test files और UI cache-key की पुरानी संख्या के संदर्भ हैं; इन्हें गणना-सफलता का प्रमाण न मानें।
- मूल सोर्स ZIP में offline फ़ॉन्ट binaries पहले से नहीं थे, इसलिए इस मशीन पर `verify:fonts:all` **0/9** रहा। Windows पर पहले `npm run prepare:fonts` चलाकर 9/9 जाँच पूरी करें; यह स्थानीय इंटरनेट और वैध font sources माँग सकता है।
- Android SDK यहाँ उपलब्ध नहीं था, इसलिए Java/Gradle की वास्तविक Debug APK compile और फोन पर PDF परीक्षण **Windows पर लंबित हैं**।
