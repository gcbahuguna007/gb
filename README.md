> **Phase 245 — v1.46.6 (3,503 सूत्र फलित-समीक्षा तैयारी):** `PHASE245_PHALIT_ACTIVATION_QA_HI.md` देखें। 3,503 मूल-हैश-सत्यापित उपसूत्रों की offline समीक्षा सूची, 45 गणना-मसौदों के चार प्रकार के परीक्षण निर्देश, CSV/JSON निर्यात और ऐप में 45 सूत्रों की प्राथमिक समीक्षा के लिए लिंक। **किसी सूत्र को स्वतः सक्रिय नहीं किया गया; विद्वत् एवं कुंडली-परीक्षण शेष।**

> **Phase 244 — v1.46.5 (Android A4 PDF वास्तविक पृष्ठ-संख्या सत्यापन एवं डाउनलोड/शेयर):** `PHASE244_WEBVIEW_PDF_EXPORT_QA_HI.md` देखें। पूर्ण APK एवं डिवाइस परीक्षण शेष हैं।

> **Phase 243 — v1.46.4 (नया वैकल्पिक 46-पृष्ठीय गणनात्मक विस्तार):** `PHASE243_46_PAGE_CALCULATION_APPENDIX_QA_HI.md` पढ़ें।
> मौजूदा 18 पृष्ठ सुरक्षित; जन्म के बाद शेष पहली और अगली आठ महादशाओं से 27 पृष्ठ का **वास्तविक दशा/प्रत्यन्तर परिशिष्ट** एवं पृष्ठ 46 गणना-सारांश। अपूर्ण स्रोत पर विस्तार बन्द; पुराना फलादेश नहीं। **37/37 लक्षित स्रोत परीक्षण पास; APK व वास्तविक A4 46-पृष्ठ QA शेष।**
> Windows पर `VERIFY_PHASE243_WINDOWS.cmd` चलाएँ; ब्राउज़र या Android **प्रिंट → Save as PDF** में 46-पृष्ठ जाँचें। अलग Canvas PDF डाउनलोड का लेआउट 46-पृष्ठों के बराबर नहीं माना गया है।

> **Phase 242 — v1.46.3 (Android मूल प्रिंट और वास्तविक कुंडली स्नैपशॉट):** `PHASE242_NATIVE_PRINT_AND_SNAPSHOT_QA_HI.md` देखें।
> Android में 18-पृष्ठीय HTML प्रिंट का मूल संवाद, PDF प्रिंट/सेव बैकअप, चयनित कवर लोगो, वर्तमान कुंडली के ग्रह/दशा डेटा का PDF तक हस्तांतरण। **34/34 लक्षित स्रोत-जाँच पास; APK/build, वास्तविक प्रिंट और ऐतिहासिक 46 पृष्ठ अभी अप्रमाणित।**
> Build करने से पहले `VERIFY_PHASE242_WINDOWS.cmd` चलाएँ; पुरानी Android bundled web assets को पहले `npm run build` और `npm run android:sync` से बदलना जरूरी है।

> **नया Phase 241 (v1.46.2) — PDF Print/Data Safety:** `PHASE241_PDF_PRINT_DATA_SAFETY_HI.md` देखें।
> Browser Ctrl+P से 18 पृष्ठ, श्रीपति भाव-स्थान, सही लग्न नक्षत्र-पाद, अक्षांश/देशांतर दिशाएँ,
> परिवार/ब्रांडिंग प्रिंट, और सहेजी PDF गणना-संगति के सुधार। **46-पृष्ठ सक्रिय नहीं हैं;
> वास्तविक Android APK और सभी प्रिंट पृष्ठों की दृश्य QA शेष है।**

# ज्योतिषाचार्य गणेश बहुगुणा — वैदिक ज्योतिष ऐप

**कुंडली मिलान का विशेष सुधार:**
`KUNDLI_MATCHING_PROFESSIONAL_AUDIT_2026-11-07_HI.md` देखें।
उदाहरण जन्म-डेटा के स्थान पर रिक्त वैध इनपुट, हर साथी की अलग
Lahiri/Raman/KP और WholeSign/Equal/Placidus व Mean/True Rahu सेटिंग्स,
सेव्ड मूल रिकॉर्ड का संरक्षण तथा विस्तार से मांगलिक/दोष/परिहार परिणाम
दिए गए हैं। 108×108 नक्षत्र-चरण जोड़ियों के गणितीय invariants,
मूल संस्कृत के 27 नक्षत्र-योनि/गण/नाड़ी समूह और सभी **420 परीक्षण सफल**।
शास्त्रीय कोशिकाओं की पूरी संस्करणवार पुष्टि व कुंडली मिलान PDF अभी शेष;
**APK/production build उपयोगकर्ता की अनुमति के बिना नहीं हुआ।**

