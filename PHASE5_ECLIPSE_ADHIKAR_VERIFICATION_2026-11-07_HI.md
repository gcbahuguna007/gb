# चरण 5 — ग्रहण अधिकार: वास्तविक ऑफलाइन इंजन, NASA/USNO सत्यापन व शेष सीमाएँ

**परियोजना:** ज्योतिषाचार्य गणेश बहुगुणा  
**तिथि:** 7 नवम्बर 2026  
**महत्त्वपूर्ण:** वास्तविक खगोलीय गणना और शास्त्रीय ऐतिहासिक गणना को अलग-अलग रखा गया है। इस रिपोर्ट में जो अधूरा है, उसे स्पष्ट रूप से अधूरा कहा गया है।

## 1. प्रोजेक्ट निरीक्षण में क्या मिला

| अपेक्षा | वास्तविक पूर्व-मौजूद संरचना |
|---|---|
| पंचांग | `src/engine/astronomy.ts` में `calculateDailyPanchang`, तिथि, वार, नक्षत्र, करण, योग, विक्रम/शक और सूर्योदय आदि |
| सूर्य/चंद्र | पहले से `astronomy-engine@2.1.19` पर आधारित सूक्ष्म खगोलीय निर्देशांक; अनेक ग्रह-कुंडली functions |
| अयनांश | Lahiri, Raman, KP, KP_Old, KP_New; ऐतिहासिक तुलना पूर्व चरण में 132/132 |
| समय-क्षेत्र | `src/engine/timezoneEngine.ts` की IANA-aware timezone और DST विधियाँ |
| Julian Day, TT, Delta T | `astronomy-engine` का `AstroTime.ut/tt` और अंतर्निर्मित Espenak/Meeus ΔT बहुपद |
| स्थान | मौजूदा saved/default शहर; अक्षांश, देशांतर, ऊँचाई; त्रुटिपूर्ण निर्देशांक अस्वीकृत |
| पुराने ग्रहण मोड | स्वतंत्र अंतिम ग्रहण-अधिकार calculation engine पहले उपलब्ध नहीं था |
| PDF व Android | मौजूदा PDF/मुद्रण अवसंरचना; Capacitor Android, 7 plugins, offline web bundle |

मूल ग्रह, पंचांग, कुंडली, मुहूर्त, दशा, नाड़ी, फलादेश तथा PDF modules हटाए नहीं गए।

## 2. वास्तव में विकसित किया गया

`src/engine/eclipseEngine.ts` में नया वास्तविक गणना इंजन बनाया गया:

- `calculateUpcomingEclipses`: आधुनिक एपिमेरिस से सूर्य/चंद्र ग्रहण अलग-अलग खोजता है, कोई पूर्वनिर्धारित hard-coded ग्रहण सूची नहीं।
- चंद्र के वैश्विक संपर्क **P1/U1/U2/MAX/U3/U4/P4**; आवश्यक न होने वाले संपर्क `N/A`। संपर्क समय Astronomy Engine के numerically searched phase semi-durations से।
- सूर्य के वैश्विक ग्रहण और दिए हुए पर्यवेक्षक के **स्थानीय C1/C2/MAX/C3/C4** अलग; स्थानीय छाया-पथ न हो तो स्थानीय संपर्क अनुपस्थित।
- सूर्य की local apparent/topocentric स्थिति, चंद्र parallax और angular size, स्थानीय ऊँचाई/दिशा, ग्रहण अवधि, वास्तविक horizon-above visibility के 5-मिनट numerical samples।
- चंद्र shadow diagnostics: सूर्य/चंद्र दूरी, सूर्य/चंद्र कोणीय त्रिज्या, पृथ्वी umbra तथा penumbra शंकु, वास्तविक चंद्र-छाया केंद्र दूरी, umbral और penumbral magnitude। **Earth-shadow enlargement factor = 1.02 (Danjon-style)** को स्पष्ट पैरामीटर के रूप में रखा गया है। यह स्वयं contact-time engine नहीं है; संपर्क सूर्य/चंद्र ज्यामिति की प्रमाणित search API से निकलते हैं।
- Solar obscuration (आवृत क्षेत्रांश) और magnitude अलग; चंद्र umbral magnitude 1 से अधिक हो सकता है।
- हर वास्तविक संपर्क पर पुनः ephemeris, सूर्य/चंद्र ECT सायन तथा चयनित अयनांश के निरयन देशांतर, राशि-अंश-कला-विकला, नक्षत्र-चरण, True Rahu/Ketu, निकटतम पातांतर व वास्तविक चंद्र अक्षांश।
- भौतिक ग्रहण समय **अयनांश बदलने से नहीं बदलता**; regression में Lahiri/Raman पर परखा गया।
- `eclipseTimeModel`: UTC, लगभग UT1, TT, Julian Day, ΔT और IANA स्थानीय समय। 2024 में America/Chicago DST व्यवहार पर जाँच।
- `eclipsePanchang`: स्थानीय तिथि/समय-क्षेत्र के अनुसार दैनिक पंचांग। `eclipseNearbyRiseSet`: निकटतम वास्तविक सूर्य/चंद्र उदय-अस्त।
- `simplifiedLunarContactExample`: माँगे हुए 318°30′, 138°30′, 134°30′, गति 60/790 कला-दिन, शर 21 कला, बिंब 32.245 कला और भूभा 92.333 कला वाला **पूर्णतः काल्पनिक गणितीय regression**, वास्तविक ग्रहण नहीं। `Rsum`, `Rdiff`, square-root guards, शून्य गति guards लागू।
- अलग `CLASSICAL_SOURCE_REGISTRY`: 16 शास्त्रीय सूत्र-परिवारों की **UNVERIFIED** स्थिति, बगैर आधार दूसरे सूत्र को ग्रंथ के नाम से प्रकाशित नहीं करता।

