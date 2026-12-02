# Phase383 — आधिकारिक Astronomy Engine v2.1.19 का वास्तविक निष्पादन और Swiss Ephemeris तुलना

**तिथि:** 17 नवंबर 2026  
**आधार:** Phase382; Version `1.46.62`  
**नया Version:** `1.46.63`; Android `versionCode 110`  
**सीमा:** अभी केवल Astronomy Engine के स्वतंत्र निष्पादन और Swiss से मिलान को आगे बढ़ाया गया है। एप्लिकेशन के जन्म चंद्रमा, दशा, वर्षमान, मुहूर्त, अन्य सूत्रों या UI को नहीं बदला गया है।

## 1. इस बार वास्तव में क्या चला?

इस वातावरण में `node v22.16.0` है, जबकि एप्लिकेशन को Node `>=24.12.0` तथा npm पैकेज `astronomy-engine` और `tsx` चाहिए। npm registry का DNS भी यहाँ उपलब्ध नहीं है। इसलिए वास्तविक **प्रोडक्शन** `src/engine/astronomy.ts` को import करके `calculateVedicPlanets()`/`calculateDailyPanchang()` चलाना अब भी **`BLOCKED`** है। इसे PASS मानना सही नहीं होगा। सत्यापन: `validation/phase383LocalProductionRuntimeBlock.json` (`verifiedComparisons: 0`)।

**नयी सफलता:** आधिकारिक `cosinekitty/astronomy` GitHub repository के `v2.1.19` टैग से *बिना बदलाव वाला* `source/js/astronomy.min.js` प्राप्त किया और अलग JavaScript रनटाइम में **वास्तविक Astronomy Engine को execute किया**। पढ़े गए स्रोत का Git blob SHA `b16e54660ee65df2947079b383d90bac06ee82bf` है। इसने स्रोत-संहिताबद्ध सूर्य/चंद्र गणना वास्तव में चलाई, न कि Swiss मानों को ही उत्तर के रूप में लौटाया।

- चंद्रमा: `Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Moon, astroTime, true)).elon`, `Astronomy.e_tilt(astroTime).dpsi`। निरयण रूपांतरण में ऐप के वास्तविक `SWISS_21003_MEAN_AYANAMSHA_COEFFICIENTS` को चरणवार पढ़कर `siderealMoonFromApparentTropical()` के साथ स्वतंत्र Swiss से तुलना की गई।
- सूर्योदय: `Astronomy.SearchRiseSet(Sun, Observer, +1, startOfLocalDay, 1.2)` (दृश्य), `Astronomy.SearchAltitude(Sun, Observer, +1, startOfLocalDay, 1.2, 0)` (हिंदू सूर्य-केंद्र), पिछले दिन का `SearchAltitude(...,-1.2,0)` और `Observer(...,1500)` पर दृश्य सूर्योदय। ये ऐप के प्रकाशित algorithm के समान खगोलीय API/मापदंड हैं, पर ऐप के पूरे TS मॉड्यूल में प्रत्यक्ष import नहीं हुए।

निष्पादन-स्थितियों के कच्चे मापन `validation/phase383OfficialUpstreamAstronomyVersusSwiss.json` में सुरक्षित हैं। इनका स्वतंत्र संदर्भ और एप्लिकेशन के *वर्तमान* चंद्र-रूपांतरण के साथ पुनर्मिलान `scripts/phase383-upstream-swiss-archive-audit.mjs` करता है।

## 2. प्राप्त संख्यात्मक अंतर

| तुलना | नमूने | अधिकतम निरपेक्ष अंतर | Phase382 QA सीमा | केवल upstream मिलान |
|---|---:|---:|---:|---|
| निरयण चंद्र-देशांतर, 4 अयनांश (12 क्षण × 4) | 48 | **0.907292 आर्क-मिनट** | 2 आर्क-मिनट | PASS |
| सामान्य दृश्य सूर्योदय | 12 | **3.918 सेकंड** | 180 सेकंड | PASS |
| हिंदू सूर्योदय (सूर्य-केंद्र, अपवर्तनरहित) | 12 | **0.929 सेकंड** | 90 सेकंड | PASS |
| पिछले दिन का हिंदू सूर्योदय | 12 | **0.928 सेकंड** | 90 सेकंड | PASS |
| 1500m ऊँचाई पर दृश्य सूर्योदय | 12 | **6.830 सेकंड** | 180 सेकंड | PASS |
| **कुल upstream-vs-Swiss** | **96** | अलग-अलग इकाइयों में | | **96/96 PASS** |

