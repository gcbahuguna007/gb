# Phase391 — अरुण, वरुण, यम और उपग्रहों की गणना: विधि-स्पष्टता एवं गणित-सुधार

**आधार:** Phase390 (1.46.70) → Phase391 (1.46.71)  
**दिनांक:** 17 नवंबर 2026

## 1. बाह्य ग्रह: अरुण, वरुण और यम

- तीनों की भूकेंद्रीय, apparent ecliptic-of-date स्थिति पूर्व Astronomy Engine के GeoVector/Ecliptic से ली जाती है; चयनित Lahiri/Raman/KP अयनांश में mean + nutation correction घटाकर निरयन अंश मिलता है।
- गति के लिए ±0.005 दिन केंद्रीय अंतर और 360° की सीमा पार करने पर wrap correction कायम रखा गया।
- `pyswisseph` 2.10.03 (Moshier backend; Lahiri) से 1980, 2000, 2010, 2026 के 12 स्वतंत्र reference values तैयार किए: `validation/phase391SwissOuterPlanetReference.json`। ये **संदर्भ डेटा हैं, ऐप इंजन की तुलना पास होने का प्रमाण नहीं।**
- वास्तविक Node `astronomy-engine` निर्भरता स्थापित होने पर ये मान `src/tests/phase391OuterPlanetSwissReference.test.ts` में तुलना के लिए उपयोग होंगे। अभी यह रनटाइम परीक्षण लंबित है; इसलिए ग्रहांश को Swiss से पूर्णत: प्रमाणित कहना गलत होगा।

## 2. सूर्य से बनने वाले पाँच गणितीय उपग्रह

- धूम = निरयन सूर्य + 133°20′; व्यतीपात = 360° − धूम; परिवेष = व्यतीपात + 180°; इन्द्रचाप = 360° − परिवेष; उपकेतु = इन्द्रचाप + 16°40′ (mod 360)।
- सूत्र का अलग pure गणित मॉड्यूल `lagnaExtrasMath.ts` बनाया गया और 0°/360° की सीमाओं सहित जाँच की। उपकेतु + 30° = सूर्य invariant रखा।
- **सुधार:** सूर्य के पुराने cached `natalPlanets` मान पर निर्भर नहीं; जन्म UTC और चयनित अयनांश से सूर्य की स्थिति नए सिरे से निकालते हैं। मुख्य कुंडली के सूर्य और नए सूर्य में 0.05° से अधिक अंतर मिले तो स्पष्ट चेतावनी।

## 3. गुलिक, काल, मृत्यु, यमघण्टक, अर्धप्रहर और मांदी

- पराशरी पद्धति: वास्तविक सूर्योदय-सूर्यास्त से दिन व रात्रि के आठ बराबर खंड; दिन का पहला स्वामी वारेश, रात्रि का पहला स्वामी पाँचवें वार का स्वामी; आठवाँ खंड स्वामिरहित। समय के आरंभ पर निरयन उदित लग्न निकाला जाता है।
- **नया मांदी विकल्प (डिफ़ॉल्ट नए उपयोगकर्ता):** फलदीपिका XXV.2 की सूर्य से शनिवार तक दिन 26/22/18/14/10/6/2 घटी और रात्रि 10/6/2/26/22/18/14 घटी; 30 घटी के आधार से **वास्तविक** दिनमान/रात्रिमान में अनुपातित।
- पूर्व विकल्प `start/middle/end` बनाए गए हैं; पुराने उपयोगकर्ताओं का सेव `middle` विकल्प स्वयं नहीं बदलेगा। यह किसी एक परंपरा का दूसरे के स्थान पर गोपनीय प्रतिस्थापन नहीं है।
- **नया सूर्योदय मानक:** हिंदू सूर्योदय (सूर्य केंद्र, 0° वास्तविक ऊँचाई, बिना अपवर्तन) डिफ़ॉल्ट और दृश्य सूर्योदय (ऊपरी किनारा व मानक अपवर्तन) वैकल्पिक। हिन्दू विकल्प ऐप के इष्टकाल नियम से एकसमान है।
- जन्मस्थान का टाइमज़ोन अथवा मान्य UTC offset उपलब्ध न हो तो कभी चुपचाप UTC दिन न मानें। उच्च अक्षांश पर दिन/रात्रि सीमा न हो तो संबंधित उपग्रह नहीं निकालेंगे।
- सूर्योदय के निकट पूर्व 86.4 मिलीसेकंड के lookahead को 1 मिलीसेकंड किया। कोई एक समय-बिंदु विफल हो तो उस परिवार के आंशिक गलत स्थान प्रदर्शित नहीं होंगे।