**अपनी सीमा:** Astronomy Engine के API से वैश्विक **hybrid** प्रकार का पृथक लेबल नहीं मिलता। NASA के hybrid को गलत आत्मविश्वास से सही वर्गीकृत नहीं दिखाया जाता।

## 3. स्वतंत्र NASA 50 ग्रहण सत्यापन

दोनों **प्राथमिक** संदर्भ (2001–2100 NASA GSFC, Fred Espenak):

- https://eclipse.gsfc.nasa.gov/LEcat5/LE2001-2100.html
- https://eclipse.gsfc.nasa.gov/SEcat5/SE2001-2100.html

संदर्भ समय तालिकाओं में **TD/TT** है; संदर्भ की ΔT सेकंड राशि घटाकर लगभग UT1 समय बनाया और Astronomy Engine के UTC≈UT1 पीक से तुलना की। इस कारण अंतर को पूर्ण UT1/UTC सत्य नहीं बताया गया है।

| वर्ग | स्वतंत्र संदर्भ | वही घटना | प्रकार भी मेल | अधिकतम greatest-time अंतर |
|---|---:|---:|---:|---:|
| पूर्ण चंद्र | 10 | 10 | 10 | 3.643 सेकंड |
| आंशिक चंद्र | 10 | 10 | 10 | 5.751 सेकंड |
| उपच्छाया चंद्र | 5 | 5 | 5 | 14.668 सेकंड |
| पूर्ण सूर्य | 10 | 10 | 10 | 4.495 सेकंड |
| वलयाकार सूर्य | 10 | 10 | **9** | 2.634 सेकंड |
| आंशिक सूर्य | 5 | 5 | 5 | 1.808 सेकंड |
| **कुल** | **50** | **50** | **49** | **14.668 सेकंड** |

50 पृथक् तिथियों की सूची और अधिकतम सेकंड सहित पूर्ण मैट्रिक्स `validation/nasaEclipseReference.ts` तथा `validation/nasaEclipseAuditResults.json` में उपलब्ध है; जाँच script `validation/nasaEclipseAudit.ts`। यह **NASA 50 के greatest-time** की तुलना है, 50×सभी-कॉन्टैक्ट की तुलना नहीं।

**सचेत सीमा:** NASA 29 अप्रैल 2014 को एक non-central annular eclipse (`09539`, NASA `A-`) कहता है, लेकिन Astronomy Engine उसे partial बताता है। वास्तविक greatest-time का अंतर मात्र **0.580 सेकंड** है; **प्रकार-अंतर अब भी शेष** है। इसे छिपाकर 50/50 वर्गीकरण घोषित नहीं किया गया। NASA द्वारा hybrid कहे जाने वाले ग्रहण भी वर्तमान API में स्वतंत्र पहचान की सीमा हैं।

## 4. वास्तविक संपर्क समय का स्वतंत्र परीक्षण

NASA तथा US Naval Observatory के **पृथक प्रकाशित contact tables** उपयोग किए गए:

1. चंद्र, **3 मार्च 2026**, NASA संपर्क P1/U1/U2/MAX/U3/U4/P4; https://eclipse.gsfc.nasa.gov/LEplot/LEplot2001/LE2026Mar03T.pdf — **7/7**, 60 सेकंड सहनशीलता, अधिकतम वास्तविक अंतर **37.677 सेकंड**।
2. सूर्य, **8 अप्रैल 2024**, Fort Worth, Texas (32.725°N, −97.321°, ऊँचाई 100 मीटर), USNO संपर्क C1/C2/MAX/C3/C4; https://aa.usno.navy.mil/calculated/eclipse/solar?eclipse=12024&height=100&label=Fort+Worth%2C+TX&lat=32.725&lon=-97.321&submit=Get+Data — **5/5**, 15 सेकंड सहनशीलता, अधिकतम अंतर **6.219 सेकंड**।

**कुल 12/12 वास्तविक स्वतंत्र contact checks पास।** पूरे संपर्क, UTC, स्रोत और signed difference `validation/nasaUsnoEclipseContactResults.json` में हैं। USNO मान UT1, हमारा गणना समय UTC≈UT1 है। NASA के umbral shadow और ऐप के 1.02-factor diagnostic magnitude में अंतर अभी है; सभी प्रेक्षित मान एक-जैसे होने का दावा नहीं।

## 5. शास्त्रीय सूर्य सिद्धांत और ग्रहलाघव की स्थिति

- सूर्य सिद्धांत के मूल संस्करण के लिए ऐतिहासिक प्रथम-पक्ष मुद्रण/संपादित अनुवाद का ग्रंथ-सूत्र स्रोत उपलब्ध मिला: E. Burgess (1860), *Translation of the Sûrya-Siddhânta*, अध्याय IV (चंद्रग्रहण), V (सूर्यग्रहण), VI (ग्रहण छेद्यक)। सार्वजनिक पुस्तकालय सूचकांक https://www.e-rara.ch/zut/content/structure/25254708 ।
- **लेकिन** इस चरण में इन अध्यायों की सभी 16 आवश्यक गणना पंक्तियों की समीक्षित संस्करण-वार संस्कृत श्लोक, अर्थ, इकाइयाँ, खगोलीय epoch और उदाहरण के विरुद्ध पूर्ण परस्पर जाँच नहीं हो सकी। इसलिए उन्हें `UNVERIFIED` रखा, उनका अधूरा/मनगढ़ंत code नहीं बनाया।
- ग्रहलाघव के ग्रहणाधिकार के विश्वसनीय मूल संस्करण और सत्यापित सारणी उपलब्ध/परीक्षित नहीं हुई; **समस्त ग्रहलाघव सूत्र UNVERIFIED**।
- सरलीकृत chord / straight-line स्थिर गति का regression वैज्ञानिक-पाठ्य उदाहरण है, **सूर्य सिद्धांत या ग्रहलाघव से उद्धृत प्रमाणित सूत्र के रूप में दावा नहीं**।

यह निर्णय परंपरागत गणित का अनादर नहीं, बल्कि स्रोत-सत्यनिष्ठा है। पूर्ण शास्त्रीय algorithm अभी अलग कार्य है।

## 6. UI, रिपोर्ट और ऑफलाइन

एप्लिकेशन में अब **खगोल एवं पंचांग → ग्रहण अधिकार** मेनू और नौ टैब हैं:

1. आगामी ग्रहण
2. चंद्रग्रहण
3. सूर्यग्रहण
4. शास्त्रीय गणना (16× Unverified स्पष्ट)
5. आधुनिक गणना (वास्तविक दूरी/त्रिज्या/छाया)
6. ग्रहण तुलना (NASA संदर्भ)
7. दृश्यता (समय, क्षितिज, पंचांग, उदय-अस्त)
8. गणना सूत्र (इकाइयाँ/सीमाएँ)
9. परीक्षण रिपोर्ट (50 NASA वर्ग/अंतर)

एक ही `EclipseResult` डेटा को स्क्रीन तथा `window.print()` के लिए इस्तेमाल किया गया। डेस्कटॉप ब्राउज़र में PDF के लिए Print/Save as PDF रास्ता है; **Android WebView का native PDF export/Share इस चरण में अलग से परीक्षण/गारंटी नहीं किया**। मौजूदा PDF Studio की जन्मकुंडली सुविधाएँ सुरक्षित हैं; ग्रहण रिपोर्ट को उसके custom 46-page renderer में जबरन नहीं मिलाया गया।

इंजन **बिना fetch/network के** regression tests में चला। Astronomy Engine MIT-license संगत JavaScript library पहले से app के `node_modules`/production bundle में थी; Swiss Ephemeris का AGPL/professional binary या remote API नहीं जोड़ा।

