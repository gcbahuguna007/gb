# Phase 451 — पंचांग खोजक: स्वतंत्र प्रकाशित-पंचांग जाँच एवं शेष जोखिम

**आधार:** Phase 450 का स्रोत। **कार्य-सीमा:** केवल पंचांग खोजक का सटीकता/विश्वसनीयता सुधार और अलग QA. `astronomy.ts`, `App.tsx`, `DailyPanchangView.tsx`, जन्मकुंडली, विंशोत्तरी संदर्भ सारणी, फलित, PDF, अन्य टूल, dependencies, package-lock, Android config अपरिवर्तित। प्रोजेक्ट संस्करण पूर्ववत `1.48.105` (कोई APK release नहीं हुआ)।

## 1. वास्तविक सुधार

1. `getTithiOccurrences()` में **केवल उदया खोज के लिए भी** वास्तविक `tithiEndMs` और देखा गया अगला सूर्योदय अनिवार्य किया। पहले `endUtcMs = nextSunriseMs` दिखाने से, सूर्योदय पर उपस्थित तिथि यदि 45 मिनट बाद समाप्त हो तो भी वह पूरे दिन जैसी प्रतीत हो सकती थी। अब `Math.min(tithiEndMs, nextSunriseMs)` उपयोग होता है, अनिश्चित प्रमाण पर कोई अवधि नहीं बनाई जाती।
2. `panchangDateFinder.worker.ts` में अब अनुपलब्ध तिथि-समाप्ति, अगला वास्तविक सूर्योदय या आवश्यक सूर्यास्त **गणना अनुपलब्ध** में गिने जाते हैं। पहले ऐसा दिन झूठे “कोई तारीख नहीं मिली” का कारण बन सकता था।
3. क्षेत्रीय सौर चयन में “तमिल/मलयालम” को एक ही प्रमाणित पर्व-निर्णय बताने से बचाव: **अपराह्ण-आधारित सौर दिन (तमिल मॉडल)** कहा गया और स्क्रीन पर स्पष्ट किया गया कि राज्य/परंपरा के पर्व एवं नववर्ष का निर्णय अलग हो सकता है। `astronomy.ts` के मूल नियम नहीं बदले।
4. एक वास्तविक source-dependent test `phase451PanchangLiveBenchmarks.test.ts` जोड़ा: यह स्वतंत्र प्रकाशित पंचांग संदर्भों की अपेक्षाओं के विरुद्ध **मौजूदा `calculateDailyPanchang()`** से 2026 के वास्तविक परिणाम जाँचेगा; स्थानीय npm dependencies अनुपलब्ध होने से **अभी चला नहीं**। इसे पास मानना अनुचित होगा।

## 2. स्वतंत्र प्रकाशित पंचांग बनाम अलग Swiss model — क्या सच में जाँचा

**स्थान:** नई दिल्ली (28.6139 N, 77.2090 E), `Asia/Kolkata`; **मॉडल:** Python `pyswisseph` की **Moshier** ephemeris + Lahiri निरयण, सूर्योदय के लिए solar-centre। यह ऐप का astronomy engine नहीं है। यह अलग मॉडल है; न ऐप की accuracy का अंतिम प्रमाण, न फलित/मुहूर्त/पर्व निर्णय।

| प्रकाशित benchmark | स्वतंत्र मॉडल परिणाम | जाँच |
|---|---|---|
| 2026 की 12 संक्रांतियाँ (दिल्ली), प्रवेश तिथि एवं स्थानीय समय | सभी 12 **प्रवेश तिथियाँ समान**; समयांतर **लगभग 4–6 मिनट** | 12/12 मान्य, निर्धारित 20-मिनट QA tolerance के भीतर |
| 6–7 जनवरी 2026, कृष्ण चतुर्थी सूर्योदय पर क्षय (06 जनवरी सूर्योदय तृतीया, 07 जनवरी पंचमी) | तिथि क्रम 18 → 20 | पास |
| 9–10 जनवरी 2026, कृष्ण अष्टमी दो सूर्योदय पर (वृद्धि) | तिथि क्रम 22 → 22 | पास |
| 19 मार्च 2026, अमावस्या समाप्ति 06:52, अगले दिन 04:52 तक प्रतिपदा | मॉडल समयांतर लगभग 1–2 मिनट; 19 मार्च सूर्योदय अमावस्या, 20 मार्च द्वितीया | पास |
| 19 मार्च 2026: उत्तर भारतीय चैत्रादि 2083 का नववर्ष | वह पर्व/दिन प्रकाशित; **उदया प्रतिपदा नहीं** | इस वैचारिक अंतर की पुष्टि; ऐप के VS निर्णय की जाँच pending |
| 10 नवंबर 2026: गुजराती VS 2083 आरंभ | मॉडल 09 नवंबर सूर्योदय अमावस्या, 10 नवंबर प्रतिपदा | तिथि-तथ्य पास; ऐप के संवत् निर्णय की जाँच pending |
| अमेरिका DST 2026-03-08 और 2026-11-01 | 23 घंटे और 25 घंटे के स्थानीय सिविल दिन | Python ZoneInfo पर पास; मूल JS इंजन की जाँच pending |