## 4. प्रत्यक्ष यूज़र दृश्य

- D1 लग्न/परंपरागत लग्न के नीचे `अतिरिक्त ग्रह/उपग्रह के अंश एवं प्रयुक्त गणना-विधि देखें` खोलने पर प्रत्येक अतिरिक्त बिंदु का राशि-नाम, अंश, भाव, वक्री/मार्गी (जहाँ लागू हो) और गणना आधार दिखेगा।
- यह केवल वैकल्पिक D1 overlay है। नवग्रह, दशा, षोडशवर्ग, षड्बल/भावबल/अष्टकवर्ग तथा फलित की मूल गणनाओं में इनको मिलाया नहीं गया।

## 5. वर्तमान परीक्षण स्थिति

- `phase391UpagrahaAccuracy.test.mjs`: 5/5 पास (सूर्य सूत्र, सभी वार/खंड, फलदीपिका घटी, वैकल्पिक विधि, परिवर्तनीय दिन/रात्रि अवधि)।
- `phase391Preferences.test.mjs`: 4/4 पास (डिफ़ॉल्ट, पुराने विकल्प की संगतता, अवैध सेटिंग सुरक्षा, UI source wiring)।
- `phase390CacheCleanup.test.mjs`: 7/7 पास। **कुल निष्पादित 16/16।**
- संशोधित छह TS/TSX मॉड्यूलों में TypeScript `transpileModule` parse errors 0। यह semantic typecheck नहीं है।
- **अभी नहीं चल सके:** स्वतंत्र Swiss-reference बनाम पूर्ण ऐप `astronomy-engine` वास्तविक अंक-मिलान; सूर्योदय/लग्न का Swiss रीयल-टाइम मिलान; full npm install/tsc/build; Android APK और मोबाइल UI परीक्षण। प्रोजेक्ट Node 24 एवं npm dependencies अनुपस्थित हैं। इनको अभी सटीकता प्रमाणन **लंबित** माना जाए।

## 6. वेब ग्रंथ/तकनीकी स्रोत

- बृहत्पाराशरहोराशास्त्र 3.66–70 — https://www.siva.sh/brihat-parashara-hora-shastra/3/66-70
- फलदीपिका अध्याय 25 — https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation/d/doc1621597.html
- Astronomy Engine documentation — https://github.com/cosinekitty/astronomy/blob/master/source/js/README.md
- Swiss Ephemeris reference docs — https://www.astro.com/swisseph/swisseph.htm

## 7. परिवर्तन की फ़ाइलें
- `src/engine/lagnaExtrasMath.ts`
- `src/engine/lagnaExtrasEngine.ts`
- `src/engine/lagnaExtrasPreferences.ts`
- `src/components/LagnaExtrasSettings.tsx`
- `src/components/KundliManagerView.tsx`
- `src/tests/phase391UpagrahaAccuracy.test.mjs`
- `src/tests/phase391Preferences.test.mjs`
- `src/tests/phase391OuterPlanetSwissReference.test.ts`
- `validation/phase391SwissOuterPlanetReference.json`
- `package.json`
- `package-lock.json`
