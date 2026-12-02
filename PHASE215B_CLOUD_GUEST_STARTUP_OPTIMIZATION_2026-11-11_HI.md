# Phase 215B — सुरक्षित Cloud Guest Startup Optimization

**प्रोजेक्ट:** ज्योतिषाचार्य गणेश बहुगुणा  
**तिथि:** 11 नवम्बर 2026  
**Android संस्करण:** 1.28.0 (`versionCode 29`)

## वास्तविक परिवर्तन

1. `src/engine/backgroundCloudPolicy.ts` में Cloud के background startup की छोटी, साझा preference जोड़ी गई है। इसमें केवल `enabled` या `disabled` रहता है; ईमेल, UID, जन्म-विवरण अथवा Firebase token नहीं।
2. `src/App.tsx`: यदि Firebase ने पहले पुष्टि कर दी है कि उपयोगकर्ता Cloud से साइन-आउट है, तो अगले ऑनलाइन ऐप-लॉन्च पर भारी वैकल्पिक Firebase SDK अपने आप लोड नहीं होगा। **पहली बार / पुराने संस्करण के अज्ञात Cloud उपयोगकर्ता** पहले की तरह Cloud connection शुरू कर सकते हैं, जिससे लॉगिन वाले पुराने उपयोगकर्ताओं का background sync बाधित नहीं होता। ऑफलाइन startup पहले की तरह Cloud को टालता है।
3. `src/engine/cloudSyncEngine.ts`: Firebase Auth स्थिति बदलते ही केवल साधारण preference अपडेट होती है। Google Cloud में स्पष्ट लॉगिन/लॉगआउट से भी यही स्थिति सुरक्षित रखी जाती है। Cloud login और Backup/Restore के बटन मांग पर मौजूदा SDK लोड कर सकते हैं। Storage अनुमति न मिले तब भी Cloud login बंद नहीं होता।
4. `android/app/build.gradle`: पुराने APK पर अपडेट के लिए `versionCode 29` तथा `versionName 1.28.0`। मौजूदा application ID अपरिवर्तित।
5. `src/tests/phase215bCloudGuestStartupPerformance.test.ts`: पुराने Cloud-user migration, guest startup, preference privacy एवं browser storage denial के तीन नए regression tests। पुराने Phase215 टेस्ट में versionCode की सख्त 28 शर्त बढ़ाकर न्यूनतम 28 की गई।

## अपेक्षित प्रदर्शन लाभ

- पहले से Cloud से साइन-आउट उपयोगकर्ताओं को अगले ऑनलाइन startup पर लगभग **561 kB (minified; gzip लगभग 169 kB)** Firebase chunk का अनावश्यक auto-load नहीं करना पड़ेगा। यह network या decode समय बचा सकता है; वास्तविक उपकरण पर मापा हुआ startup benchmark उपलब्ध नहीं है।
- बिना पूर्व preference वाले उपयोगकर्ताओं पर पहली बार यह SDK पुराने व्यवहार के अनुसार लोड होकर signed-in/signed-out स्थिति पहचान सकता है। इसलिए **पहली अपग्रेड launch पर लाभ सुनिश्चित नहीं**, बाद की guest launches पर मिलेगा।
- PDF या offline शास्त्रीय डेटा हटाकर APK को छोटा नहीं किया गया; आवश्यक offline web assets लगभग **79.37 MiB** ही हैं।

## जाँच — सफल

- `node --import tsx --test ...phase215b... ...phase215...`: **6/6 पास**।
- `npm test`: **1,847/1,847 पास**, 40 test suites।
- `npm run lint` / TypeScript: पास।
- `npm run build`: पास; सूत्रों की Phase143/156/159 अखंडता-जाँच भी पास।
- `npm run android:sync`: पास, कोई पुराने JS/CSS assets बाकी नहीं।
- `node scripts/verify-android-release.mjs`: पास; Android `versionCode 29`, स्थानीय offline assets, 407 precache files, कोई remote WebView URL नहीं।
- `npm run verify:release-phase183`: पास; 408 byte-matched web assets और PDF/Unicode संसाधन सुरक्षित।
- `npm audit --omit=dev --audit-level=moderate`: **0 production vulnerabilities**।
- पिछले ZIP के SHA-256 से तुलना: खगोल/दशा/वर्ग गणना, कुंडली storage, PDF engine/UI और official logo **बिल्कुल अपरिवर्तित**।

## शेष कार्य और सीमाएँ

- `npm run android:apk:check` इस मशीन पर **Android SDK API 36 उपलब्ध नहीं** होने से पूरा नहीं हुआ। Android Studio के SDK Manager में API 36 व Build-Tools स्थापित करके Windows/Android उपकरण पर APK, touch, Cloud UI और offline flight-mode की मैनुअल जाँच आवश्यक है।
- विकास-टूलिंग की चार **moderate** सुरक्षा चेतावनियाँ (`@capacitor/assets`/अप्रत्यक्ष निर्भरताएँ) अभी शेष हैं; असंगत major downgrade कर icon/splash build नहीं तोड़ा गया। Production audit साफ है।
- बड़े Kundli Manager chunk (~3.1 MB minified) को फिलहाल नहीं बाँटा गया: इतना बदलाव feature-breaking हो सकता है; अलग visual/performance regression के बाद ही करें।
- उपयोगकर्ता के निर्देश अनुसार **सम्पूर्ण कुंडली PDF एवं प्रिंट के स्वरूप का काम अंतिम चरण के लिए स्थगित** है। मौजूदा PDF बिल्कुल वैसे ही रखा है।

## अपडेट सावधानी

पुराने वर्जन का source ZIP सुरक्षित रखें। नया source ZIP Windows पर unzip करने के बाद dependencies स्थापित करके build तथा Android sync करें; मौजूदा Android application ID और signing key का ही उपयोग करें। पुराने स्थानीय user data को साफ या reset करने की जरूरत नहीं है।
