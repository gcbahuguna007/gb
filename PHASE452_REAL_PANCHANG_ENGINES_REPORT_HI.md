# Phase 452 — पंचांग तिथि खोजक: वास्तविक गणना-इंटीग्रेशन और सीमाएँ

**आधार:** Phase 451 पूर्ण स्रोत; `package.json` संस्करण `1.48.105` यथावत।  
**स्थिति:** वास्तविक मौजूदा खगोलीय functions से नए खोजक घटक जुड़े हैं; स्वतंत्र खगोलीय accuracy certification / सफल production build अभी नहीं हुआ है।

## A. SolarCalendarEngine

- `src/engine/solarCalendarEngine.ts` नया। मौजूदा `calculateDailyPanchang()` के `sauraVivaran.sunLongitude` तथा संक्रांति UTC root results का **पुनः उपयोग**।
- 12 निरयण सौर राशियों/मासों के अनुक्रमांक `0–11`, क्षेत्रीय सौर दिन, प्रविष्टे/गते, चयनित संक्रांति प्रवेश, अगला प्रवेश, और क्षेत्रीय सौर मास का प्रथम **स्थानीय civil date**।
- क्षेत्रीय नियम: `NorthIndiaPravishte`, `OdiaSunrise`, `TamilAparahna`, `BengalMidnight`। दिन-निर्णय का मॉडल किसी क्षेत्र के हर पर्व के अंतिम उत्सव-दिन का विकल्प नहीं है।
- `findSolarIngress` द्वारा पहले महीने के संक्रमण को पुनः प्राप्त करने की व्यवस्था—जब किसी नियम से दिन अभी पिछले मास का है लेकिन सूर्य अगली राशि में पहुँच चुका है।
- सीमा पर `getSiderealSunLongitude` से **0.001° numeric root residual** की जाँच। यह **केवल उसी ephemeris/model की संगतता** है, Swiss/JPL से प्रमाणित absolute accuracy नहीं।
- `findRegionalSolarYearStart` केवल वास्तविक गणना से सौर मास के प्रथम दिन की खोज करता है। `computeSolarVikramSamvat` इस गणना-प्राप्त वर्षारम्भ से संवत् वर्ष-अंक निर्धारित करता है।

## B. LunarCalendarEngine

- `src/engine/lunarCalendarEngine.ts` नया। मौजूदा `getMoonSunDifference`, `findTithiCrossing`, `calculateLunarMonthDetails` और `calculateDailyPanchang` से जुड़ा।
- 360° को 30 तिथि-खंडों (प्रत्येक 12°) में बाँटकर वास्तविक कोणांतर से तिथि; तिथि का पूरा **UTC प्रारम्भ और समाप्ति क्षण**। केवल अगले सूर्योदय पर कृत्रिम समापन नहीं।
- दैनिक पंचांग की उदया तिथि के लिए उसके **standard apparent upper-limb sunrise** को ही लिया है, जन्म-कुंडली के अलग geometric Hindu sunrise को नहीं। दोनों सूर्योदय-परिभाषाओं की अनजाने में अदला-बदली निषिद्ध।
- अमान्त और पूर्णिमान्त नामों तथा अधिक/क्षय मास का अलग रिकॉर्ड। दिन के भीतर तिथि बदलने पर संक्रमण समय पर मौजूदा lunar month function से मास जाँचा जाता है।
- अगले वास्तविक सूर्योदय तक तिथि क्रम में छोड़ी गई तिथि = क्षय; अगले सूर्योदय पर वही तिथि = वृद्धि।
- तिथि root पर 12° कोणांतर की numeric residual ≤0.02° जाँच। अप्रमाणित या विरोधी result को रोका जाता है।

## C. SamvatResolver

- `src/engine/samvatResolver.ts` नया। चैत्रादि (`samvat.vikramSamvat`) तथा गुजराती कार्तिकादि (`samvat.gujaratiVikramSamvat`) को **अलग** रखता है।
- पंजाबी देसी सौर संवत् में **स्पष्ट Chet/Vaisakh Sangrand year-start selection** और उस स्थान की सौर प्रविष्टे/गते से वर्ष-सीमा की गणना। वर्षारम्भ क्षेत्रीय मतभेदों का विषय है; इसे अंतिम सर्वमान्य नियम के रूप में नहीं दिखाना चाहिए।
- कोई फिक्स्ड '14 March'/'14 April' transition lookup नहीं। परिणाम का साल वास्तविक चुने हुए regional first-day result से निर्धारित होता है।

## D. CalendarProfile

