# Phase 449 — दैनिक पंचांग में स्वतंत्र "खोजक" (स्रोत परिवर्तन एवं परीक्षण रिपोर्ट)

## आधार एवं सीमा
- मूल आधार: JGB_Phase448_Vimshottari_Reference_Full_Source.zip
- मौजूदा दैनिक पंचांग के पाँच-बटन header action strip में **दिनाङ्क** बटन हटाकर **खोजक** बटन लगाया गया।
- खोजक पर एक अलग nested screen, चार खोज-विधियाँ, स्थान चयन और Back behavior मिला।
- मौजूदा मासिक पंचांग, दिन विवरण, टूल सूची, जन्मकुंडली, विंशोत्तरी संदर्भ सारणी, फलित, PDF, route, config, dependency और Android स्रोत नहीं बदले।
- package.json, package-lock.json एवं app version अपरिवर्तित।

## चार विधियाँ
1. अंग्रेज़ी तारीख (हिंदी/अंग्रेज़ी अंक, DD/MM/YYYY अथवा YYYY-MM-DD) से मौजूदा पूरा दैनिक पंचांग सीधे खोलना।
2. सौर मास और प्रविष्टे/गते (चार क्षेत्रीय सौर दिन-पद्धतियों सहित) से अंग्रेज़ी तारीख ढूँढना।
3. चन्द्र मास, अमान्त/पूर्णिमान्त, अधिक/क्षय/साधारण मास, पक्ष और उदयकालीन तिथि से अंग्रेज़ी तारीख ढूँढना।
4. अधूरी ज्ञात जानकारी से संयुक्त खोज; खाली इनपुट को अज्ञात माना जाता है।

विक्रम संवत् का चैत्रादि/कार्तिकादि विकल्प, वार, स्थान एवं IANA समयक्षेत्र, और वैकल्पिक अंग्रेज़ी वर्ष-सीमा भी उपलब्ध है।

## गणना का सच एवं सीमाएँ
- सभी परिणाम `src/engine/astronomy.ts` के मौजूदा `calculateDailyPanchang` से स्थानीय गणना करके प्राप्त होते हैं। कोई फिक्स्ड तारीखें या नेटवर्क उत्तर नहीं हैं।
- UI Worker में तारीखों को खोजता है। Worker उपलब्ध न हो, पद्धति के data fields न हों अथवा स्थानीय सूर्योदय न मिले, तो तारीख अनुमान से नहीं जोड़ी जाती; गणना अनुपलब्ध/आंशिक होने का संदेश दिखता है।
- चन्द्र पक्ष/तिथि मिलान **सूर्योदय के समय चालू तिथि** पर है। दिन के भीतर केवल क्षय होकर आई तिथि स्वतंत्र परिणाम के रूप में अभी नहीं मिलती।
- वर्ष सीमा खाली: विक्रम संवत् हो तो उसके पास के दो उम्मीदवार Gregorian वर्ष, अन्यथा वर्तमान दिखाई जा रही calendar year। ये उम्मीदवार **खोज सीमा** हैं, स्वयं पंचांग परिणाम नहीं। UI में यह नियम दिखाया गया है।
- प्रत्यक्ष खोज वर्ष 1900–2100 तक; भारी खोज सीमित रखने के लिए अधिकतम दो लगातार अंग्रेज़ी वर्ष प्रति खोज।
- खोज का Worker 5 दिन प्रति बैच गणना करता है; खोज प्रगति, रोकने का विकल्प एवं स्थान परिवर्तन पर पुरानी खोज रद्द होती है।
- एक स्थान के परिणाम दूसरे स्थान पर स्वतः मान्य नहीं रखे जाते।
- Astronomy library/ephemeris के स्वतंत्र external cross-check, एवं वास्तविक मोबाइल hardware Back/ऑफलाइन APK validation अभी शेष हैं।

## बदली गई फाइलें (मूल Phase 448 स्रोत से कुल 7)

### संशोधित (3)
1. `src/components/DailyPanchangView.tsx` — दिनाङ्क हटाया, खोजक बटन, nested screen, result navigation और Android Back interception।
2. `src/index.css` — केवल `.dp-shell .dp-finder` से scoped theme-aware mobile UI styles।
3. `src/tests/phase293DailyPanchangTheme.test.mjs` — पुराने दिनाङ्क toolbar का स्रोत अनुबंध नए खोजक के अनुसार अद्यतन।

### नई (4)
4. `src/components/PanchangDateFinder.tsx` — चार टैब और रूपरेखा, validation/results UI।
5. `src/engine/panchangDateFinderEngine.ts` — तारीख/हिंदी-अंक parsing, criteria/window validation और pure matching।
6. `src/engine/panchangDateFinder.worker.ts` — ऑफलाइन asynchronous astronomical search।
7. `src/tests/phase449PanchangDateFinder.test.mjs` — स्वतंत्र यूनिट/इंटीग्रेशन source tests।

## चलाए गए परीक्षण
- `node --experimental-strip-types --test src/tests/phase449PanchangDateFinder.test.mjs src/tests/phase293DailyPanchangTheme.test.mjs src/tests/phase439DailyPanchangCompactUi.test.mjs src/tests/phase413HomePanchangRemoved.test.mjs` → **29/29 PASS**।
- TypeScript compiler से नई engine, Worker, TSX तथा DailyPanchangView की स्वतंत्र **syntax parse diagnostics 0**।
- `npm run lint` चलाया: **रुका**। स्थानीय Node v22.16.0 है, जबकि प्रोजेक्ट Node >=24.12.0 मांगता है; TSX/Vite/React/npm packages भी स्थापित नहीं थे।
- `tsc -p tsconfig.json --noEmit` चलाया: **रुका**। `vite/client` type definitions उपलब्ध नहीं।
- `npm run build` चलाया: **रुका**। prebuild font verification में आवश्यक 9/9 font assets अनुपलब्ध। इस चरण में Vite bundling तक नहीं पहुँचा।
- `npm ci --ignore-scripts` चलाने का प्रयास समय-सीमा में पूरा नहीं हुआ।
- **इस रिपोर्ट का अर्थ पूर्ण production build या Android APK सफल होना नहीं है।**

## Windows में आगे का तकनीकी सत्यापन
1. Node >=24.12.0 पर प्रोजेक्ट का extraction करें।
2. `npm ci` चलाएँ; प्रोजेक्ट के font README के अनुसार आधिकारिक/लाइसेंस-अनुमत offline font assets की व्यवस्था करें।
3. `npm run lint` तथा `npm run build` चलाएँ।
4. Android Debug APK में खोजक टैब, चार input modes, वास्तविक गणनाएँ, Offline/Airplane Mode, Back तथा चुने हुए स्थान बदलने की जाँच करें।

## ज्ञात जोखिम
- 365–730 दिनों का वास्तविक खगोलीय स्कैन धीमा हो सकता है; गणना background Worker पर और cancelable रखी गई है।
- अधिक/क्षय/वृद्धि तिथि तथा स्थानीय सूर्योदय की सीमा पर स्वतंत्र प्रकाशित पंचांग से तुलना उपयोगी होगी।
- अलग समयक्षेत्र/उच्च अक्षांश में सूर्योदय अनुपलब्ध हो तो partial/incomplete result दिखना सही व्यवहार है।
- सभी खोज परिणाम मुख्य पंचांग इंजन के वर्तमान नियमों पर निर्भर हैं; मूल इंजन इस Phase में अपरिवर्तित है।
