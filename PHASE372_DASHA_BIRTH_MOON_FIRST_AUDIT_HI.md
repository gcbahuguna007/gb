# Phase372 — जन्म-चंद्रमा → नक्षत्र → विंशोत्तरी/योगिनी दशाशेष : प्रथम चरण

**आधार:** Phase371 Full Source ZIP। **क्षेत्र:** दशा जन्मांश की पुष्टि और एक सीमांत त्रुटि का सुधार।

## 1. गणना प्रवाह की जाँच

- जन्म-तारीख, समय और स्थान से IANA/fixed-offset नियमों के अनुसार UTC जन्म-क्षण `astroTimeResolution.ts` से निकलता है। DST के अस्पष्ट या अस्तित्वहीन स्थानीय समय को बिना अनुमान के अस्वीकार करने की व्यवस्था उपलब्ध है।
- `astronomy.ts → calculateVedicPlanets` जन्म-क्षण का geocentric Moon तथा चुना हुआ अयनांश निकालता है। प्रयोक्ता के जन्म-कुंडली वाले `moon.longitude` को ही `KundliManagerView.tsx` विंशोत्तरी व योगिनी, दोनों के लिए देता है।
- **नक्षत्र क्रमांक:** `floor(normalize(moon.longitude) ÷ (360/27))`, 0 से 26।
- **नक्षत्र में भुक्त अंश:** `(चंद्र-निरयण देशांतर − नक्षत्र का आरंभिक देशांतर) ÷ 13°20′`।
- **दशाशेष:** `(1 − भुक्त-अंश) × संबंधित महादशा की पूर्ण वर्षावधि`।
- **विंशोत्तरी:** अश्विनी से केतु, शुक्र, सूर्य, चंद्र, मंगल, राहु, गुरु, शनि, बुध; 7+20+6+10+7+18+16+19+17 = 120 वर्ष।
- **योगिनी:** मंगला 1, पिंगला 2, धन्या 3, भ्रामरी 4, भद्रिका 5, उल्का 6, सिद्धा 7, संकटा 8; कुल 36 वर्ष; जन्म योगिनी का index `(nakshatraIndex + 3) mod 8`।

## 2. वास्तविक दोष और सुधार

`src/engine/dashaEngine.ts → nakshatraAt` पहले 360° के लगभग बराबर चंद्र-देशांतर को rounding के बाद `position=27` पर पहुँचा देता था, लेकिन `index` को 26 पर clamp करके **रेवती का शून्य दशाशेष** देता था। ठीक 360° पर फिर 0° केतु/भ्रामरी शुरू होता था: दो नजदीकी संख्याओं पर विरोधाभासी परिणाम।

अब उसी floating-point tolerance की स्थिति में index 0 और elapsedFraction 0 मिलता है; विंशोत्तरी का केतु 7 वर्ष और योगिनी की भ्रामरी 4 वर्ष पूर्ण रूप से शुरू होती है। बहुत सूक्ष्म boundary snap है; इसे सामान्य जन्म-सटीकता की जगह नहीं समझें। **बाकी सभी 27 नक्षत्रों का क्रम नहीं बदला।**

## 3. स्वतंत्र जाँच

- `validation/generatePhase372DashaMoonReferences.py` से **Swiss Ephemeris/PySwissEph (Moshier fallback, Lahiri sidereal)** पर 10 UTC जन्म-क्षणों के चंद्र-देशांतर निकाले गए। इन्हें स्थानीय दशा गणना के स्वामी और दशाशेष सूत्र पर अलग से मिलाया। यह **दशा-गणित की स्वतंत्र जाँच** है, ऐप के Astronomy Engine की Swiss से पूर्ण खगोलीय बराबरी का दावा नहीं।
- `validation/phase372SwissMoonDashaBirthReference.json` में उपयोग किए गए 10 मूल अंकीय संदर्भ हैं।
- `src/tests/phase372DashaBirthMoonBoundarySwiss.test.mjs`: 6 नए runtime tests (27 नक्षत्र, भरणी-अर्ध उदाहरण, 360° boundary, 10 स्वतंत्र चंद्र-संदर्भ, अमान्य input, समान चंद्र भुक्त-अंश)। ये tests स्रोत के वास्तविक TS function bodies को चलाते हैं, नकली पुनर्लिखित दशा-सूत्र को नहीं।
- उपलब्ध `.mjs` suite **1603 PASS, 0 FAIL**; TS/TSX parse **774 files, 0 syntax errors**; backup और ZIP archive runtime PASS।

