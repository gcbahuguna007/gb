# Phase378 — खगोलीय इंजन: हिंदू सूर्योदय Initialization Fix और प्रत्यक्ष Swiss मिलान का अलग परीक्षण

**तारीख:** 17 नवंबर 2026  
**आधार:** Phase377 Version 1.46.57  
**नया Source:** Version 1.46.58, Android versionCode 105  
**सीमा:** **केवल** Astronomy Engine के सूर्योदय-event integration की जाँच। जन्म चंद्रमा, विंशोत्तरी/योगिनी दशाशेष, और दशा-तारीखों के सूत्र **नहीं बदले**।

## 1. प्रमाणित रनटाइम समस्या और सुधार

`src/engine/astronomy.ts` के `calculateDailyPanchang()` में Phase377 से आया एक गलत initialization क्रम मिला:

- `const hinduSunriseEvent = hinduSunriseCandidate && ...` **पहले** लिखा था;
- `const hinduSunriseCandidate = Astronomy.SearchAltitude(...)` **बाद में** परिभाषित था।

JavaScript के `const` की temporal dead zone के कारण, इस रास्ते पर आते ही `ReferenceError: Cannot access 'hinduSunriseCandidate' before initialization` होता। पुराने source-only परीक्षण केवल source में दोनों शब्दों की मौजूदगी जाँच रहे थे; वे असली declaration क्रम चलाकर नहीं जाँचते थे। यह त्रुटि astronomical numerical model की नहीं, **गणना-इंजन को जोड़ने वाली प्रोडक्शन कोड-श्रृंखला** की थी।

**सुधार:** `SearchAltitude(Body.Sun, observer, 1, t0, 1.2, 0)` का वास्तविक solar-centre event **उसी सूर्योदय event को इस्तेमाल करने से पहले** बनाया जाता है। दृश्य `SearchRiseSet` सूर्योदय तथा पिछले सूर्योदय का अलग मॉडल सुरक्षित है। नक्षत्र/दशा के गणित और वर्षमान को हाथ नहीं लगाया।

## 2. वास्तविक स्रोत-खंड को निष्पादित करने वाले नए परीक्षण

`src/tests/phase378AstronomySunriseInitialization.test.mjs` में **16/16 रनटाइम परीक्षण** सफल हैं:

- declaration-order guard: `hinduSunriseCandidate` हर हालत में `hinduSunriseEvent` से पहले;
- 12 स्वतंत्र जगह/दिन के Swiss fixtures पर **वास्तविक production event-wiring कोड** निष्पादित किया गया—mocked Astronomy events दिए गए; 
- सूर्योदय न होने, गलत स्थानीय दिन की घटना मिलने और पिछले दिन की घटना गलत होने पर उचित null/false परिणाम;
- दृश्य सूर्योदय और हिंदू सूर्योदय के स्वतंत्र event field सुरक्षित।

**स्पष्ट भेद:** यहाँ सौर-घटना के UTC मान fixture/mock से दिए जाते हैं। ये **वास्तविक Astronomy Engine की खगोलीय पुनर्गणना नहीं हैं**; इसलिए इन 16 परीक्षणों से Swiss के साथ वास्तविक संख्यात्मक सहमति सिद्ध नहीं होती।

## 3. अलग प्रत्यक्ष Astronomy Engine बनाम Swiss परीक्षण (अभी नहीं चला)

`src/tests/phase378AstronomyEngineSwissDirectRuntime.test.ts` जोड़ा गया है। इसमें वास्तविक `astronomy-engine` पैकेज की `SearchRiseSet` और `SearchAltitude` को चलाकर स्वतंत्र Swiss Ephemeris references से **12 अलग स्थान/तारीख संयोजनों** की तुलना होगी।

- सामान्य दृश्य सूर्योदय के लिए engineering threshold: 180 सेकंड;
- हिंदू सूर्योदय और पिछले हिंदू सूर्योदय के लिए engineering threshold: 90 सेकंड;
- स्थानीय तारीख, सही घटना-क्रम और दृश्य/हिंदू सूर्योदय का पृथक्करण भी जाँचा जाएगा।

**अभी परिणाम: NOT RUN**। इस वातावरण में `node_modules` / npm registry तक पहुँच उपलब्ध नहीं है, और Node 22.16.0 है; परियोजना को Node >=24.12.0 चाहिए। किसी गत चरण की तरह इसे भी passed घोषित नहीं किया जा सकता।

उचित Node तथा npm के साथ जाँच:

```powershell
npm ci
node --import tsx --test src/tests/phase378AstronomyEngineSwissDirectRuntime.test.ts
node --import tsx --test src/tests/phase375SunriseAppSwissRuntime.test.ts src/tests/phase376SunriseAppSwissRuntime.test.ts src/tests/phase377HinduSunriseAppSwissRuntime.test.ts
npm run lint
npm test
npm run build
```

नोट: वास्तविक सूर्योदय की तुलना में 90/180 सेकंड *verification thresholds* हैं, कोई सिद्ध सेकंड-स्तरीय precision guarantee नहीं। अलग ephemeris, refraction, geocentric/topocentric conventions और horizon elevation का परिणामों पर प्रभाव रहता है।

## 4. Phase378 में संपन्न QA

- `node --experimental-strip-types --test --test-concurrency=4 src/tests/*.test.mjs`: **1,710/1,710 पास**; 0 विफल, 0 skipped। इसमें 16 नए event-wiring परीक्षण शामिल हैं।
- TypeScript 5.8.3 parser से `.ts/.tsx/.mts`: **828 फाइलें**, **0 parse errors**। यह TypeScript semantic typecheck नहीं है; package.json में अपेक्षित `typescript` 7.0.2 को इस वातावरण में npm से स्थापित नहीं किया जा सका।
- Full Source/Updates Only ZIP: पुराने source के साथ file-hash और ZIP CRC जाँच के बाद अलग पैक।
- वास्तविक ऐप, वेब या Android APK का end-to-end परीक्षण **नहीं हुआ**।

## 5. सीमित चरणबद्ध अगला कार्य

इस उपयोगकर्ता की मांग के अनुसार **एक बार में सिर्फ एक चरण**:

1. **Phase378 (यह):** astronomy-engine sunrise integration blocker हटाना और सीधी Swiss तुलना के लिए runnable gate तैयार करना। वास्तविक प्रत्यक्ष gate अभी लंबित है।
2. **Phase379:** जन्म-क्षण का वास्तविक चंद्र-देशांतर और अयनांश; दशाशेष नहीं।
3. **Phase380:** चयनित जन्म चंद्रमा/नक्षत्र से विंशोत्तरी और योगिनी जन्म-दशाशेष; दशाओं की तारीखें नहीं।
4. **Phase381:** चयनित वर्षमान और UTC/timezone सहित महादशा–अंतर–प्रत्यंतर तारीखों का अंतिम संयुक्त परीक्षण।

**निष्कर्ष:** Phase377 की एक निश्चित runtime त्रुटि को source में ठीक कर दिया गया और regressions सुरक्षित हैं। इस QA का पास होना वास्तविक खगोलीय इंजन की Swiss से संपूर्ण स्वतंत्र प्रमाणिकता नहीं है। शेष रनटाइम मिलान को स्पष्ट लंबित रखा गया है।
