# JGB Phase336 — पूर्ण स्रोत पुनः-जाँच, स्थिर टाइप सीमा और Java 21

## सुधार

1. Phase280 की छह मूल source-status कुंजियों को JavaScript→TypeScript सीमा पर स्पष्ट घोषित किया, गणना नहीं बदली।
2. Phase268 की श्रेणी और मूल प्रमाण पंक्तियों को जाँचे हुए TypeScript-समर्थ प्रकार दिए।
3. दशा/अन्तर्दशा callbacks पर असली `DashaPeriod` प्रकार लगाया।
4. APA स्क्रीन के गतिशील विशेषज्ञ-प्रश्नों के लिए सही `Record<string,string>` indexing की।
5. पुराने Phase185 Android launcher परीक्षण को वर्तमान आठ-चरणीय सुरक्षित बिल्ड के अनुकूल बनाया; `npm run lint` और `npm test` कभी बायपास नहीं होते।
6. Android readiness और Gradle builder को **JDK 21** पर लगाया। Java 27 को इस Gradle 8.14.3 परियोजना के लिए PASS नहीं कहा जाएगा।

## Windows पर उपयोग

पूरे Phase336 ZIP को अलग फोल्डर में निकालें, या केवल बदलावों का ZIP अपने Phase335 पर फोल्डर संरचना सहित कॉपी करें।
पहले `CHECK_JGB_PHASE335_TYPES_WINDOWS.cmd` चलाएँ; सफल होने पर `BUILD_JGB_ANDROID_PHASE333_WINDOWS.cmd`।
यदि त्रुटि रहे तो पूरा `JGB_PHASE335_TypeScript_Errors.txt` अपलोड करें। यह दस्तावेज़ पूर्ण TypeScript, Android APK या डिवाइस परीक्षण सफल होने का दावा नहीं करता।

## डेटा संरक्षण

जन्म-कुंडली/APA/KP/109 owner सूत्र/3,503 मूल APA पाठ/83 KP संग्रह के गणना-नियम इस पैच में अपरिवर्तित हैं। JavaScript की गणनात्मक शाखाएँ, ग्रह-भाव निर्णय, source-ID और फलित अनुमति में परिवर्तन नहीं।

### Phase336 नई Windows स्क्रिप्ट

1. `CHECK_JGB_PHASE336_WINDOWS.cmd` डबल-क्लिक करें। यह Android/Java/SDK जाँच और वास्तविक TypeScript जाँच दोनों करता है तथा अलग-अलग TXT लॉग बनाता है।
2. दोनों जाँच PASS होने पर `BUILD_JGB_ANDROID_PHASE336_WINDOWS.cmd` चलाएँ; इसमें वही सुरक्षित आठ-चरणीय बिल्ड और वास्तविक APK बनने की शर्त है।
3. यदि Java 27 दिखे, तो BellSoft/Android Studio के JDK 21 वाले वास्तविक इंस्टॉलेशन पथ को `JAVA_HOME` में चुनें। `where java` और `java -version` से जाँचें। JDK 27 को केवल Java 21 source होने के आधार पर समर्थित न मानें।
4. `JGB_PHASE336_TypeScript_Errors.txt` में त्रुटियाँ बचें तो वही पूरी फाइल अपलोड करें। पिछली स्क्रीन के कुछ errors ठीक होने से सभी errors का समाधान स्वतः सिद्ध नहीं है।
