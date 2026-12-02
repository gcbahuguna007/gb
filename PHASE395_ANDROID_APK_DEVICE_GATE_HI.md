# Phase395 — Android APK / WebView / उपकरण सत्यापन (सीमित, fail-closed)

**आधार स्रोत:** Phase394 Full Source; `package.json = 1.46.71`; `android/app/build.gradle: versionName "1.46.71"; versionCode 118`।  
**सिद्धांत:** नया Debug APK वास्तविक SDK/Gradle से बने और उसके अंदर की सामग्री, डिजिटल हस्ताक्षर तथा पैकेज पहचान जाँची जाए; केवल फाइल का नाम देखकर `PASS` न दिया जाए। **इस वातावरण में APK बनाया नहीं गया है**।

## A. वास्तविक बदलाव

1. `scripts/phase395-android-apk-gate.mjs`—नई read-only तथा build-verify जाँच, चार मोड:
   - `--probe`: Android स्रोत, Node 24.12.0+, JDK 21, Android API 36, Build-Tools 36, web/dist और Capacitor copied assets की जाँच। `app-debug.apk` उपलब्ध हो तो APK की अलग जाँच। प्रत्येक असफल/अनुपलब्ध स्थिति `BLOCKED` या `FAIL`।
   - `--run`: पहले Phase394 का वास्तविक `npm ci` + fonts + TypeScript + production Web Build gate; उसके बाद Capacitor `android:sync`, Gradle `:app:assembleDebug`, `aapt` से APK सामग्री/metadata और `apksigner` से v2/v3 signing सत्यापन। जाँच सफल होने पर **केवल Debug APK** `APK_READY/` में कॉपी। बीच में विफल होने पर आगे की कार्रवाई `NOT_RUN`।
   - `--verify-apk`: पहले से बने `android/app/build/outputs/apk/debug/app-debug.apk` का सत्यापन। APK, SDK या generated assets अनुपलब्ध हों तो पास नहीं।
   - `--device-check`: ADB से जुड़े एक अधिकृत डिवाइस, Android API तथा इस package की स्थापना की **केवल read-only** जाँच। APK इंस्टॉल, ऐप चालू, डेटा साफ़, स्क्रीन रिकॉर्ड या PDF सामग्री एकत्र नहीं करता। इससे वास्तविक UI/Font/PDF परीक्षण पास नहीं होते।
2. `scripts/android-apk-builder.mjs`—पहले `--assemble-only` में पुरानी Android WebView assets उपयोग होने का जोखिम था। अब `dist/index.html` और `dist/sw.js` के bytes का Capacitor के Android asset copies से SHA256 मिलान अनिवार्य है। असंगति/अनुपस्थिति में build fail-closed।
3. `RUN_PHASE395_ANDROID_APK_WINDOWS.cmd`—Windows के लिए एक चरण में बिल्ड+सत्यापन; असफल होने पर report देखने का निर्देश।
4. `package.json`—चार `verify:phase395:*` कमांड जोड़ीं, किसी dependency/version को नहीं बदला।
5. `src/tests/phase395AndroidApkGate.test.mjs`—10 नए लक्षित परीक्षण: versionCode/versionName/ID, min/target SDK, files, डुप्लीकेट/unsafe APK paths, v2/v3 signing, stale web assets, Windows SDK tools, ADB parsing, चरण विफल होने पर रोक।

## B. इस वातावरण में किया गया सत्यापन

| वस्तु | परिणाम |
|---|---|
| Android मूल स्रोत संरचना | PASS; `inspectAndroidSource` में कोई दोष नहीं |
| Android संस्करण/पैकेज संगति | PASS: `1.46.71`, `118`, `in.jyotishacharyaganeshbahuguna.app` |
| JDK 21 | उपलब्ध |
| Node.js | `22.16.0` — **BLOCKED**: चाहिए `>=24.12.0` |
| Android SDK Platform API 36 | **BLOCKED**, उपलब्ध नहीं |
| Android Build-Tools API 36, `aapt`/`apksigner` | **BLOCKED**, उपलब्ध नहीं |
| आवश्यक 9 फ़ॉन्ट और Web Build | फ़ॉन्ट/निर्भरताएँ पूर्ण नहीं; `dist/index.html` मौजूद नहीं |
| Android synced `assets/public/index.html`, `assets/public/sw.js` | **BLOCKED**, Web Build नहीं हुआ |
| Debug APK | **NOT_BUILT**; APK फ़ाइल अनुपस्थित |
| APK `aapt` सामग्री/metadata तथा v2/v3 signature verification | **NOT_RUN**; SDK/APK अनुपस्थित |
| Android वास्तविक डिवाइस पर install/WebView/Compass/PDF/फ़ॉन्ट | **NOT_RUN**; कोई डिवाइस उपलब्ध नहीं |
| नए Phase395 परीक्षण | **10/10 PASS** |
| सभी उपलब्ध `.test.mjs` रिग्रेशन परीक्षण | **1,814/1,814 PASS**, 0 विफल (Node `--experimental-strip-types`) |
| ZIP पैकेज अखंडता | Full और Updates ZIP के लिए CRC अलग से सत्यापित |