## 4. क्या **अभी तक प्रमाणित नहीं** है

1. **खगोलीय चंद्रमा:** एप्लिकेशन का Astronomy Engine geocentric Moon, Swiss Ephemeris के निरयण Moon, चुने हुए Lahiri/Raman/KP अयनांश तथा historical birth time का अलग-अलग तिथि-आधारित बेंचमार्क अभी बाकी है। इनके कुछ छोटे अंतर नक्षत्र की सीमा पर बहुत प्रभावकारी हो सकते हैं।
2. **दशा तारीखें:** वर्तमान engine की वर्ष-परिभाषा `365.2425 दिन` है। `365.25` से 20 वर्ष में 0.15 दिन (~3 घंटा 36 मिनट) और `360` से 20 वर्ष में 104.85 दिन अंतर होगा। इसलिए reference calculator में एक ही जन्म-विवरण से भिन्न तारीख आ सकती है। दूसरे software की convention, timezone और अयनांश स्पष्ट किए बिना 100% exact date दावा न करें।
3. **जन्म दशाशेष वर्ष/माह/दिन:** UI में रूपांतरण rounded है; आंतरिक दशाशेष fractional years से निकाला जाता है। आगे तारीख व प्रदर्शित दशाशेष के बीच स्वतंत्र मिलान अपेक्षित है।
4. **सूर्योदय/इष्टकाल:** अलग अगले चरण में वास्तविक स्थानीय sunrise और preceding sunrise, elevation/refraction, DST, ध्रुवीय स्थितियाँ तथा fallback की जाँच होगी। पंचांग code में अभी ऐसे fallback मौजूद हैं जिनका astronomical verification जरूरी है; इस चरण में उन्हें बदला नहीं।
5. Node24, npm dependencies, licensed font preparation और Android SDK के बिना वास्तविक Vite production build / APK / Android-device QA अभी संभव नहीं हुआ।

## 5. अगले छोटे चरण

- **Phase373:** दशा तारीखों की पूर्ण स्वतंत्र boundary, महा/अंतर/प्रत्यंतर chain तथा 360/365.2425/365.25 वर्षमान की तुलना; स्पष्ट नीति चुनकर परीक्षण।
- **Phase374:** चंद्र ephemeris vs स्वतंत्र Swiss birth-longitude reference, अलग स्थान, अयनांश तथा DST/ऐतिहासिक तारीखें।
- **Phase375:** वास्तविक सूर्योदय/पूर्व सूर्योदय और इष्टकाल (घटी–पल–विपल) की अलग जाँच/सुधार; झूठे 6:00 AM fallback का निषेध।

## स्रोत-पठन

- [JyotiPy: Vimshottari विधि, वर्षमान का अंतर](https://jyotipy.readthedocs.io/en/latest/api/dasha.html)
- [Panchang Guru: दशाशेष एवं अंतर/प्रत्यंतर की समय-विभाजन विधि](https://www.panchangguru.com/calculators/vimshottari-dasha)
- [Astronomy Engine: GeoVector / rise-set क्षमताएँ](https://github.com/cosinekitty/astronomy)

**निष्कर्ष:** प्रथम चरण में वास्तविक नक्षत्र boundary दोष सुधारा और मूल गणनापथ की स्थिरता की जाँच हुई। इसे संपूर्ण ज्योतिषीय/खगोलीय अचूकता का प्रमाण न माना जाए।
