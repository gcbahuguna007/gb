# Phase 244 — HTML/A4 का वास्तविक PDF निर्यात (v1.46.5)

**तिथि:** 12 नवम्बर 2026  
**आधार स्रोत:** Phase 243 v1.46.4 ZIP  
**नया संस्करण:** v1.46.5 · Android `versionCode 52`  
**रिलीज़ स्थिति:** स्रोत सुधार एवं सीमित परीक्षण सफल; पूर्ण Android APK, डिवाइस PDF/फॉन्ट QA एवं प्रोडक्शन रिलीज़ **अभी सत्यापित नहीं**।

## समस्या और समाधान

Phase 243 में `विस्तारित 46 पृष्ठ` HTML/A4 प्रिंट-प्रीव्यू सही डेटा से भरा जा सकता था, लेकिन सामान्य `गणना-आधारित PDF डाउनलोड` स्वतंत्र Canvas PDF इंजन का उपयोग करता था। इसीलिए PDF की पृष्ठ-संख्या/डिजाइन 46-पृष्ठीय पत्रिका से मेल खाने की गारंटी नहीं थी।

Phase 244 में **मुख्य A4 PDF कार्रवाई** निम्न प्रकार बदली:

- **Android:** खुला 18/46-पृष्ठीय DOM पूर्ण रूप से माउंट करें, ऑफलाइन फ़ॉन्ट/चित्र लोड होने दें, पृष्ठों का क्रम जाँचें, Android `WebView.createPrintDocumentAdapter` से उसी HTML को A4 बिना अतिरिक्त मार्जिन PDF में रेंडर करें। `PdfRenderer.getPageCount()` से **तैयार वास्तविक PDF** के पृष्ठ गिनें। अपेक्षित 18/46 से अंतर होने पर निर्यात असफल बताएं और असंगत फाइल न सहेजें/शेयर करें।
- **Android कैश और गोपनीयता:** सिस्टम केवल `kundli-a4-<UUID>.pdf` नाम से ऐप के निजी Cache में अस्थायी PDF बनाता है। Javascript ब्रिज सुरक्षित नाम, `printSource`, पृष्ठ, byte-count, PDF header एवं आकार सत्यापित करता है। PDF पढ़ने के बाद कैश फाइल हटाने का प्रयास करता है; Android Java असफलता पर कैश फाइल हटाता है। `WRITE_EXTERNAL_STORAGE` अनुमति आवश्यक नहीं।
- **डाउनलोड/शेयर:** Android पर मुख्य A4 PDF डाउनलोड और शेयर अब उसी सत्यापित PDF का उपयोग करते हैं। अगर Android Documents में लिखना असफल हो और केवल Cache fallback मिले, तो UI अस्थायी कैश की सीमा स्पष्ट बताता है।
- **ब्राउज़र:** ब्राउज़र में मुख्य बटन चुने हुए HTML दस्तावेज़ का print-dialog खोलता है; **Save as PDF** स्वयं चुनना होगा। बिना समर्थित renderer के चुपचाप बराबर 46-पृष्ठीय बाइनरी PDF डाउनलोड होने का दावा नहीं किया गया।
- **वैकल्पिक पुराना PDF:** पुराना Canvas आधारित PDF अभी भी `वैकल्पिक गणना PDF` बटन के रूप में उपलब्ध है। इसकी पृष्ठ-संख्या HTML से अलग हो सकती है।
- **A4 CSS:** Tailwind `space-y-4` / `space-y-6` से बने वास्तविक child margins प्रिंट में शून्य किए, एनीमेशन बंद किए और Android PrintManager के default PrintAttributes में भी शून्य margins रखे।

## फाइलें

| पथ | बदलाव |
|---|---|
| `android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/NativePdfPrintPlugin.java` | नई `exportWebViewPdf`, A4 print adapter, अस्थायी निजी फाइल, PDF header/size/page-count validation |
| `src/engine/capacitorBridge.ts` | `exportHtmlPreviewPdfWithAndroidSystem` और कैश पढ़ने/हटाने की सुरक्षित क्षमता |
| `src/engine/a4PdfExportValidation.mjs` | सत्यापन के स्वतंत्र, वास्तविक unit-test वाले validators |
| `src/components/AdminPDFStudio.tsx` | मुख्य A4 Save/Share, PDF/प्रिंट readiness, पृष्ठ क्रम, सूचनाएँ, मार्जिन सुधार, वैकल्पिक Canvas बटन |
| `src/tests/phase244WebViewA4PdfExport.test.mjs` | 5 नई test cases: 18/46, mismatch, path traversal, byte/header, Java/UI wiring |
| पुरानी Phase 241/242 UI tests | बदले हुए वैकल्पिक PDF लेबल के अनुरूप assertions अपडेट |
| `package.json`, `package-lock.json`, `android/app/build.gradle` | v1.46.5 / versionCode 52 |
| `README.md`, `KUNDLI_46_PAGES_MAPPING.md`, `VERIFY_PHASE244_WINDOWS.cmd` | दस्तावेज़ एवं Windows verification |

