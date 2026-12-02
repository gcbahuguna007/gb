# Phase374 — चंद्र-देशांतर, अयनांश और जन्म-नक्षत्र सीमा: स्वतंत्र जाँच एवं सुरक्षित सुधार

दिनांक: 16 नवंबर 2026 | आधार: Phase373 Full Source | रिलीज़ मेटाडेटा: 1.46.54 / Android versionCode 101

## निष्कर्ष संक्षेप

- मूल गणना-मार्ग की पहचान: `localTimeToUtc` / IANA समयक्षेत्र → UTC `Date` → `calculateVedicPlanets` (Astronomy Engine) → भूकेन्द्रीय सायन चंद्र-देशांतर → चुने हुए निरयण अयनांश और nutation correction → 27 नक्षत्र → जन्म-विंशोत्तरी व योगिनी दशाशेष।
- **12 जन्म-क्षण × 4 Swiss अयनांश = 48 स्वतंत्र मान**: ऐप में मौजूद Lahiri/Raman/KP_Old/KP_New *mean ayanamsha coefficients* सभी मामलों में Swiss Ephemeris 2.10.03 (Moshier, `SEFLG_NONUT`) के संदर्भ से **0.01 चाप-सेकंड के भीतर** हैं। यह **केवल अयनांश बहुपद** का परीक्षण है, इस चरण में चलाए गए पूरे चंद्र-पृथ्वी गणना-इंजन का सत्यापन नहीं।
- पहले से सुरक्षित `validation/phase8IndependentResults.json` में 14 **पुराने ऐप-स्नैपशॉट बनाम Swiss** चंद्रदेशांतर मिलान हैं। 14/14 में नक्षत्र-क्रमांक समान पाया गया; अधिकतम देशांतर-अंतर **0.882278 चाप-मिनट** दर्ज है। **ये इस चरण में ऐप को दोबारा चलाकर निकाले गए नए परिणाम नहीं हैं**। सीमा के निकट यह अंतर संवेदनशील हो सकता है।
- **सटीकता-संवेदी नया सुधार**: जन्म चंद्रमा नक्षत्र-संधि से **1 चाप-मिनट के भीतर** हो तो UI में स्पष्ट जाँच-चेतावनी दिखाई देगी। अयनांश और दशा की मूल गणना नहीं बदली गई; सीमा पर स्वामी बदलने की संभावना को छिपाया नहीं जाएगा। यह सीमा *review trigger* है, त्रुटि की पक्की ऊपरी सीमा नहीं।
- सामान्य सेटिंग में `KP` की मौजूदा **compatibility** गणना और अलग KP टैब का **KP New (VP291)** समान नहीं हैं। दोनों नामों को गलत रूप से एक बताने वाले दो UI पाठ सुधारे गए। मूल `KP` मान को चुपचाप `KP_New` नहीं बनाया गया ताकि पुराने कुंडली रिकॉर्ड न बदलें।

## 1. अयनांश / चंद्र पाइपलाइन

जन्म की स्थानीय तारीख और समय को स्थान के IANA टाइमज़ोन के अनुसार UTC में बदलना आवश्यक है। यदि DST fold में एक ही स्थानीय समय दो बार मौजूद हो तो पूर्व-निर्मित जाँच `AMBIGUOUS_LOCAL_TIME` देती है और अनुमान नहीं लगाती। कैलेंडर तारीख, स्थान-अक्षांश/देशांतर, अयनांश, समयक्षेत्र सभी गणना की पहचान में शामिल हैं।

`src/engine/astronomy.ts` में चंद्र का `Astronomy.GeoVector(Moon, time, true)` और `Astronomy.Ecliptic()` से सायन longitude लिया जाता है; फिर `getAyanamsha(jd, mode) + nutationLonDeg` घटाकर निरयण देशांतर निकलता है। यह **Astronomy Engine** है, Swiss Ephemeris की रनटाइम प्रति नहीं। दोनों के ग्रहदेशांतर में छोटे अंतर सम्भव हैं।

## 2. नया स्वतंत्र रेफरेंस

- Generator: `validation/generatePhase374SwissMoonAyanamshaReference.py`
- संख्यात्मक साक्ष्य: `validation/phase374SwissMoonAyanamshaReference.json`
- स्रोत: `pyswisseph 2.10.03`, `SEFLG_MOSEPH`, `SEFLG_SIDEREAL`, चार चुनिंदा `SIDM_*` modes।
- 12 UTC-जन्मक्षण, 1600, 1700, 1850, 1900, 1947, 1965, 1985, 2004, 2026 (अलग DST fold UTC instants सहित) तथा 2100 तक। सन् 1600–2100 से बाहर अयनांश बहुपद का extrapolation प्रमाणित नहीं है।
- 48 mean-ayanamsha comparisons PASS, अधिकतम अंतर 0.01 arcsecond से कम। Generator को दोबारा चलाने पर fixture का SHA256 अपरिवर्तित रहा।
- इसी fixture में स्विस चंद्र-देशांतर, नक्षत्र-क्रम और भुक्तांश संदर्भ भी हैं। **वर्तमान npm dependencies अनुपलब्ध होने से Phase374 में ऐप के वास्तविक चंद्र-देशांतर का इन 48 मानों से runtime compare नहीं किया जा सका; इसलिए इसे लंबित माना गया है।**

