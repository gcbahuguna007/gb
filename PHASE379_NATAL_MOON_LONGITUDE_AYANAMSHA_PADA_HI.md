# Phase379 — जन्म-चंद्रमा, अयनांश और नक्षत्र/चरण की स्वतंत्र जाँच

**तारीख:** 17 नवंबर 2026  
**आधार:** Phase378, Version 1.46.58  
**नया Source:** Version 1.46.59; Android `versionCode 106`  
**कार्यसीमा:** **केवल जन्म चंद्रमा की स्थिति और उसके नक्षत्र/पाद की गणना।** विंशोत्तरी–योगिनी दशाशेष और दशा-तारीखों में कोई परिवर्तन नहीं।

## 1. कोड में सुधार

1. `src/engine/moonNakshatraPrecision.mjs` में `siderealMoonFromApparentTropical` नामक एक शुद्ध रूपांतरण जोड़ा गया। इसका इनपुट वास्तविक खगोलीय इंजन से प्राप्त **भूकेंद्रीय apparent tropical** चंद्र-देशांतर (true equinox of date), चुना हुआ **mean ayanamsha** और उस क्षण का **nutation in longitude** है। सूत्र: `normalize360(tropicalMoon − meanAyanamsha − nutationLongitude)`। यह चंद्रमा की अपनी खगोलीय स्थिति *निकालने वाला इंजन नहीं* है।
2. `src/engine/astronomy.ts` में `calculateVedicPlanets` का जन्म-चंद्रमा तथा `getSiderealMoonLongitude` का सहायक-पथ **उसी** रूपांतरण को इस्तेमाल करते हैं, ताकि दोनों की गणना अलग न हो जाए। सामान्य ग्रहों, भावों, दशाओं और सूर्योदय के सूत्र अपरिवर्तित हैं।
3. `getSiderealMoonLongitude` के सार्वजनिक TypeScript प्रकार में `Lahiri`, `Raman`, generic `KP`, `KP_Old`, `KP_New` सभी उपलब्ध हैं। Generic KP को Swiss KP Old/New का पर्याय नहीं बनाया गया।
4. पहले नक्षत्र-संधि से 1 कला (arcminute) के भीतर चेतावनी थी; अब **चरण/पाद की 108 सीमाओं** के पास भी अलग चेतावनी है। यदि नक्षत्र-संधि चेतावनी पहले से हो, तो दोहराव नहीं। 1 कला **manual-review threshold** है, खगोलीय त्रुटि की गारंटी नहीं।
5. Phase374 का पुराना संरचना-आधारित परीक्षण नई साझा रूपांतरण लाइन के अनुरूप किया गया; पहले का स्वतंत्र Swiss परीक्षण सुरक्षित है।

## 2. स्वतंत्र Swiss Ephemeris/Moshier जाँच

**संदर्भ स्रोत:** PySwissEph **2.10.03**, Moshier internal ephemeris, चुने हुए Swiss sidereal modes। ऐप का `astronomy-engine` इसमें शामिल/आयात नहीं हुआ।

| जाँच | निष्पादित परिणाम | अर्थ/सीमा |
| --- | --- | --- |
| 12 UTC जन्म-क्षण × 4 ayanamsha = 48 | **48/48 सफल; अंतर 0.01 arcsecond से कम** | Swiss tropical Moon + Swiss nutation, और ऐप के वास्तविक mean-ayanamsha coefficients से sidereal रूपांतरण; **ऐप के Moon ephemeris का प्रत्यक्ष मिलान नहीं** |
| 108 पाद/चरण संधियों का स्वतंत्र Swiss समय | **108/108 सीमाएँ; 216/216 ±30 सेकंड संदर्भ** | 27 नक्षत्र-संधियाँ और शेष चरण-संधियाँ; नक्षत्र व पाद सही, जोखिम-सूचक का अलग व्यवहार सही |
| Python `zoneinfo` के 8 स्थानीय जन्म-समय | **8/8 resolved/candidate जाँच सही** | ऐतिहासिक कोलकाता LMT, भारत, नेपाल, लंदन, सिडनी, Chatham और न्यूयॉर्क DST fold; ambiguous समय में स्वतः कोई UTC नहीं चुना |
| न्यूयॉर्क spring DST gap | **स्वतः अस्वीकृत** | अनुपस्थित स्थानीय समय पर चंद्र-स्थिति नहीं गढ़ी गई |
| 0°, 360°, ऋणात्मक और बहु-परिक्रमा कोण | **सफल** | नक्षत्र 1–27 तथा चरण 1–4 से बाहर नहीं |

