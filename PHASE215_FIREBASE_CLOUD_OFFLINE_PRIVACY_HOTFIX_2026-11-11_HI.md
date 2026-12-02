# ज्योतिषाचार्य गणेश बहुगुणा — Firebase/Cloud/Privacy सुरक्षा सुधार

**दिनांक:** 11 नवम्बर 2026  
**Android:** `versionCode 28`, `versionName 1.27.0`  
**स्रोत:** Phase 209–215 (versionCode 27), पूरी मौजूदा एप्लीकेशन को सुरक्षित रखते हुए।

## लागू बदलाव

1. **Firebase निर्भरता सुरक्षा:** Firebase 13.2.0 को यथावत रखा। इसके `@firebase/firestore` के जरिए आने वाले पुराने `@grpc/grpc-js` 1.9.16 को `package.json` के नियंत्रित override द्वारा **1.14.6** पर सुरक्षित लॉक किया। `package-lock.json` दोबारा तैयार कर एक ही संस्करण सुनिश्चित किया। यह JavaScript gRPC लाइब्रेरी की रिपोर्ट की गई सुरक्षा कमजोरियों का dependency-level सुधार है; क्लाउड के वास्तविक सर्वर-आधारित प्रवेश और Firestore production rules के परीक्षण का विकल्प नहीं।
2. **अनावश्यक कनेक्शन हटाया:** `src/firebase.ts` से हर मॉड्यूल import पर चलने वाला `getDocFromServer(test/connection)` network probe हटाया। ऐप की मुख्य ऑफलाइन सुविधाओं से इसका कोई संबंध नहीं था।
3. **ऑफलाइन स्टार्ट सुरक्षा:** `src/App.tsx` में वैकल्पिक background Cloud import तभी शुरू होता है जब browser/WebView `navigator.onLine` से online हो। ऑफलाइन शुरू होने पर नेटवर्क वाले Cloud मॉड्यूल को नहीं माँगा जाएगा; `online` event पर फिर जुड़ने का प्रयास होगा। पहले से online-साइन-इन उपयोगकर्ताओं के auto-sync की व्यवस्था बरकरार है। उपयोगकर्ता द्वारा जानबूझकर खोले गए Cloud UI को बंद या हटाया नहीं गया। `navigator.onLine` हर Android डिवाइस पर वास्तविक इंटरनेट की गारंटी नहीं है; SDK की अपनी offline handling और device QA भी जरूरी है।
4. **निजी डेटा की लॉग-सुरक्षा:** `handleFirestoreError` अब Firebase से आने वाले raw `error.message`, email, UID, auth profile, दस्तावेज़ ID तथा पूरा Firestore path को console/propagated error में नहीं लिखता। केवल निर्धारित error code और संचालन का प्रकार सुरक्षित तरीके से दिखाता है।
5. **Android अपडेट:** पिछले संस्करणCode 27 की जगह 28 किया, जिससे नए APK से पुराने संस्करण के ऊपर अपडेट किया जा सके।

## संशोधित फ़ाइलें

- `package.json` तथा `package-lock.json` — नियंत्रित ट्रांज़िटिव सुरक्षा संस्करण।
- `src/firebase.ts` — अनावश्यक network probe हटाया; निजी डेटा के बिना Cloud error।
- `src/engine/backgroundCloudPolicy.ts` — नया छोटा ऑफलाइन startup निर्णय।
- `src/App.tsx` — ऑनलाइन पर एक बार Cloud initialize करना; offline पर टालना।
- `src/tests/phase215SecurityCloudOfflineHotfix.test.ts` — तीन नए regression tests।
- `src/tests/phase209To215ReleaseSafety.test.ts` — भविष्य के Android versionCode को स्वीकार करने वाला guard।
- `android/app/build.gradle` — `28 / 1.27.0`।
- यह रिपोर्ट।

## क्या नहीं बदला

- कोई भी ज्योतिषीय सूत्र, ग्रह-देशान्तर, लग्न, दशा, पंचांग या वर्गकुंडली की गणना।
- कुंडली लोकल स्टोरेज, user profile, पुरानी कुंडलियों का recovery और native backup format।
- Firestore collection/path schema, क्लाउड साइन-इन एवं सेव/सिंक फीचर।
- PDF निर्माण, कुंडली प्रिंट, रिपोर्ट layout या watermark के सोर्स।
- ऐप का मूल लोगो, अन्य ग्राफ़िक्स और Android applicationId।

## परीक्षण

- स्थापित सुरक्षा निर्भरता: `firebase@13.2.0 → @grpc/grpc-js@1.14.6`।
- `npm audit --omit=dev --audit-level=high`: **0 high, 0 moderate, 0 critical**।
- पूरे development+production dependency audit में अलग विकास-टूल निर्भरताओं के **4 moderate**, लेकिन **0 high/critical** संकेत मिले; इन्हें इस सीमित Firebase फिक्स में नहीं बदला गया।
- `npm run lint`: सफल।
- नए Cloud/Privacy regression परीक्षण: सफल।
- पूरा regression: **1,844 / 1,844 परीक्षण पास**।
- `npm run build`: सफल; सभी शास्त्र-स्रोत सत्यापन सफल। बड़े JS bundle का पूर्ववत performance warning है।
- `npm run android:sync`: सफल।
- `node scripts/verify-android-release.mjs`: सफल; 407 लोकल ऑफलाइन संसाधन और web/Android bundle का मिलान सही।
- `npm run verify:release-phase183`: सफल; 3,503 मूल उपसूत्रों की SHA जाँच सही।
- `npm run android:apk:check`: **रुका**; इस सिस्टम पर Android SDK API 36 अनुपलब्ध।
- वास्तविक APK compile, Bluetooth/location/native WebView और Google लॉगिन का प्रत्यक्ष डिवाइस परीक्षण: Android SDK/API 36 उपलब्ध होने पर शेष।

**सावधानी:** `@grpc/grpc-js` को उसकी पुरानी range से override किया गया है, इसलिए प्रत्येक Firebase/Cloud regression तथा Production Firestore नियमों की वास्तविक परिस्थितियों में पुनः जाँच आवश्यक है। वेब/Node सूट इस बदलाव को सुरक्षित मानने का प्रारंभिक प्रमाण देता है, पूर्ण production प्रमाणन नहीं।