- `src/engine/calendarProfile.ts` नया। आयनांश, अक्षांश/देशांतर, IANA timezone, UI का nominal UTC offset, सूर्योदय की परिभाषा, संक्रांति दिवस-नियम, lunar convention, Vikram tradition, पंजाबी year-start और calculation version।
- इस खोजक के existing daily engine में केवल **Lahiri** अयनांश चलाया जाता है; Raman/KP के खोजक परिणाम को झूठा convert करने के बजाय explicit unsupported error।
- उपलब्ध मूल गणना **astronomy-engine** आधारित है; bundled/proven JPL अथवा Swiss Ephemeris certification का दावा नहीं है। मॉडल/स्थान/वर्ष के अनुसार स्वतंत्र सत्यापन अभी अपेक्षित है।
- पहचान/गणना संस्करण `finder-calculation-1.0.0`; एप्लीकेशन का package/Android version **नहीं बदला**।

## वास्तविक एकीकरण

`PanchangDateFinder.tsx` → `panchangDateFinder.worker.ts` → `calculateDailyPanchang` + A/B/C/D घटक → source-matched परिणाम → विद्यमान दैनिक पंचांग।

- वास्तविक प्रमाण न मिलने, सूर्योदय अनुपलब्ध, संक्रांति root mismatch या तिथि-क्रम विरोध में `unavailable` परिणाम; **किसी अनुमानित Gregorian date का दावा नहीं**।
- स्थान और समयक्षेत्र पहले से जुड़े हैं। UI में पंजाबी देसी सौर संवत् का विकल्प, Chet/Vaisakh चयन और गणना की सीमा स्पष्ट।
- कोई नया npm dependency या main App/Tools/navigation परिवर्तन नहीं।

## यूनिट और स्रोत जाँच

Run:
```
node --experimental-strip-types --test src/tests/phase449PanchangDateFinder.test.mjs src/tests/phase450PanchangFinderRiskRegister.test.mjs src/tests/phase451PanchangIndependentGuards.test.mjs src/tests/phase452RealCalendarEngines.test.mjs
```

**परिणाम: 49/49 पास** (इस वातावरण में Node 22.16.0 से; इनमें fixture आधारित unit tests हैं, स्वतंत्र end-to-end astronomical numeric certification नहीं)। नए परीक्षणों में 12 सौर मास इंडेक्स, 30 तिथि क्षेत्र, regional first day, precise ingress residual, तिथि boundaries, अंतर-दिवसीय क्षय/वृद्धि, मास नाम-पृथक्करण, दोनों प्रकार के पंजाबी solar new year, IANA timezone और fail-closed स्थितियाँ शामिल।

**TypeScript/TSX syntax:** सात प्रभावित source files को installed global TypeScript transpile parser से जाँचा गया; कोई parse error नहीं। यह पूरे project के type-check का विकल्प नहीं।

**Full TypeScript `npm run lint`: FAILED/BLOCKED** — project के लिए Node >=24.12 और npm dependencies चाहिए; उपलब्ध Node 22.16 और local `node_modules` अनुपलब्ध।  
**Production `npm run build`: FAILED/BLOCKED** — prebuild font guard 9/9 required fonts absent।  
**APK/device/offline UI:** इस चरण में निष्पादित नहीं।

## बदली/नई फाइलें

संशोधित:
1. `src/engine/panchangDateFinderEngine.ts`
2. `src/engine/panchangDateFinder.worker.ts`
3. `src/components/PanchangDateFinder.tsx`

नई:
1. `src/engine/calendarProfile.ts`
2. `src/engine/solarCalendarEngine.ts`
3. `src/engine/lunarCalendarEngine.ts`
4. `src/engine/samvatResolver.ts`
5. `src/tests/phase452RealCalendarEngines.test.mjs`
6. `PHASE452_REAL_PANCHANG_ENGINES_REPORT_HI.md` (यह रिपोर्ट)
7. `VERIFY_PHASE452_WINDOWS.cmd`

**अपरिवर्तित:** `src/engine/astronomy.ts`, `src/engine/hinduCalendarPanchangEngine.ts`, `src/App.tsx`, `src/components/DailyPanchangView.tsx`, विंशोत्तरी संदर्भ सारणी, `dashaEngine.ts`, जन्म-कुंडली, फलित, PDF, अन्य मॉड्यूल, `package.json`, `package-lock.json`, Android config और assets।

## अब भी खुले जोखिम

1. वास्तविक `astronomy-engine` runtime के साथ 1900–2100 सीमाओं सहित end-to-end परिणाम और सत्यापित प्रकाशित पंचांग के प्रवेश-समय का तुलनात्मक परीक्षण।
2. संस्कृत/पंजाबी परंपरागत सौर वर्षारम्भ पर स्पष्ट convention तथा अलग प्रकाशित स्रोतों के बीच मतभेद।
3. अधिक/क्षय मास की rare historical boundary dates पर स्वतंत्र परीक्षण।
4. उच्च अक्षांश, DST, offline Android device, hardware Back और UI integration tests।
5. Release gate: official font files, Node 24.12+, `npm ci`, full `npm run lint`, `npm run build`, तथा Android APK tests।

किसी परिणाम को स्वतंत्र रूप से 'पूर्णतः सटीक' घोषित **नहीं** किया गया है।
