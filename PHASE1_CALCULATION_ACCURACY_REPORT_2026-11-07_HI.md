# चरण 1 — गणना शुद्धता और Regression Audit

**एप्लिकेशन:** ज्योतिषाचार्य गणेश बहुगुणा  
**आधार:** पिछली चरण-2 एकरूपता-सुधारी परियोजना  
**तारीख:** 7 नवम्बर 2026

**निष्कर्ष:** वास्तविक भाव-गणना और दैनिक गति की त्रुटियाँ सुधारी गईं। प्रकाशित खगोलीय संख्याओं और चुने गणितीय नियमों पर जाँच पास हुई। इसे संपूर्ण स्वतंत्र ephemeris certification न मानें।

## 1. किए गए वास्तविक सुधार

1. **ग्रह-भाव:** `calculateVedicPlanets()` सभी house systems में राशि-आधारित ग्रह-भाव निकाल रहा था। अब `Equal`, `Sripati`, `Placidus` में ग्रह चयनित 12 house cusp के अंतराल से तय होता है; `WholeSign` में राशि-आधारित भाव ही रहता है। उदाहरण: 2 अक्टूबर 2026, 12:00 UTC, दिल्ली (28.6°N, 77.2°E) पर चन्द्रमा `Equal` में **भाव 3**, `WholeSign` में **भाव 4** है। पुराने कोड में दोनों भाव 4 थे।
2. **Placidus cusp:** Semi-arc की ascensional difference का चिह्न उलटा था और `asin(f×x)` की जगह `f×asin(x)` होना चाहिए। चार intermediate cusp का स्वतंत्र ज्यामितीय residual जाँचा; iteration सीमा 15 से 100 की।
3. **निरयण ग्रह-गति:** ग्रह-स्पीड पहले tropical longitude के derivative से आ रही थी, जबकि कुंडली में sidereal longitude था। अब चुने अयनांश तथा nutation के साथ उसी निरयण frame से derivative निकलता है। राहु/केतु speed में औसत अयनांश की दैनिक गति घटती है।
4. **D1 test की पद्धति-समस्या:** D1 `varga` की WholeSign house को सामान्य `Equal` D1 के भाव के बराबर मानने वाला पुराना टेस्ट सुधारा। ग्रह-देशांतर व राशि समान रहते हैं; भाव केवल तभी समान हैं जब पद्धति भी समान हो।

## 2. पुनरुत्पादनीय Reference Comparison Matrix

| क्षेत्र | PASS | स्वतंत्र प्रकाशित संख्यात्मक मान | अन्य सूत्र/ज्यामिति चेक |
|---|---:|---:|---:|
| ग्रह (Mars, Sun) | 10 | 10 | 0 |
| लग्न/भाव | 12 | 2 | 10 |
| पंचांग और चन्द्र कलाएँ | 25 | 10 | 15 |
| विंशोत्तरी दशा | 10 | 0 | 10 |
| 16 वर्ग-कुंडली | 17 | 0 | 17 |
| **कुल** | **74** | **22** | **52** |

प्रत्येक पंक्ति में reference, actual, absolute/wrapped delta, tolerance, status तथा source:

- `validation/phase1-reference-fixtures.json` — स्थिर reference inputs/expected मान एवं स्पष्ट 7 gaps।
- `validation/phase1ReferenceMatrix.ts` — दोबारा comparison बनाने वाला runner; उत्पादन में नया ज्योतिष-engine नहीं।
- `validation/phase1-reference-results.csv` — Spreadsheet योग्य पूरा तुलनात्मक डेटा।
- `validation/phase1-reference-results.json` — Machine-readable पूरी matrix।
- `src/tests/referenceMatrixAccuracyPhase1.test.ts` — automated regression tests।

### प्रकाशित स्वतंत्र स्रोत और tolerance

