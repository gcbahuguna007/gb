# Phase 242 — Android सिस्टम प्रिंट, खुली कुंडली का डेटा और A4 सुधार (v1.46.3)

**परियोजना:** ज्योतिषाचार्य गणेश बहुगुणा  
**आधार स्रोत:** Phase 241 (v1.46.2)  
**नया स्रोत:** Phase 242 (v1.46.3), Android `versionCode 50`  
**तारीख:** 12 नवम्बर 2026  
**रिलीज़ स्थिति:** संशोधित स्रोत और लक्षित परीक्षण तैयार; **पूर्ण production build, Android APK और वास्तविक डिवाइस/प्रिंटर पर 18-पृष्ठीय प्रिंट अभी अप्रमाणित।**

## 1. वास्तव में किए गए सुधार

1. **Android का मूल प्रिंट संवाद:** नया `NativePdfPrintPlugin.java` Capacitor plugin `NativePdfPrint` के रूप में register किया। `printWebView()` Android के `PrintManager` और WebView `createPrintDocumentAdapter()` को A4/रंगीन प्रिंट के लिए बुलाता है। Android में अब केवल PDF सहेजने की जगह प्रिंट संवाद खोलने का प्राथमिक रास्ता उपलब्ध है। `PrintManager` संवाद खुलना वास्तविक प्रिंट पूरा होने का प्रमाण नहीं है।
2. **18-पृष्ठीय प्रिंट-मार्ग का एकीकरण:** Android पर पहले HTML प्रिंट-प्रीव्यू के सभी 18 पृष्ठ React में माउंट किए जाते हैं; fonts तैयार होने और दो rendering frames के बाद इन्हीं पृष्ठों के लिए WebView प्रिंट शुरू किया जाता है। ब्राउज़र का Ctrl+P मार्ग यथावत रखा। **पृष्ठ संख्या/लेआउट का भौतिक सत्यापन अभी शेष है।**
3. **दूसरा प्रिंट मार्ग:** WebView print unsupported/error होने पर existing offline Canvas PDF के bytes को app-private cache में रखकर native `PrintDocumentAdapter` से print service तक भेजने की व्यवस्था। Java side में file basename, canonical private-cache path, `.pdf` extension और `%PDF-` signature जाँचे जाते हैं। फाइल की byte stream background thread पर copy होती है; cancellation/error का callback है। इस बैकअप PDF की pagination 18-पृष्ठ HTML से अलग हो सकती है।
4. **तीसरा, पुरानी APK के लिए बैकअप:** दोनों native print रास्ते अनुपलब्ध हों तो PDF सुरक्षित होती है, और संदेश स्पष्ट रूप से कहता है कि PDF viewer से प्रिंट करें। कोई असफल प्रिंट सफल घोषित नहीं होता।
5. **खुली जन्मकुंडली से वास्तविक स्नैपशॉट:** `KundliManagerView` के PDF बटन पर अब केवल नाम, तारीख, समय भेजने के बजाय उसी **unrotated natal** ग्रह, लग्न, house cusps, अयनांश, दशा, उपलब्ध Yogini दशा, D1/D9, अष्टकवर्ग, उपलब्ध षड्बल/भावबल और जैमिनी के स्रोत मान `precalculatedReport` द्वारा PDF Studio तक पहुँचते हैं। सभी पहले उपलब्ध PDF sections (KP, पंचांग, जैमिनी, मुहूर्त, षोडशवर्ग, बल) पूरी रिपोर्ट में सुरक्षित रखे जाते हैं; live natal स्रोत उपलब्ध होने पर उसे प्राथमिकता दी जाती है। `App.tsx` यह स्नैपशॉट आगे बढ़ाता है। KP अलग fixed ayanamsha पर चलती है, इसलिए उसके अलग cusp मान गलती से मुख्य जन्मपत्रिका में नहीं जोड़े जाते। अपुष्ट जन्म समय होने पर PDF बटन निष्क्रिय है।
6. **आंशिक सहेजी वर्ग-कुंडली:** मूल ग्रह/लग्न उपलब्ध होने पर केवल 16 सत्यापित शास्त्रीय षोडशवर्गों के छूटे चार्ट पुनर्गणित होते हैं; अनिश्चित D5/D8 जैसे अन्य वर्ग स्वतः प्रमाणित नहीं बताए जाते। किसी वर्ग की गणना संभव न हो तो placeholder सुरक्षित रहता है।
7. **चयनित कवर-लोगो:** PDF प्रिंट-प्रीव्यू के प्रथम पृष्ठ पर चयनित profile logo या मूल गणेश चित्र दिखता है। पहले कवर हमेशा fixed image दिखाता था।
8. **A4 shell isolation:** प्रिंट CSS में app shell और `main[data-app-screen="pdf"]` का extra padding, max-width तथा overflow हटाया है, ताकि 210 × 297 mm पृष्ठ को बेहतर print क्षेत्र मिले। अलग-अलग WebView/browser printing engines में actual QA शेष है।
9. **APK preflight repair:** `scripts/android-apk-builder.mjs` अब पहले से मौजूद Android WebView `assets/public/index.html` को स्रोत-आवश्यकता नहीं मानता; web build और Capacitor sync के **बाद** यह फाइल अनिवार्य रूप से जाँची जाती है। `--assemble-only` पहले से lint/test/build/sync किए स्रोत से APK बनाने देता है, अनावश्यक दोहरा npm install/build नहीं करता।
10. **वर्ज़न और जाँच:** `package.json`, `package-lock.json`, Android Gradle संस्करण एकरूप, नया `VERIFY_PHASE242_WINDOWS.cmd` दिया। पहले Phase 241 का कोड सुरक्षित रखा।