**स्वतंत्र fixture-files:**
- `validation/phase379SwissApparentMoonReference.json` (12×4 frame + 8 birth moments)
- `validation/phase379SwissMoonBoundaryReference.json` (108 पाद संधियाँ, 216 अलग जन्म-क्षण)
- पुनरुत्पादन: `python validation/generatePhase379SwissApparentMoonReference.py` तथा `python validation/generatePhase379SwissMoonBoundaryReference.py`।

### दस्तावेज़ीकरण का अत्यंत महत्वपूर्ण अंतर

48 Swiss परीक्षणों में **वास्तविक ऐप के ग्रह-गणना इंजन द्वारा चंद्रमा का tropical longitude नहीं निकाला गया**। Swiss tropical input के साथ ऐप के आयनांश coefficients और रूपांतरण की जाँच की गई है। इसलिए 48/48 पास होने को *वास्तविक Astronomy Engine Moon-vs-Swiss parity* के रूप में **नहीं** पढ़ना चाहिए। ऐप-इंजन से स्वतंत्र रूप से चंद्रमा की अधिकतम त्रुटि अभी अज्ञात है; पूर्व के archived comparisons नवीन रनटाइम प्रमाण नहीं हैं।

## 3. सीधे ऐप के Moon इंजन का परीक्षण — तैयार पर अभी NOT RUN

`src/tests/phase379SwissMoonAppDirectRuntime.test.ts` बनाया गया है। यह वास्तविक `calculateVedicPlanets(...)` और `getSiderealMoonLongitude(...)` चलाकर:

- 12 UTC क्षण × 4 modes = **48 actual app/Swiss चंद्र-देशांतर** जाँचेगा;
- कुंडली बनाम पंचांग चंद्र-मान की समानता देखेगा;
- अलग ephemerides के लिए **2 arcminute QA threshold** लगाएगा (यह वादा या स्वीकृत वास्तविक त्रुटि नहीं);
- नक्षत्र-संधि के बहुत समीप सही तरीके से जोखिम को अलग रखेगा।

**रन स्थिति:** **NOT RUN**। वर्तमान वातावरण में ऐप की npm dependencies (`astronomy-engine`, `tsx` आदि) स्थापित नहीं हैं; Node 22.16 है, जबकि परियोजना को Node >=24.12 चाहिए। पूर्ण `tsc --noEmit`, npm suite, app build और Android APK भी **NOT RUN**।

उचित इंटरनेट/Node वातावरण में:

```powershell
npm ci
node --import tsx --test src/tests/phase379SwissMoonAppDirectRuntime.test.ts
npm run lint
npm test
npm run build
```

यदि प्रत्यक्ष परीक्षण fail हो तो सीमाएँ ढीली करने के बजाय खगोलीय frame/ephemeris discrepancy का विश्लेषण आवश्यक है।

## 4. उपलब्ध QA

- Source-only `.mjs`: **1,718/1,718 PASS**, fail 0। इनमें Phase379 के 8 नए परीक्षण हैं।
- उपलब्ध वैश्विक TypeScript 5.8.3 parser से `.ts/.tsx/.mts` की **829 फाइलें**, **0 syntax errors**। यह semantic TS typecheck नहीं।
- Full Source + Updates Only ZIP के प्रत्येक सदस्य का **CRC और SHA256 Phase379 worktree से मिलाया गया: PASS**; विवरण `/mnt/data/phase379_package_verification.json` में सुरक्षित है।

## 5. अगला चरण — अभी नहीं किया

**Phase380:** चुने गए जन्म-चंद्रमा/नक्षत्र से **विंशोत्तरी एवं योगिनी जन्म-दशाशेष** का पृथक सूत्र और सीमा-परीक्षण। दशा तारीखें फिर भी Phase381 के लिए अलग रहेंगी। **Phase379 में वर्षमान 365.2425 दिन/वर्ष और दशा-सूत्र नहीं बदले गए हैं।**