1. [Swiss Ephemeris द्वारा JPL Horizons तुलना](https://www.astro.com/swisseph/swisseph.htm), “Test 3”: 25–27 Oct 2016, Mars के apparent tropical longitude तथा latitude के **6** प्रकाशित मान; tolerance **1 arcminute**। वास्तविक अधिकतम अंतर लगभग **2.5 arcseconds**। 00:00 TT के लिए अनुमानित 2016 TT−UTC offset इस्तेमाल हुआ है।
2. [Swiss Ephemeris Placidus example](https://www.astro.com/swisseph/swisseph.htm), §6.7: 26 Jan 2000, 08:08 UT, 30°E, 66.562°N पर tropical Ascendant तथा MC से निकाला गया 4th cusp, **2** मान; tolerance **1 arcsecond**; दोनों में वास्तविक अंतर **0.2 arcsecond से कम**। ऐप के उच्च-अक्षांश `Equal` fallback को Placidus cusp कहना गलत होगा, इसलिए comparison स्वतंत्र लग्न/MC से किया गया।
3. [U.S. Naval Observatory 2026 Seasons](https://aa.usno.navy.mil/calculated/seasons?dst=false&tz=0.00&tz_label=false&tz_sign=-1&year=2026): चार विषुव/अयनांत UTC समयों पर सूर्य का apparent longitude क्रमशः 0°/90°/180°/270°, tolerance **0.01°**।
4. [U.S. Naval Observatory 2026 Moon Phases](https://aa.usno.navy.mil/calculated/moon/phases?year=2026): 10 स्वतंत्र अमावस्या/शुक्ल अष्टमी-समीप चतुर्थांश/पूर्णिमा/कृष्ण चतुर्थांश समयों पर Moon−Sun elongation 0°/90°/180°/270°, tolerance **0.02°**। प्रकाशित समय निकटतम मिनट तक है।

नोट: 22 **PUBLISHED_NUMERICAL** anchors हैं; बाकी 52 **INDEPENDENT_GEOMETRY** या **FORMULA_INVARIANT** हैं। इन्हें तृतीय-पक्ष ephemeris परिणाम बताकर नहीं गिना गया।

## 3. विस्तृत regression

- चुने गए चार house systems में cusp 0°/360°, boundary तथा midpoint ownership; अलग देश/अक्षांश की चार chart तिथियाँ।
- Placidus 11, 12, 2, 3 cusp के मूल semi-arc समीकरण का residual; राशि-आधारित बनाम actual Equal/Sripati/Placidus भाव के बीच अंतर।
- दो खगोलीय समय और दोनों Mean/True Rahu विकल्पों पर 9 ग्रहों की sidereal speed की independent finite-difference जाँच।
- पंचांग के 5 दिवस: भारत, America/New_York में DST परिवर्तन वाले 2 दिन, पुरानी तिथि और UK summer; तिथि समाप्ति से ±60 सेकंड में phase transition तथा स्थानीय सूर्योदय-दिन।
- विम्शोत्तरी जन्म-शेष, आरंभिक नक्षत्र-सीमांत, महादशा क्रम, अवधि और अंतर्दशा में gap-free chronology।
- 16 Parashari षोडशवर्गों का अलग उदाहरण तथा समान-भाग वर्गों में **±0.001 arcsecond** boundary checks, D30 के unequal भागों की सीमाएँ।

## 4. 7 स्वतंत्र-सत्यापन शेष (PASS नहीं)

1. **True Rahu/Ketu:** पूर्ण स्वतंत्र perturbation-reference series नहीं मिला।
2. **Lahiri/KP/Raman:** पूरे ऐतिहासिक काल के अयनांश polynomial का Swiss series के विरुद्ध numerical certification नहीं हुआ।
3. **Polar Placidus:** मौजूदा high-latitude fallback चेतावनी सहित `Equal` है; Swiss का undefined-Placidus fallback `Porphyry` होता है।
4. **3-D Placidus house position:** ग्रह-भाव अब cusp/longitude पर निर्भर है, पर latitude-sensitive Swiss 3-D planet house calculation अलग है।
5. **विशिष्ट पंचांग:** सूर्योदय, संक्रान्ति, अधिक/क्षय मास, व्रत तथा मुहूर्त के लिए विस्तृत स्वतंत्र dated golden series नहीं है।
6. **दशा वर्ष:** ऐप का चुना वर्ष **365.2425 दिन** है; 360-day या sidereal-year convention का परिणाम अलग हो सकता है।
7. **वर्ग परम्परा:** 16 चुने हुए Parashari cases जाँचे, पर सभी वर्गों की बाहरी पूर्ण chart reference series नहीं है; D60 में जन्म-समय अत्यधिक संवेदनशील है।

ये सभी `NOT_EXTERNALLY_VERIFIED` रूप में CSV/JSON matrix में हैं।

## 5. रन करें

```bash
npm ci
node --import tsx validation/phase1ReferenceMatrix.ts --write
npm run lint
npm test
npm run build
npx cap sync android
```

पिछले चरण में 335/335 tests पास थे। इस संस्करण के अंतिम typecheck, test, build और Android sync परिणाम `PHASE1_VERIFICATION_RESULTS.json` में दर्ज हैं। वास्तविक Android डिवाइस, APK compile, printable PDF visual test, और Swiss binary से पूर्ण वर्षों/देशों की संगतता **इस चरण में नहीं जाँची गई**।