**ध्यान दें:** Node 22 पर `node --test` बिना `--experimental-strip-types` के कई `.ts` इम्पोर्ट `ERR_UNKNOWN_FILE_EXTENSION` देते हैं। प्रोजेक्ट के पूर्व चरणों की तरह सही फ़्लैग सहित परीक्षण चलाए गए; बिना फ़्लैग मिली त्रुटियाँ ऐप की नई गणितीय त्रुटियाँ नहीं थीं।

## C. वास्तविक Windows बिल्ड का क्रम

पूर्वापेक्षाएँ: **Node.js 24.12.0+**, **JDK 21**, **Android Studio + SDK API 36, Build-Tools 36.x और Platform-Tools**, पहली बार npm/फ़ॉन्ट लाने के लिए इंटरनेट या पहले से वैध कैश; 9/9 स्वीकृत फ़ॉन्ट तथा लाइसेंस। Phase395 Full Source ZIP को अलग फ़ोल्डर में निकालें।

```cmd
RUN_PHASE395_ANDROID_APK_WINDOWS.cmd
```

या क्रम से:

```cmd
npm run verify:phase395:probe
npm run verify:phase395:run
npm run verify:phase395:apk
npm run verify:phase395:device
```

पहला `--probe` साफ़ extracted source पर `BLOCKED` देगा—यह अपेक्षित है क्योंकि `dist`/APK अभी नहीं बने हैं; वास्तविक बिल्ड शुरू करने के लिए `--run` प्रयोग करें। रिपोर्ट `validation/PHASE395_ANDROID_APK_EVIDENCE.json` में देखी जाएगी। **Debug APK केवल परीक्षण के लिए है; रिलीज़/Play Store APK नहीं।** पुरानी रिलीज़ पर अपडेट करने के लिए पिछली APK जैसी signing identity और उससे नया `versionCode` अलग से चाहिए। Keystore, निजी प्रमाणपत्र या उपयोगकर्ता डेटा किसी स्रोत ZIP में नहीं रखे गए हैं।

## D. Android डिवाइस पर मैनुअल स्वीकार्यता-जाँच (अभी लंबित)

- Debug APK का परीक्षण अलग परीक्षण डिवाइस/प्रोफ़ाइल पर करें; यदि पुराने release APK पर debug-signature mismatch आए तो उपयोगकर्ता का डेटा मिटाकर जबरन स्थापित न करें।
- मोबाइल पर भाषा/देवनागरी/फ़ॉन्ट, लग्न कुंडली में अधिक ग्रह/उपग्रह, राशि-अंश, विभिन्न स्क्रीन आकार, portrait layout जाँचें।
- पंचांग और Swiss गणना परिणाम को स्थिर reference fixtures से मिलाएँ; केवल UI दिखने से गणना सटीक नहीं सिद्ध होती।
- 18/46-पृष्ठ कुंडली PDF, प्रिंट, Share, WebView navigation, ऑफ़लाइन refresh, IndexedDB persistence और GPS अनुमति व्यवहार का पृथक QA करें।
- Debug→Release के लिए अपनी सुरक्षित signing key से AAB/APK बनाएँ; versionCode बढ़ाएँ, पुरानी signing ID बदलने से अपग्रेड असफल हो सकता है।

## E. निर्णय और अगला चरण

**Phase395 सॉफ़्टवेयर स्रोत-परीक्षण PASS; वास्तविक Android APK/डिवाइस प्रमाणन BLOCKED।** इन्हें एक परिणाम नहीं माना जाना चाहिए। उपयोगकर्ता के कंप्यूटर पर आवश्यक SDK/Node/फ़ॉन्ट आने के बाद ही `PHASE395_ANDROID_APK_EVIDENCE.json` में पूरी बिल्ड को PASS कहना उचित होगा।

**Phase396 की अगली प्राथमिकता:** अरुण–वरुण–यम के लिए Phase391 के 12 Swiss Ephemeris reference samples का उत्पादन-खगोलीय इंजन से वास्तविक संख्यात्मक तुलना। खगोलीय इंजन/ephemeris अनुपलब्ध रहे तो सीमा स्पष्ट दर्ज की जाएगी।
