# JGB Phase333 — Android-ready अंतिम स्रोत ZIP : सत्यापन रिपोर्ट

दिनांक: 15 नवम्बर 2026। आधार: `JGB_Phase332_APA_KP_PDF_Source_Integration_PreBuild.zip`।

## वास्तविक कार्य

JGB के मौजूदा Android/Capacitor प्रोजेक्ट को सुरक्षित रखा गया है; इसे नया खाली प्रोजेक्ट बनाकर प्रतिस्थापित नहीं किया गया। Android प्रोजेक्ट में `MainActivity`, Native PDF/Compass plugins, AndroidManifest, icons, splash resources, Capacitor config, Gradle Wrapper पहले से मौजूद थे। चार मौजूदा *केवल बिल्ड से संबंधित* फाइलें बदली गईं: `package.json`, `scripts/android-apk-builder.mjs`, `BUILD_ANDROID_APK_WINDOWS.cmd`, `CHECK_ANDROID_WINDOWS.cmd`।

**नया:**

- `CHECK_JGB_ANDROID_PHASE333_WINDOWS.cmd` — SDK/Node/JDK स्रोत की जाँच।
- `BUILD_JGB_ANDROID_PHASE333_WINDOWS.cmd` — `npm ci`, TypeScript, परीक्षण, web production build, Capacitor sync, स्रोत-अखंडता-जाँच तथा Gradle debug APK को एक क्रम में चलाता है।
- `scripts/phase333-android-readiness.mjs` — बिना npm निर्भरताओं के 12 स्रोत-जाँच, तथा Node 24.12+, JDK 21+, SDK API 36 और Build-Tools 36.x की पर्यावरण-जाँच।
- `src/tests/phase333AndroidReady.test.mjs` — Android तैयारी के 11 नए परीक्षण।
- `ANDROID_PHASE333_START_HERE_HI.md` — हिंदी में Android Studio और Windows पर बनाने के चरण।
- `validation/phase333/` में जांच विवरण।

पुराने Android Windows बटन अब नई जाँच/बिल्ड प्रक्रिया को ही खोलते हैं। `package.json` में `android:source:check` और `android:setup:check` जोड़े गए हैं। Java 21 के मूल कोड के अनुरूप Android बिल्डर में JDK की न्यूनतम सीमा 17 से बढ़ाकर 21 की गई है।

## परीक्षण और सुरक्षा

| जाँच | परिणाम |
|---|---|
| Phase333 स्रोत-संरचना | 12/12 सफल |
| Phase333 नए Android तैयारी परीक्षण | 11/11 सफल |
| Phase300–333 सभी उपलब्ध `.test.mjs` Node परीक्षण | **434/434 सफल** |
| मूल Phase332 के बदले गए स्रोत-फाइल | सिर्फ 4 बिल्ड-संबंधी |
| मूल Phase332 की अपरिवर्तित फाइलें | **2,341/2,345** |
| `src/` में वास्तविक गणना/UI कोड | **अपरिवर्तित** (केवल नई टेस्ट फाइल) |
| `android/app/src/main/` के संसाधन और Java कोड | **अपरिवर्तित** |
| Gradle Wrapper JAR | ZIP archive वैध, Main class मौजूद |
| `package.json` और `package-lock.json` निर्भरताएँ | आपस में संगत |
| अंतिम वेब उत्पादन बिल्ड | यहाँ नहीं हुआ |
| वास्तविक Android debug APK | यहाँ नहीं बन सका |
| Android device/Studio रन | यहाँ परीक्षण नहीं हुआ |

Node परीक्षण इस वातावरण के Node.js 22.16.0 में `--experimental-strip-types` के साथ चलाए गए; यह रिलीज़ Node 24.12.0 पर पूर्ण `npm test` का विकल्प नहीं है। यहाँ Java 21 मौजूद है, लेकिन Node 24+ और Android SDK API 36/Build-Tools 36.x उपलब्ध नहीं थे। इसलिए `npm ci`, पूर्ण TypeScript `lint`, Vite build, Gradle assemble और Android emulator/device परीक्षण सत्यापित नहीं किए जा सके।

## Windows पर APK बनाएँ

1. ZIP पूरी तरह Extract कर लें; उदाहरण `C:\JGB\Phase333\`।
2. Node.js **24.12.0+**, Android Studio **2025.2.1+**, SDK Platform **API 36**, SDK Build-Tools **36.x**, Platform Tools, और **JDK 21+** उपलब्ध करें। आपके BellSoft Liberica OpenJDK 21 का उपयुक्त इंस्टॉलेशन स्वीकार्य है; `JAVA_HOME` आवश्यकतानुसार सेट करें। Android Studio का bundled JBR 21+ भी समर्थित है।
3. `CHECK_JGB_ANDROID_PHASE333_WINDOWS.cmd` चलाएँ। `FAIL` होने पर कोई भी APK सफल नहीं माना जाएगा।
4. `BUILD_JGB_ANDROID_PHASE333_WINDOWS.cmd` चलाएँ। यह npm पर लॉक किए गए पैकेज और लाइसेंस वाले ऑफलाइन फ़ॉन्ट **बिल्ड के समय** स्थापित करके पूरी गुणवत्ता-जाँच के बाद Debug APK तैयार करेगा। पहली बार इंटरनेट आवश्यक होगा।
5. सफल होने पर `APK_READY\Jyotishacharya_Ganesh_Bahuguna_Debug.apk` बनेगी, साथ में SHA-256 दिखाई जाएगा। यह केवल **debug APK** है। Play Store के लिए आपकी निजी signing key, बढ़ा हुआ versionCode और Signed AAB चाहिए।

**ध्यान दें:** Android SDK, Gradle distribution, Node.js, `node_modules`, डाउनलोड होने वाले फ़ॉन्ट-बाइनरी और आपकी निजी signing key को प्रोजेक्ट ZIP में नहीं रखा गया है। इन्हें उचित installer/SDK Manager के माध्यम से लक्ष्य Windows मशीन में तैयार करना आवश्यक है। पुराने इंस्टॉल पर update करते समय package ID और signing identity का मेल अनिवार्य है। बिना backup पुराने ऐप को uninstall न करें।

## निष्कर्ष

**यह अंतिम Android-ready SOURCE ZIP है, बना हुआ APK नहीं।** पुरानी ज्योतिषीय गणना, सूत्र, डिस्प्ले, PDF/Native Java फीचर और उपयोगकर्ता-डेटा संरचना बदलने के बजाय सुरक्षित रखे गए हैं। Android APK के सत्यापित होने की स्थिति लक्ष्य कंप्यूटर पर सभी चरण सफल होने के बाद ही मानी जाएगी।