बेंचमार्क स्रोत:
- https://www.drikpanchang.com/sankranti/sankranti.html?year=2026
- https://www.drikpanchang.com/panchang/day-panchang.html?date=06/01/2026
- https://www.drikpanchang.com/panchang/day-panchang.html?date=19/03/2026
- https://www.drikpanchang.com/festivals/gujarati-newyear/gujarati-newyear-date-time.html?year=2026
- https://www.drikpanchang.com/tamil/tamil-calendar.html?geoname-id=1264527

यहाँ प्रकाशित reference पर दिए समय को ऐप में स्टैटिक डेटा या user-visible परिणाम **नहीं** बनाया गया। केवल `validation/` और tests में benchmark रखा है।

### गणनाओं की अंतर-सीमा

स्वतंत्र Swiss model और प्रकाशित संक्रांति-समयों में 4–6 मिनट का व्यवस्थित अंतर आया। दोनों के sidereal solar longitude/अयनांश calibration या अन्य ephemeris assumptions अलग हो सकते हैं; **यह दिखाता है कि मिनट-स्तर की शुद्धता अभी प्रमाणित नहीं**। चन्द्र तिथि समाप्ति के benchmark में अंतर करीब 1–2 मिनट रहा। तुलना में 20 मिनट का threshold QA screening के लिए है, अंतिम शास्त्रीय precision acceptance नहीं।

## 3. क्षेत्रीय चार सौर नियम: उपलब्ध प्रमाण और खुला जोखिम

| इंजन का नियम | वर्तमान खोजक स्थिति | स्वतंत्र प्रमाणन |
|---|---|---|
| `NorthIndiaPravishte` सूर्यास्त | गणनात्मक सीमा चयन मौजूद | वास्तविक ऐप output बनाम स्वतंत्र क्षेत्रीय प्रकाशित पंचांग **बाकी** |
| `OdiaSunrise` सूर्योदय | स्वतंत्र चयन मौजूद | ओड़िया पंजी का **अलग प्रमाणन बाकी** |
| `TamilAparahna` अपराह्ण | अब सिर्फ अपराह्ण आधारित मॉडल के रूप में लेबल | तमिल नववर्ष बनाम मलयालम विषु **एक जैसा मानना गलत**; अलग पर्व निर्णय आवश्यक |
| `BengalMidnight` 24:00 | स्वतंत्र चयन मौजूद | प्रकाशित बंगाली/असम पंजी से **स्वतंत्र सत्यापन बाकी** |

उदाहरण: प्रकाशित कैलेंडर में **तमिल पुत्ताण्डु 14 अप्रैल 2026** और **मलयालम विषु 15 अप्रैल 2026**। इन दोनों को एक साझा `TamilAparahna` दिन से स्वतः “पर्व निर्णय” घोषित नहीं करना चाहिए। Finder अब ऐसा दावा नहीं करता।

## 4. चलाए गए परीक्षण और सटीक परिणाम