## 2. बदली/नई महत्वपूर्ण फाइलें

- `src/components/AdminPDFStudio.tsx`
- `src/components/Kundli46PageDocument.tsx`
- `src/components/KundliManagerView.tsx`
- `src/App.tsx`
- `src/engine/pdfGeneratorEngine.ts`
- `src/engine/kundli46PageEngine.ts`
- `src/engine/capacitorBridge.ts`
- `android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/NativePdfPrintPlugin.java` **(नई)**
- `android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/MainActivity.java`
- `src/tests/phase242NativePrintIntegration.test.mjs` **(नई)**
- `android/app/build.gradle`, `package.json`, `package-lock.json`
- `VERIFY_PHASE242_WINDOWS.cmd`, `scripts/android-apk-builder.mjs`, `PHASE242_NATIVE_PRINT_AND_SNAPSHOT_QA_HI.md`, `README.md`

## 3. इस वातावरण में किए गए परीक्षण

| परीक्षण | वास्तविक परिणाम |
|---|---|
| Phase 237/238/240/241/242 लक्षित Node MJS परीक्षण | **34/34 PASS**, source-level और शुद्ध गणनात्मक display helper checks |
| बदली हुई TypeScript/TSX फाइलों की global TypeScript `transpileModule` syntax जाँच | **PASS, 0 syntax errors**; यह पूर्ण project typecheck नहीं है |
| नया Java native plugin, Android/Capacitor के न्यूनतम स्थानीय stub APIs के साथ `javac` | **PASS**; Android SDK पर Gradle compile का विकल्प नहीं |
| npm registry से संचार | **FAILED** — `EAI_AGAIN` DNS; नई निर्भरताएँ डाउनलोड नहीं हुईं |
| पूर्ण `npm ci`, `npm run lint`, `npm test`, `npm run build` | **नहीं चल सके** — node_modules उपलब्ध नहीं; मौजूदा Node 22.16.0, आवश्यक locked dependencies में Node 24.12+ की जरूरत |
| Android SDK API 36, Gradle `assembleDebug`, APK | **नहीं चल सके** — Android SDK नहीं मिला; पहली preflight ने पुराने missing generated index पर भी विफलता दिखाई, जिसे नए source में ठीक किया |
| वास्तविक Android 18-पृष्ठ A4, browser PDF / physical printer | **नहीं चल सके** — runtime, dependencies, physical Android/printer की आवश्यकता |

## 4. 46-पृष्ठ वाले कार्य की स्पष्ट स्थिति

मूल `KUNDLI_46_PAGES_MAPPING.md` में पृष्ठ **19–46** अधिकांशतः स्वचालित फलादेश, शनि फल, दोष, उपाय और रत्न-सुझाव हैं। इन्हें पूर्व संस्करण में **जानबूझकर निष्क्रिय** किया गया था। इसलिए Phase 242 में झूठे/रिक्त 28 पृष्ठ जोड़कर 46-पृष्ठ पूर्ण नहीं घोषित किया गया। अभी ऐप के सक्रिय, गणनात्मक पृष्ठ **1–18** हैं। 46-पृष्ठीय नया संस्करण चाहिए तो पहले 19–46 के लिए स्वीकृत, सत्यापित **गणनात्मक या संपादकीय** विषय-सामग्री अलग तैयार करनी होगी, बिना अनिच्छित फलादेश वापस जोड़ने के।

## 5. Windows पर वास्तविक build / debug APK की प्रक्रिया

1. **Node.js 24.12+**, internet-enabled npm, **JDK 17+**, Android Studio/SDK **API 36** और build tools इंस्टॉल हों।
2. ZIP निकालें, `app_work` खोलें और `VERIFY_PHASE242_WINDOWS.cmd` चलाएँ। यह targeted tests → `npm ci` → `npm run lint` → full tests → web build → Capacitor sync → Android check → debug APK build (`--assemble-only`) क्रम में चलता है।
3. सभी चरण पास होने पर `app_work/APK_READY/Jyotishacharya_Ganesh_Bahuguna_Debug.apk` बनेगी। **यह फ़ाइल इस ChatGPT वातावरण में नहीं बनी है।**
4. ऐप की **अपनी कुंडली** खोलें, PDF बटन से प्रेस करें, एक-एक करके 18 पृष्ठ, D2/D9/D60 chart, अज्ञात data placeholder, A4 margins, मुखपृष्ठ चित्र, family और सही जन्मस्थान/timezone देखें।
5. Android में सिस्टम प्रिंट चुनें: पहले 18-पृष्ठीय WebView रास्ता जाँचें; अगर वह उपलब्ध न हो तो PDF fallback और सेव/शेयर। फोन में वास्तविक physical printer या Print to PDF service से पृष्ठ संख्या व readable Devanagari जाँचें।
6. APK release signing, fingerprint, device version upgrades, offline fallback और user-data backup की अलग जाँच आवश्यक है। `android/app/src/main/assets/public` के पुराने पैकेज्ड web assets को नया build/sync किए बिना सीधे पुरानी assets से APK बनाना **सही नहीं** है।

**सार:** Native Android print infrastructure, live chart → PDF source transfer और लक्षित source QA सुधरे हैं। **46 पृष्ठ, पूर्ण production build, APK तथा print parity को अभी पूर्ण/प्रमाणित न मानें।**
