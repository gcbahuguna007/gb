# Phase 453 — PanchangDateSearchEngine: संयुक्त तिथि खोज

**आधार स्रोत:** Phase 452 (`1.48.105`)। **स्थिति:** स्रोत बदलाव पूर्ण, लक्ष्यित यूनिट/स्रोत परीक्षण पास; पूर्ण ऐप/Android रिलीज अभी अप्रमाणित।

## उद्देश्य और मुख्य नियम

- उपयोगकर्ता केवल ज्ञात विवरण दर्ज करे; अन्य विवरण `''`/अज्ञात बने रहें। अज्ञात फ़ील्ड कोई खोज-शर्त नहीं बनती।
- **सौर और चन्द्र गणना अलग:** प्रत्येक संभावित अंग्रेज़ी दिन के लिए मौजूदा `calculateDailyPanchang()` से तथ्य लेकर `SolarCalendarEngine`, `LunarCalendarEngine` और `SamvatResolver` से अलग प्रमाण जाँचे जाते हैं।
- निष्क्रिय टैब के छिपे हुए पुराने मान नए टैब की खोज में शर्त नहीं बनते।
- समस्त भरी हुई शर्तों का **एक साथ** मिलान: विक्रम संवत्, सौर मास, प्रविष्टे/गते, चन्द्र मास, पक्ष, तिथि, वार, स्थान और समय।
- अज्ञात पद्धति हो और उस पद्धति से संबंधित कोई ज्ञात खोज-शर्त हो, तो सभी समर्थित परंपराएँ जाँचें (4 क्षेत्रीय सौर, 2 चन्द्र, 4 संवत् रूप—चैत्रादि, कार्तिकादि और पंजाबी चेत/बैसाख)।
- जब परंपरा संबंधित खोज-शर्त में आवश्यक न हो, केवल उपयोगकर्ता को विवरण दिखाने के लिए चुना गया ऐप-आधारित मॉडल **स्पष्ट रूप से प्रदर्शन हेतु** बताया जाता है, इसे उपयोगकर्ता के भरे डेटा या खोज-शर्त का दर्जा नहीं दिया जाता।
- यदि अंग्रेज़ी तारीख दी हो तो उसी की जाँच; यदि केवल संवत् ज्ञात हो तो उससे दो अंग्रेज़ी वर्ष **उम्मीदवार सीमा** बनती है, परिणाम नहीं। दोनों अज्ञात हों तो अंग्रेज़ी वर्ष-सीमा आवश्यक: वर्तमान वर्ष का चुपचाप अनुमान नहीं। अधिकतम दो वर्ष/खोज।
- **तीन समय आधार:** सूर्योदय तिथि, सूर्योदय से अगले सूर्योदय तक व्याप्त तिथि, और HH:mm निश्चित स्थानीय समय। तीसरी पद्धति IANA timezone से सटीक UTC क्षण खोजती है; DST में गायब समय के लिए परिणाम नहीं, दोहराए गए समय के लिए दोनों वास्तविक UTC क्षण जाँचे जाते हैं।
- एक से अधिक मिलती तारीखें और परंपराओं के अलग परिणाम **सभी** लौटते हैं। `result.id` में तारीख, प्रयुक्त परंपरा और समय-क्षण शामिल हैं।
- हर परिणाम पर **पूरा CalendarProfile**, चुनी गणना-पद्धति के प्रदर्शन-मात्र स्पष्टीकरण, तिथि की UTC सीमाएँ और केवल ज्ञात फ़ील्डों के मिलान का रिकॉर्ड दिखाई देता है।
- कोई मेल न होने पर गलत शर्तों की गणना-आधारित सारणी और अनुपलब्ध खगोलीय जानकारी का अलग संदेश। अधूरी गणना को शून्य परिणाम के समान नहीं माना जाता।

## नई गणना प्रणाली

`src/components/PanchangDateFinder.tsx` → `src/engine/panchangDateFinder.worker.ts` → **`src/engine/panchangDateSearchEngine.ts`** (खोज-सीमा, परंपरा-उम्मीदवार, UTC स्थानीय समय, बहु-परिणाम, मिलान-विवरण/असंगति-कारण)।

Worker केवल निम्न पुराने वास्तविक कार्यों का पुनः उपयोग करता है:
`calculateDailyPanchang`, `getMoonSunDifference`, `findTithiCrossing`, `calculateLunarMonthDetails`, `findSolarIngress`, `getSiderealSunLongitude`, `resolveSolarCalendarDay`, `resolveLunarCalendarDay`, `resolveSamvat`। नई dependency नहीं।

**सत्यापन मानक:** केवल उसी स्थानीय `astronomy-engine` मॉडल के आंतरिक गणना-प्रमाण। यह Swiss/JPL ephemeris से स्वतंत्र प्रमाणन नहीं है; मॉडल की खगोलीय समय-शुद्धता की अपनी सीमाएँ हैं।