## 7. समय/निर्देशांक मानक और शेष सीमाएँ

| मद | वास्तविक परिभाषा |
|---|---|
| पृथ्वी/सूर्य/चंद्र संदर्भ | `Astronomy Engine`; EQJ J2000 / EQD true equator of date vectors; ECT true ecliptic-of-date display |
| चंद्र संपर्क | geocentric Moon–Earth shadow geometry (global), UT≈UTC |
| सूर्य संपर्क | topocentric observer + Sun/Moon apparent geometry (local) |
| सायन/निरयन | ग्रहण ज्यामिति tropical; निरयन केवल राशि/नक्षत्र display |
| Rahu/Ketu | ऐप का चुना True Node, Ketu ठीक 180°; पातांतर केवल निदान |
| समय | UTC, लगभग UT1, TT, ΔT polynomial; historical UT1−UTC का exact तालिकाबद्ध सुधार उपलब्ध नहीं |
| दृश्यता | चंद्र/सूर्य की refracted altitude; sample interval ≤5min; मौसम/स्थलीय अवरोध गणना में नहीं |
| परिमाण | geometric umbra/penumbra model, Danjon multiplier = 1.02; NASA मॉडल से शेष अंतर संभव |
| तारीख-सीमा | JSON के 50 प्रमाणित NASA केस 2002–2028; पूरे इतिहास/भविष्य के लिए समान त्रुटि-सीमा प्रमाणित नहीं |

अपूर्ण: NASA के सभी 50 events के हर contact का अलग source comparison, solar hybrid वैश्विक type, सूर्य छाया-पथ की पूरी Besselian वैश्विक रूपरेखा, उच्च-सटीकता UT1 (IERS), भविष्य/प्रागैतिहासिक DeltaT uncertainty, 16 सूत्रों का प्रमाणित Surya Siddhanta/Grahalaghava implementation, सूतक के परंपरा-विशिष्ट ग्रंथ-संदर्भ, native Android PDF export और APK-on-device functional test।

## 8. प्रोजेक्ट परीक्षण और Android build परिणाम

- `npm test`: **375/375 पास, 0 असफल**। इसमें नए ग्रहण के **9** परीक्षण शामिल हैं (NASA 50; NASA/USNO 12 संपर्क; lunar, solar, अयनांश invariance, IANA, synthetic, स्रोत, offline)।
- `npm run lint` / `tsc --noEmit`: **पास**।
- `npm run build`: **पास**, EclipseAdhikarView अलग lazy-loaded chunk में बना। बड़े पुराने bundle chunk की non-blocking चेतावनी।
- `npx cap sync android`: **पास**, सात native plugins और नवीनतम offline web assets Android में समन्वित।
- `./gradlew --offline :app:assembleDebug`: **इस वातावरण में असफल**। Gradle 8.14.3 वितरण पहले से स्थापित नहीं था और नेटवर्क-अवरुद्ध URL से download नहीं हो सका। इसलिए Android Debug APK का **सफल build दावा नहीं**, न ही वास्तविक Android डिवाइस पर परीक्षण।

### Android Studio पर अगली जाँच

1. Android SDK, JDK17 और Gradle wrapper download के लिए अनुमत internet/cache सुनिश्चित करें।
2. `npm ci && npm test && npm run build && npx cap sync android` चलाएँ।
3. Android Studio में `android/` खोलें, Gradle sync/`assembleDebug` और वास्तविक डिवाइस installation करें।
4. डिवाइस का इंटरनेट **बंद** करके ग्रहण गणना चलाएँ; न्यू दिल्ली, डलास, ऐतिहासिक timezone, PDF/share, अगले ग्रहण और 2024/2026 संपर्क check करें।
5. शास्त्रीय 16 सूत्रों का मूल स्रोत-प्रमाणन और NASA 2014 annular edge case अलग सुधार कार्य के रूप में रखें।

**अंतिम निष्कर्ष:** वास्तविक आधुनिक, ऑफलाइन सूर्य/चंद्र ग्रहण इंजन और 50 NASA peak + 12 NASA/USNO contact स्वतंत्र सत्यापन **वास्तव में लागू** हुए हैं। शास्त्रीय सूर्य सिद्धांत/ग्रहलाघव का पूर्ण स्रोत-समर्थित स्वचालित इंजन, NASA के सभी संपर्कों की तुलना और Android का APK build **अभी पूरा होने का दावा नहीं** किया जाता।