1. **55/55 PASS** — पुराने Phase 449–450, रोज़ाना पंचांग/नेविगेशन और नए Phase 451 Node स्रोत-आधारित व गणितीय fixtures सहित। इनमें **10 नई टेस्ट स्थितियाँ** शामिल।
2. **स्वतंत्र Swiss Ephemeris QA PASS** — सभी 12 संक्रांति, तीन प्रकाशित तिथि-समाप्ति समय, वास्तविक 2026 क्षय/वृद्धि तिथि एवं DST 23/25h। परिणाम: `validation/phase451/independent_verification_2026.json`।
3. **Chromium offline smoke PASS** — वास्तविक `panchangDateFinderEngine.ts` को ES Module में transpile करके network disabled browser में 4 search-mode validation तथा हिंदी अंक की जाँच। परिणाम: `validation/phase451/browser_offline_smoke.json`। **केवल standalone pure engine**, React UI, app Worker asset cache, Android नहीं।
4. संशोधित दो TS/TSX स्रोत और नई TS runtime benchmark test की **सिंटैक्स-जाँच 0 errors**। पूर्ण type-check नहीं।
5. `npm run lint` → **FAILED / NOT RUN TO COMPLETION**: Node 22.16.0, प्रोजेक्ट में ≥24.12 और npm dependencies अनुपलब्ध। `validation/phase451/lint_attempt.log`।
6. `npm run build` → **FAILED / NOT RUN TO COMPLETION**: आवश्यक 9/9 स्थानीय, लाइसेंस-युक्त फॉन्ट फाइलें नहीं; Vite bundling नहीं पहुँचा। `validation/phase451/build_attempt.log`।
7. `bash android/gradlew --offline help` → **FAILED / NOT RUN TO COMPLETION**: Gradle distribution cached नहीं और नेटवर्क से डाउनलोड अवरुद्ध। `adb` उपलब्ध नहीं। `validation/phase451/gradle_offline_attempt.log`। वास्तविक APK/फोन परीक्षण **नहीं हुआ**।

## 5. बदली एवं नई फाइलें (Phase 450 से)

**केवल तीन पहले की सोर्स फाइलें बदलीं:**
- `src/engine/panchangDateFinderEngine.ts` — sunrise-only exact tithi span + fail-closed next sunrise.
- `src/components/PanchangDateFinder.tsx` — क्षेत्रीय सौर मॉडल/पर्व अंतर UI संकेत।
- `src/engine/panchangDateFinder.worker.ts` — अप्रमाणित तिथि-सीमा को unavailable में दर्ज करना।

**नई QA/रिपोर्ट फाइलें:**
- `src/tests/phase451PanchangIndependentGuards.test.mjs`
- `src/tests/phase451PanchangLiveBenchmarks.test.ts` (**अभी नहीं चला, Node/modules unavailable**)
- `validation/phase451/check_independent_panchang.py`
- `validation/phase451/check_browser_offline.py`
- `validation/phase451/independent_verification_2026.json`
- `validation/phase451/browser_offline_smoke.json`
- `validation/phase451/parse_check.json`
- `validation/phase451/lint_attempt.log`
- `validation/phase451/build_attempt.log`
- `validation/phase451/gradle_offline_attempt.log`
- `VERIFY_PHASE451_WINDOWS.cmd`
- `PHASE451_PANCHANG_FINDER_INDEPENDENT_QA_HI.md`

**अपरिवर्तित:** जन्मकुंडली, स्वतंत्र विंशोत्तरी सारणी, PDF, फलित, App navigation, `astronomy.ts`, Android/config/dependencies तथा दैनिक पंचांग की मुख्य स्क्रीन।

## 6. रिलीज रोकने वाले शेष कार्य

1. Windows Node 24.12+ + `npm ci` + लाइसेंस-युक्त स्थानीय fonts जोड़कर `VERIFY_PHASE451_WINDOWS.cmd` चलाएँ। उसमें **ऐप का वास्तविक engine** `phase451PanchangLiveBenchmarks.test.ts` द्वारा 2026 संदर्भों से जाँचा जाएगा। अगर mismatch हो, तो उसे छिपाएँ नहीं; engine पर अलग समीक्षा की जरूरत होगी।
2. वास्तविक production build से generated `dist` + Service Worker precache/Worker chunk जाँचें।
3. Android SDK, Gradle distribution, APK और device/emulator पर Airplane Mode, Back, तिथि-चयन, स्थान बदलना, cancellation, 320/360/412px, 730-दिन performance टेस्ट करें।
4. ओड़िया, तमिल, बंगाली/असमीय और उत्तर भारतीय क्षेत्रीय **प्रविष्टे/गते** सीमा के लिए स्थान-विशिष्ट प्रकाशित सौर पंचांग के मिलान करें। यह विशेषत: परंपरा-निर्भर है और अभी सार्वभौमिक तौर पर प्रमाणित नहीं है।
5. अत्यधिक उच्च अक्षांश, अंतरराष्ट्रीय DST, पुरानी IANA timezone परिवर्तनों पर वास्तविक ऐप runtime में regression जाँचें।

**स्थिति:** स्वतंत्र खगोलीय benchmark जाँच और स्रोत/Chromium isolated गणितीय परीक्षण पास हैं। **पूर्ण TypeScript, production build, Android और सभी क्षेत्रीय नियम प्रमाणित नहीं**, इसलिए Phase 451 को अंतिम validated Android रिलीज नहीं कहा जा सकता।