**चरण 8 — व्यापक स्वतंत्र गणना एवं नियंत्रित BTR/नाड़ी सत्यापन:**
`PHASE8_EXPANDED_INDEPENDENT_VERIFICATION_2026-11-07_HI.md` पढ़ें। नई
14 जन्म-समय/स्थान स्थितियों पर Swiss 126 ग्रह, 126 Placidus 3-D house तथा
56 अयनांश, 34 प्रकाशित ग्रहण contacts और दिल्ली/मुंबई/सिडनी के 38 पंचांग
समय-संपर्क नियत परीक्षण सीमाओं में मिले। **BTR के चार नए ब्लाइंड परीक्षणों
में 0/4 जन्म-समय ±2 मिनट के भीतर मिले; 3 बार “exact/high” गलत बताया गया।**
यह रिलीज़-चेतावनी `validation/phase8ReleaseReadiness.json` में दर्ज है।
TypeScript और **409 tests PASS**; आपकी अनुमति के बिना APK/Android build नहीं चलाया।

**नया चरण 7 — विशेष चक्र और संस्कार-मुहूर्त पाठ-सत्यापन:**
`PHASE7_SPECIAL_CHAKRA_SAMSKARA_VERIFICATION_2026-11-07_HI.md` देखें।
कोट 28-क्रम और कालचक्र 108 चरणों की सीमित स्रोत-आधारित संरचना जुड़ी;
विवाह/मुण्डन के श्लोक-अनुसार नक्षत्र/तिथि फिल्टर सुधरे। कालानल,
शूल, त्रिपताकी के पूर्ण मूल सूत्र तथा समस्त संस्कारों के संस्करणवार
पाठांतर अभी अप्रमाणित हैं। **403 tests PASS; APK/build नहीं चला**।

**नया गलत/पुराना डेटा सुधार:** `STALE_DATA_REPAIR_REPORT_2026-11-07_HI.md` पढ़ें। इसमें विशेष चक्र के जन्म-संदर्भ, PDF गोचर/जैमिनी जन्मतिथि, महा-संश्लेषण की उदाहरण स्थिति तथा नामांक/गोत्र के सुधार, नए regression tests और Build-अनुमति की सीमा दर्ज है।

**नवीनतम स्वतंत्र ग्रहलाघव सूत्र एवं सूर्यसिद्धान्त संपर्क-पुनरावृत्ति:**
`PHASE6_GRAHALAGHAVA_SIDDHANTA_ITERATION_2026-11-07_HI.md` पढ़ें।
यह 1946 संस्करण के आंशिक स्रोत-सत्यापित ग्रहलाघव सूत्र, सूर्यसिद्धान्त के
प्रवेश/मोक्ष के अलग-अलग iterative संपर्क, प्रकाशित सारणी तुलना और NASA
संपर्कों से मिले शेष 75–423 सेकंड के अंतर दर्ज करता है। APK build अनुमति
मिलने तक नया कोड केवल स्रोत में है।

**ग्रहण अधिकार (वास्तविक ऑफलाइन सूर्य/चंद्रग्रहण) प्रारंभिक मॉड्यूल:**
`PHASE5_ECLIPSE_ADHIKAR_VERIFICATION_2026-11-07_HI.md` में NASA 50 greatest-times,
NASA/USNO 12 प्रकाशित संपर्क समय, सटीकता सीमाएँ, शास्त्रीय सूत्रों की
तत्कालीन UNVERIFIED स्थिति (चरण 6 में कुछ सूत्र आंशिक स्रोत-सत्यापित हुए)
तथा Android build अवरोध का संपूर्ण विवरण है।

**नवीनतम गणना-शुद्धता audit:** ग्रह/भाव/पंचांग/दशा/वर्ग की
reference matrix और regression जाँच के लिए
`PHASE1_CALCULATION_ACCURACY_REPORT_2026-11-07_HI.md` देखें।

**नया स्वतंत्र Swiss 3-D/ऐतिहासिक अयनांश और वास्तविक जन्म-अभिलेख केस ऑडिट:**
`PHASE4_SWISS_3D_HISTORICAL_BTR_NADI_2026-11-07_HI.md` देखें। इसमें
504 Swiss 3-D भाव, 132 ऐतिहासिक अयनांश, 18 केस-ग्रह और BTR के चार
blind-offset परीक्षणों की सफलताओं **तथा असफलताओं** का पूरा विवरण है।
ऐप में Swiss Ephemeris का licensed binary शामिल नहीं है।

