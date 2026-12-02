# ज्योतिषाचार्य गणेश बहुगुणा — अगला पूर्ण-स्रोत सुधार चरण

**तारीख:** 7 नवम्बर 2026  
**इनपुट:** `jyotish-repaired-2026-11-07.zip`  
**निष्कर्ष:** Android स्रोत व ब्रांडिंग तैयार, पुराने 12 failing tests के कारण हल/सुधारे गए,
संकल्प के live refresh में त्रुटि ठीक की गई, और सभी 330 स्वचालित परीक्षण पास।
यह स्वतंत्र ज्योतिषीय सटीकता या Android APK का प्रमाणन **नहीं** है।

## 1. मूल स्थिति और परिणाम

| जाँच | इनपुट ZIP | संशोधित ZIP |
| --- | ---: | ---: |
| Node regression tests | 328 में 316 पास, 12 fail | **330 में 330 पास, 0 fail** |
| TypeScript (`npm run lint`) | पास | **पास** |
| Production build (`npm run build`) | पास | **पास** |
| वास्तविक Capacitor Android project | अनुपस्थित | **शामिल** |
| Web assets के साथ Android sync | अनुपस्थित | **7 native plugins के साथ सफल** |
| Android APK build | परीक्षण नहीं | **अवरुद्ध — Gradle वितरण डाउनलोड हेतु network अनुपलब्ध** |
| स्वतंत्र Swiss/JPL reference comparison | पूर्ण नहीं | **अब भी पूर्ण नहीं** |
| वास्तविक browser/device UI test | नहीं | **नहीं** |

बेसलाइन के 12 failures में छह native project/resource के कारण थे; अन्य चार
source-text जाँचों की मूल assertions पुरानी UI संरचना से नहीं मिलती थीं,
और Android suite के parent failures अलग गिने जाते थे। ऐसी assertions को
वर्तमान उद्देश्य (सही वर्ग-कुंडली डेटा, वैध वापस नियंत्रण, असली टैब क्रम,
responsive spacing) के अनुसार लक्षित किया गया। संख्यात्मक reference values
या tolerance को मनमाने ढंग से नहीं बदला गया।

## 2. लागू परिवर्तन

1. `@capacitor/android` और Capacitor CLI को lockfile सहित जोड़कर `android/`
   वास्तविक native project तैयार किया। `npx cap sync android` सफल; App,
   Filesystem, Keyboard, Preferences, Share, Splash Screen और Status Bar
   plugins पंजीकृत।
2. `resources/logo.png` से official artwork को बदले बिना branded Android
   launcher, adaptive icons और portrait/landscape splash resources तैयार;
   हिंदी app label जोड़ा। सफ़ेद-क्रिम adaptive icon background `#FAF6EC`।
3. Android Manifest में portrait orientation, keyboard resize, optional
   compass feature, cleartext traffic निषेध, पुराने SDK तक सीमित storage
   permission, निजी backup नीति; FileProvider में PDF sharing के scoped paths;
   status/navigation bar रंग जोड़े। Keystore और Google services native
   configuration को accidental source commits से सुरक्षित रखने के लिए ignore।
4. `SankalpViewer` का `visibilitychange` listener गलती से Window पर था;
   इसे Document पर जोड़ा/हटाया गया। फोन से वापस लौटते ही live Panchang/Sankalp
   date-time फिर प्राप्त करने का सही event path मिला। नया regression assertion।
5. आधिकारिक लोगो के component का `storage` event listener cleanup ठीक हुआ;
   navigation के बाद अनावश्यक listeners नहीं बचते। नया regression assertion।
6. कुंडली में `विवरण` tab को स्पष्ट `पंचांग विवरण` कहा; पहले के source-only
   tests को वास्तविक JSX संरचना के अनुरूप किया, जैसा ऊपर वर्णित है।
7. Audit modal की “100% शुद्ध”/“शत-प्रतिशत सुरक्षित” जैसी अप्रमाणित भाषा को
   सीमित परीक्षण-दावे से बदला; Android APK और स्वतंत्र गणना जाँच की स्थिति स्पष्ट।
8. HTML metadata में अप्रमाणित “100% offline” भाषा हटाकर “ऑफ़लाइन-सक्षम” की;
   startup fallback में इंटरनेट पर अनावश्यक निर्भरता का सुझाव हटाया।
9. आंतरिक package नाम ब्रांड से मेल खाता है; README में वेब, Android,
   परीक्षण, मौजूदा डेटा और सत्यापन संबंधी निर्देश; Vite config में Node 24
   `import.meta.dirname` से deprecated native loader warning हटाई गई।

## 3. क्या नहीं किया गया

- संपूर्ण ग्रह/अयनांश/True Node, KP, Placidus, Sunrise/Panchang, वर्ग-सीमा,
  दशा व फलादेश की स्वतंत्र बहु-स्थान/बहु-तिथि reference matrix नहीं बनी।
  गणनात्मक पद्धतियों में मनमाना बदलाव नहीं किया गया। पिछली रिपोर्ट
  `REPAIR_REPORT_2026-11-07_HI.md` में दी सीमाएँ अब भी लागू हैं।
- Android SDK/emulator/device उपलब्ध नहीं थे। `./gradlew :app:assembleDebug --offline`
  पर wrapper ने `gradle-8.14.3-all.zip` डाउनलोड करने की कोशिश की, जो
  network restriction से विफल हुआ; APK build का **PASS दावा नहीं**।
- Production bundle का मुख्य JavaScript लगभग 1.24 MB है; Vite की
  500 KB से बड़ी chunk warning तथा timezoneEngine की ineffective dynamic
  import warning बची हुई हैं। ये तत्काल test failure नहीं, optimization work हैं।
- वास्तविक Android 12–16 पर launch/splash, Hindi fonts, back button,
  clipboard/PDF URI, offline cache और update lifecycle की device QA जरूरी है।
- Firestore/Firebase और optional AI को नेटवर्क/अलग environment configuration
  चाहिए हो सकती है; core offline astrology और optional online features अलग हैं।

## 4. दोहराने योग्य परीक्षण

```bash
npm ci
npm run lint
npm test
npm run build
npx cap sync android
```

Android Studio/JDK 17/Android SDK में debug build/install के बाद
उज्जैन/दिल्ली/लंदन/न्यूयॉर्क एवं DST fold/gap जैसे स्थानों और अलग
house-system/node settings पर व्यवहार तथा परिणाम अलग reference से जाँचें।

**उपयोगकर्ता डेटा:** पैकेज में पुरानी कुंडलियों की localStorage/IndexedDB फ़ाइलें
नहीं हैं। किसी मौजूदा इंस्टॉलेशन को बदलने से पहले in-app backup/export ज़रूर
बनाएँ। स्रोत कोड के इस चरण में existing storage schema की migration नहीं बदली।