## 3. सामान्य KP विकल्प की स्पष्टता

`getAyanamsha(jd, 'KP')` **Lahiri − 0.0978°** नामक पुराना compatibility offset लागू करता है, जबकि `KP_Old` Swiss SIDM_KRISHNAMURTI और `KP_New` Swiss SIDM_KRISHNAMURTI_VP291 से फिट किए गए अलग polynomial हैं। 16 नवंबर 2026 के संदर्भ में:

- Generic KP compatibility का Swiss KP_Old से लगभग **3.41 arcsec** अंतर है।
- Generic KP compatibility का Swiss KP_New से लगभग **75.85 arcsec** अंतर है।

इसीलिए सामान्य सेटिंग के KP चयन को `KP New` लिखना गलत था। यह लेबल `kundliPanchangVivaranEngine.ts` और `OmniEngineSynthesisView.tsx` में सुधारा गया। KP टैब की निश्चित `KP_New` गणना में कोई बदलाव नहीं। अन्य अयनांश, जन्म-ग्रह, दशा-वर्षमान, पुरानी कुंडली के चयन में कोई स्वचालित परिवर्तन नहीं।

## 4. नक्षत्र-संधि पर विशेष सावधानी

नया मॉड्यूल `src/engine/moonNakshatraPrecision.mjs`:

- 360°/0°, ऋणात्मक और अनेक पूर्ण-चक्र के देशांतर को सुरक्षित normalize करता है।
- किसी भी 27 नक्षत्र सीमा से **1 चाप-मिनट तक** की दूरी होने पर `withinThreshold=true` करता है।
- अनुमानित गति और सीमा-दूरी से केवल *approximate* समय-संवेदनशीलता निकाली जाती है (इसे खगोलीय त्रुटि-प्रमाण नहीं कहा गया)।
- `calculateVedicPlanets` के `calculationWarnings` में हिंदी चेतावनी लौटती है; वर्तमान कुंडली स्क्रीन पर यह warning पहले से दिखाई जाती है।
- दशा-स्वामी या नक्षत्र को मनमाने ढंग से override नहीं करता।

## 5. परीक्षण / रिलीज़ सीमाएँ

- `src/tests/phase374MoonAyanamshaBoundaryAudit.test.mjs`: **7 नए targeted tests PASS**।
- 117 योग्य source-only `.mjs` फाइलों से कुल **1051 tests PASS, 0 FAIL**। अन्य npm-dependent `.ts/.tsx` और `.mjs` suite को पूर्ण पास नहीं कहा गया है।
- **774 TS/TSX** फाइलों की **syntax-only parse PASS**; यह semantic `tsc --noEmit` के बराबर नहीं।
- नया numerical fixture determinism: दो रन में समान SHA256।
- पुराने 14 app-output snapshot संदर्भ इस चरण में पुनः-चलाए नहीं गए।
- नहीं किए गए कार्य: वास्तविक npm build, पूर्ण npm test, वास्तविक Android APK, नए जन्म-क्षणों पर app-vs-Swiss Moon runtime parity, अयनांश परंपरा में कोई default बदलाव। इस environment में Node 22.16.0, npm modules और API36 Android SDK संबंधित निर्भरताएँ अनुपस्थित हैं।

## 6. अगला चरण

**Phase375:** जन्म-स्थान एवं स्थानीय दिन के वास्तविक सूर्योदय, *जन्म से पहले के सूर्योदय* का चयन, इष्टकाल की घटी-पल-विपल गणना, आधी रात के बाद/सूर्योदय के पहले, DST और ध्रुवीय सूर्योदय-अनुपस्थिति पर no-fabrication guard।

वर्तमान Phase374 में प्रमाणित न हुई Moon runtime parity को अलग release gate बनाए रखें; SDK और npm dependencies मिलने पर वास्तविक Python-Swiss-vs-app test case export चलाएँ।

## बाहरी तकनीकी संदर्भ

- Swiss Ephemeris programming manual: https://www.astro.com/swisseph/swephprg.htm — sidereal planetary positions के लिए `swe_calc_ut(..., SEFLG_SIDEREAL)` तथा mean/apparent ayanamsha के अंतर पर निर्देश।
- Swiss Ephemeris sidereal mode identifiers (Lahiri 1, Raman 3, Krishnamurti 5 और VP291 45)।

**समग्र स्थिति:** Phase374 के अयनांश polynomial reference tests, warning/UI clarity, archived Moon comparison और उपलब्ध regression checks सफल। पूरे astronomy runtime के लिए “बिल्कुल सटीक” का दावा अभी अनुचित है।