React 19 + TypeScript + Vite आधारित वेब/Capacitor Android एप्लिकेशन। इसमें
कुंडली, पंचांग, संकल्प, दशा, षोडशवर्ग, केपी, जैमिनी, मिलान, मुहूर्त, फलादेश,
स्थानीय संग्रह और PDF निर्यात के मॉड्यूल शामिल हैं। मुख्य खगोलीय गणना
`astronomy-engine` पर आधारित है; कुछ परंपरा-निर्भर ज्योतिषीय गणनाओं का बाहरी
पंचांग/एपिमेरिस से स्वतंत्र सत्यापन अभी बाकी है।

## वेब चलाना

आवश्यकता: Node.js 24, npm।

```bash
npm ci
npm run dev
```

ऐप डिफ़ॉल्ट रूप से http://localhost:3000 पर खुलेगा। `.env.example` में उपलब्ध
वैकल्पिक environment keys देखें। किसी API key को स्रोत ZIP में न डालें।

## परीक्षण और उत्पादन बिल्ड

Clean checkout पर कुछ integration tests को निर्मित `dist/` और Android WebView assets चाहिए।
इसलिए पूरा test suite चलाने का सही क्रम है:

```bash
npm ci
npm run prepare:fonts
npm run lint
npm run build                # dist/ तथा offline manifest
npm run android:sync         # निर्मित web files को Android assets में कॉपी करें
npm run test:release-artifacts
npm test                     # संपूर्ण TS/TSX/MJS regression suite
```

`npm run lint` ESLint के बजाय `tsc --noEmit` चलाता है। ऑफ़लाइन उपयोग के लिए
पहली लोडिंग पर आवश्यक संसाधन उपलब्ध होना आवश्यक है। Firebase/AI जैसी वैकल्पिक
ऑनलाइन सुविधाओं के लिए नेटवर्क/कॉन्फ़िगरेशन की ज़रूरत पड़ सकती है।

## Android (Capacitor 8)

`android/` में वास्तविक नेटिव प्रोजेक्ट, सात सिंक किए plugins, हिंदी app label,
ब्रांडेड icons/splash तथा साझा PDF फ़ाइलों के लिए FileProvider configuration
शामिल है। Android Studio, JDK 21 और उपयुक्त Android SDK स्थापित होने पर:

```bash
npm ci
npm run build
npx cap sync android
npx cap open android
```

फिर Android Studio में डिवाइस पर debug build/install और offline testing करें।
`./android/gradlew assembleRelease` स्वयं signed release APK की गारंटी नहीं देता:
release keystore/signing का अलग प्रबंध आवश्यक है।

नेटिव icons/splash फिर बनाने के लिए मूल लोगो में परिवर्तन किए बिना
`resources/logo.png` से चलाएँ:

```bash
npx @capacitor/assets generate --android --iconBackgroundColor '#FAF6EC' --splashBackgroundColor '#FAF6EC' --logoSplashScale 0.36
```

## डेटा-सुरक्षा और गणना संबंधी सावधानियाँ

- ZIP से पुराने उपयोगकर्ता डेटा को अपने-आप overwrite नहीं किया जाता। मौजूदा
  इंस्टॉलेशन में बदलाव से पहले ऐप के भीतर backup/export बनाना उचित है।
- समय क्षेत्र तथा DST के अस्पष्ट जन्म-समयों में सत्यापित offset चुनना आवश्यक है;
  ऐप चुपचाप दूसरा समय नहीं चुनना चाहिए।
- ग्रहों के स्थान, अयनांश, house system, True/Mean Node, वर्ग-सीमाएँ,
  पंचांग परंपराएँ और फलादेश को एक समान स्वतंत्र सटीकता का दावा न मानें।
- नई जाँच और ज्ञात सीमाओं का विवरण `UPGRADE_REPORT_2026-11-07_HI.md` में है।
- कुंडली से PDF/46-पृष्ठ preview/16-इंजन synthesis की सेटिंग्स एकरूपता के
  सुधार व शेष सीमाएँ `PHASE2_CONSISTENCY_REPORT_2026-11-07_HI.md` में हैं।
- BTR और नाड़ी को किसी घटना की वैज्ञानिक रूप से प्रमाणित भविष्यवाणी मानने से
  पहले स्वतंत्र, बड़े और पूर्व-निर्धारित case-control परीक्षण आवश्यक हैं।


## Phase294 — Offline fonts / Android release gate
Run `npm run prepare:fonts` to obtain and verify all 9 Noto/Vesper Libre/Sumana font assets before the build. Put your `vesper-libre.zip` and `sumana.zip` in the project directory or supply `--vesper`, `--sumana`; use `--noto-dir` with `--offline` for a fully offline setup. `npm run verify:fonts:all` blocks incomplete assets; `npm run android:sync` verifies copied Android assets. See `PHASE294_FONT_PIPELINE_HI.md`. No font binary is distributed with this source archive.