## परीक्षण (12 नवम्बर 2026)

| परीक्षण | परिणाम |
|---|---|
| Phase 237+238+240+241+242+243+244 Node लक्षित suite | **42/42 PASS**; इनमें Phase244 के 5 नए परीक्षण शामिल |
| गलत PDF पृष्ठ-संख्या, असुरक्षित फाइलनाम और खराब PDF header की pure unit checks | **PASS** |
| बदली हुई TS/TSX फाइलों की वैश्विक TypeScript `transpileModule` syntax checks | **PASS**; पूर्ण project `tsc --noEmit` नहीं |
| Java source की परीक्षण-के-लिए-बनाई गई Android/Capacitor stub API पर `javac` compilation | **PASS**; Android Gradle SDK compile नहीं |
| स्वतंत्र headless Chromium A4 fixture print-to-PDF | **सत्यापित नहीं:** परीक्षण timeout हुआ, PDF फाइल नहीं बनी; PASS नहीं गिना |
| `npm ci`, full source TypeScript typecheck / Vite production build | **नहीं चल सके:** उपलब्ध Node.js 22.16.0, जबकि locked dependency set Node.js 24.12+ मांगता है; आवश्यक npm packages offline नहीं हैं |
| Android SDK/Gradle से APK assemble, साइन और डिवाइस पर WebView PDF export | **नहीं हुआ:** SDK/निर्भरताएँ/डिवाइस उपलब्ध नहीं |
| वास्तविक 18/46 PDF का चित्र, देवनागरी shaping, overflow, 46 भौतिक पृष्ठ | **शेष**, क्योंकि runnable APK उपलब्ध नहीं |

**महत्वपूर्ण:** Java source compile और 42 लक्षित tests **end-to-end 46-पृष्ठीय PDF की पुष्टि नहीं** हैं। वास्तविक Android पर सफल PDF मिलने के बाद उसके 46 पृष्ठ, हिन्दी लिपि, chart readability और काट-छाँट मैन्युअली जाँचनी होगी। यदि पृष्ठ 47+ निकलते हैं, नया निर्यात उन्हें सही बताने की बजाय त्रुटि देगा; लेआउट सुधार अलग आवश्यक हो सकता है।

## Windows / Android पर अंतिम जाँच

1. Node.js **24.12+**, npm internet access, JDK 17+, Android Studio/SDK API36 और पर्याप्त storage उपलब्ध रखें।
2. `app_work/VERIFY_PHASE244_WINDOWS.cmd` चलाएँ। यह लक्षित 42 tests → `npm ci` → project lint → full tests → web build → Capacitor sync → APK check/assemble करने के लिए है। **इस वातावरण में इसे पूरा चलाकर पास प्रमाणित नहीं किया गया है।**
3. Android APK खोलें, किसी वास्तविक **पुष्टि किए गए जन्म डेटा** की कुंडली PDF Studio में खोलें। पहले `मूल 18 पृष्ठ` चुनें; नए मुख्य `18 पृष्ठ A4 PDF डाउनलोड` से PDF बनाएं। वह Documents/Files में उपलब्ध हो और वास्तविक 18 पृष्ठ हों।
4. 46-पृष्ठीय विकल्प तभी चुनें जब नौ महादशा/अन्तर/प्रत्यन्तर का पूरा डेटा मौजूद हो। `46 पृष्ठ A4 PDF डाउनलोड` से PDF बनाकर वास्तविक 46 A4 पृष्ठ, 19–45 सारणियाँ और 46वाँ गणना-सारांश जाँचें। यदि विकल्प disabled है तो गलत 46-पृष्ठ PDF जबरन न बनाएं।
5. Android `शेयर` से PDF किसी दूसरी PDF reader में खोलें और वास्तविक पृष्ठ-संख्या, सभी देववाणी/देवनागरी वर्ण, पृष्ठों के बीच सीमा, नाम/जन्म डेटा तथा watermark/logo जाँचें।
6. ब्राउज़र में मुख्य `Save as PDF` → print dialog → **Save as PDF** का प्रयोग करें और डाउनलोड के बाद PDF viewer से पृष्ठ गिनें। `वैकल्पिक गणना PDF` को इससे अलग मानें।
7. रिलीज़ से पहले वास्तविक Android device पर memory performance, जन्म विवरण गोपनीयता, offline behaviour, Documents fallback एवं print dialog cancel paths जाँचें। Debug APK और production signed APK अलग हैं।

**स्थिति निष्कर्ष:** 46-पृष्ठीय **HTML से Android A4 PDF बनाने और वास्तविक पृष्ठ-संख्या सत्यापित करने का स्रोत** अब मौजूद है। अंतिम उपयोगकर्ता-स्तर का APK/दस्तावेज़ प्रमाणन अभी बाकी है। पुराने स्वचालित फलादेश या मनगढ़ंत पृष्ठ वापस नहीं जोड़े गए।