## बदली/नई फाइलें — केवल 6

| प्रकार | फाइल | प्रयोजन |
|---|---|---|
| नई | `src/engine/panchangDateSearchEngine.ts` | पूरी शर्त-आधारित SearchEngine और स्पष्ट अज्ञात-फ़ील्ड नियम |
| संशोधित | `src/engine/panchangDateFinder.worker.ts` | पुनः उपयोग, IANA DST, 4/2/4 पद्धति जाँच, सभी परिणाम, स्पष्ट अनुपलब्ध प्रमाण |
| संशोधित | `src/components/PanchangDateFinder.tsx` | अज्ञात विकल्प, स्थानीय समय, प्रोफाइल, मिलान-विवरण, अनेक परिणाम, कारण |
| नई | `src/tests/phase453PanchangDateSearchEngine.test.mjs` | 11 नए केस; अन्य 49 पुराने केस भी पास |
| नई | `PHASE453_PANCHANG_DATE_SEARCH_REPORT_HI.md` | यह रिपोर्ट |
| नई | `VERIFY_PHASE453_WINDOWS.cmd` | Windows पर लक्षित टेस्ट/TypeScript/build पुनः जाँच |

**अपरिवर्तित:** `astronomy.ts`, `solarCalendarEngine.ts`, `lunarCalendarEngine.ts`, `samvatResolver.ts`, `calendarProfile.ts`, `panchangDateFinderEngine.ts`, `App.tsx`, `DailyPanchangView.tsx`, `ToolsView.tsx`, जन्मकुंडली, विंशोत्तरी दशा, दशा इंजन, फलित, PDF, Android, package और lockfile।

## परीक्षण का वास्तविक रिकॉर्ड

```text
node --experimental-strip-types --test \
 src/tests/phase449PanchangDateFinder.test.mjs \
 src/tests/phase450PanchangFinderRiskRegister.test.mjs \
 src/tests/phase451PanchangIndependentGuards.test.mjs \
 src/tests/phase452RealCalendarEngines.test.mjs \
 src/tests/phase453PanchangDateSearchEngine.test.mjs
=> 60 tests, 60 pass, 0 fail
```

- नए केस: निष्क्रिय टैब की छिपी शर्तें हटाना, खाली फ़ील्ड/वर्ष सीमा, अमान्य वर्ष और अंक, अज्ञात पद्धतियों का विस्तार, Asia/Kolkata का निश्चित UTC, New York DST gap/fold, सूर्योदय बनाम अंतर-दिवसीय तिथि, शर्त-विरोध का कारण, गणना-प्रोफाइल और स्वतंत्रता, निश्चित समय की तिथि-संक्रमण सीमा।
- नए TS/TSX source parsing: त्रुटि नहीं। लक्षित TypeScript जाँच में पहली बार पाई `PanchangDateSearchCriteria` की type incompatibility ठीक की गई; अन्य diagnostics निर्भरता के अभाव और `astronomy.ts` की पुरानी `effectiveTzOffset` typing से संबंधित हैं।
- `tsc -p tsconfig.json --noEmit` — **अवरुद्ध**: प्रोजेक्ट में `vite/client` प्रकार और स्थानीय `node_modules` नहीं हैं।
- `npm run build` — **अवरुद्ध**: पुराने prebuild font guard के 9/9 assets उपलब्ध नहीं।
- वास्तविक Browser Worker/Android APK/फोन पर Back/UI/पूर्ण offline integration — **इस चरण में प्रमाणित नहीं**।

## खुले जोखिम

1. अज्ञात तीनों परंपराओं के एक साथ विस्तार में एक दिन के 32 प्रोफाइल सम्भव; दो वर्ष की खोज मोबाइल पर भारी हो सकती है। Worker छोटे बैच और Cancel/Back cancellation का इस्तेमाल करता है; वास्तविक फोन पर latency/heap का मापन बाकी है। सभी परिणाम जानबूझकर बनाए रखे जाते हैं, truncate नहीं किए जाते।
2. `astronomy-engine` के source-model बनाम Swiss/JPL/प्रकाशित क्षेत्रीय पंचांग के स्वतंत्र numeric comparisons चाहिए।
3. पंजाबी चेत/बैसाख वर्षारम्भ और अन्य क्षेत्रीय पद्धतियाँ परंपरागत व्याख्या पर निर्भर हो सकती हैं; गणना प्रोफाइल स्पष्ट रखना होगा।
4. DST में ऐतिहासिक IANA timezone database की गुणवत्ता runtime की Intl/ICU डाटाबेस पर निर्भर है।
5. संतुलित Release Gate: Node 24.12+, `npm ci`, 9 सत्यापित फॉन्ट assets, `npm run lint`, `npm run build`, Android APK तथा वास्तविक UI परीक्षण।

**कोई जनम-कुंडली, दशा, फलित, PDF या अन्य स्वतंत्र मॉड्यूल गणना संशोधित नहीं।**