- चंद्रमा के नमूने सन **1600, 1700, 1850, 1900, 1947, 1965, 1985, 2004, 2026 और 2100** तक फैले हुए हैं; 2026 के न्यूयॉर्क DST के दो जन्म-क्षण अलग-अलग हैं।
- सबसे बड़ा चंद्र-अंतर **2100-06-30** के क्षण पर लगभग 0.9073 आर्क-मिनट मिला; सन् 1600 के क्षण पर लगभग 0.8310 आर्क-मिनट। ये अलग खगोलीय मॉडलों के अंतर हैं; जन्म-समय तथा अयनांश की अन्य असंगतियाँ इससे बाहर हैं।
- 1500m तुलना में मॉडल-आधारित समय का अंतर दिशा-सापेक्ष है: upstream समय, Swiss से लगभग **4.678 से 6.830 सेकंड पहले** मिला। इसे पर्वतीय क्षितिज के सत्यापन की तरह न देखें।
- **Moon chart बनाम panchang के 48 real production dual-path मापन अभी नहीं चले**। Phase382 में प्रस्तावित **144 direct-app observations = 0/144 executed**; upstream के **96/96** उस संख्या का स्थानापन्न **नहीं** हैं।

## 3. नए सोर्स और validation

1. `validation/phase383OfficialUpstreamAstronomyVersusSwiss.json`: upstream engine के 12 चंद्र raw values, 12×4 निरयण mode outputs और 12 स्थान-तिथि × 4 सूर्य घटनाएँ, स्वतंत्र Swiss संदर्भ सहित।
2. `scripts/phase383-upstream-swiss-archive-audit.mjs`: **संग्रहित वास्तविक upstream परिणाम** का मौजूदा ऐप के `moonNakshatraPrecision.mjs` और अयनांश coefficients तथा Swiss fixtures से पुनर्गणना। स्थिर संख्याएँ ही PASS मानने की जगह current app transform बदलने पर विफल होता है। महत्वपूर्ण: यह स्क्रिप्ट upstream इंजन को हर बार दोबारा नहीं चलाती।
3. `src/tests/phase383UpstreamAstronomyArchive.test.mjs`: 8 tests—provenance, 48 Moon, 48 sunrise, live-app से स्पष्ट पृथक्करण, छेड़छाड़/बदले संदर्भ पर FAIL तथा CI क्रम।
4. `validation/phase383UpstreamArchiveVerification.json`: स्थानीय 96 archived comparison परिणाम और `productionAppRuntimeStatus: NOT_RUN`।
5. `validation/phase383LocalProductionRuntimeBlock.json`: इस मशीन में app direct-run का सचमुच मिला `BLOCKED`, exit code 3 (Node और npm dependencies अनुपलब्ध)।
6. `.github/workflows/phase382-astronomy-swiss-runtime.yml`: अब पहले upstream archive की अलग integrity जाँच करता है, फिर **अवश्य** वास्तविक ऐप के 144 direct runtime observations चलाने का प्रयास करता है; archived PASS से live gate skip नहीं होता।
7. package version `1.46.63`, Android `versionCode 110`।

## 4. चलाए गए परीक्षण

- **8/8** Phase383 archival/provenance tests PASS।
- पूरे उपलब्ध `.mjs` source-only regression: **1,745/1,745 PASS**, failure 0।
- वैश्विक TypeScript 5.8.3 से **830 TypeScript/TSX/MTS/CTS** स्रोत फाइलों का parser syntax 0 त्रुटि। यह semantic typecheck नहीं है।
- **96/96** independent archived-upstream-vs-Swiss comparisons सफल।
- वास्तविक ऐप का Phase382 direct runtime gate: **BLOCKED**, 0/144 तुलना; कारण Node <24.12 तथा npm modules अनुपलब्ध।
- पूरा Vite production build, `npm test` (TS/TSX सहित), `npm run lint`, Android APK: **इस वातावरण में नहीं चल पाए**।

## 5. पुनः सत्यापन

स्रोत फ़ोल्डर में बिना npm के संग्रहित upstream मापों और Swiss के बीच तुलना:

```bash
node scripts/phase383-upstream-swiss-archive-audit.mjs
node --test src/tests/phase383UpstreamAstronomyArchive.test.mjs
```

**यह आधिकारिक JS इंजन का नया execution नहीं, संग्रहित numeric results की पुनःजाँच है।** वास्तविक ऐप को Node 24.12+, इंटरनेट और `npm ci` के साथ अलग चलाएँ:

```bash
npm ci
npm run verify:phase382:direct
```

असली `calculateVedicPlanets()` और `calculateDailyPanchang()` के सभी 144 माप **PASS** हुए बिना ऐप की वास्तविक खगोलीय सटीकता पूरी तरह प्रमाणित नहीं मानी जाएगी। नया चरण उपयोगकर्ता के पहले निर्देश के अनुसार अलग रहेगा।

## निष्कर्ष

**Phase383 में आधिकारिक Astronomy Engine का वास्तविक निष्पादन और स्वतंत्र Swiss से 96 संख्यात्मक मिलान पूरा हुआ।** यह Phase382 के केवल test-gate निर्माण से आगे का ठोस प्रमाण है। **लेकिन ऐप के प्रोडक्शन मॉड्यूल का प्रत्यक्ष परीक्षण अभी BLOCKED** है; इसलिए 'सभी गणनाएँ 100% सही' कहना अभी अनुचित है।
