# Phase 459 — ग्रह/उपग्रह दृश्यता: तकनीकी जोखिम रजिस्टर और सुधार

**आधार:** Phase 458 पूर्ण स्रोत ZIP। **पिछला संस्करण:** `1.48.107`, Android `versionCode 154`। **नया संस्करण:** `1.48.108`, Android `versionCode 155`।

**रिलीज़ स्थिति:** सुधार स्रोत में लागू; लक्षित यूनिट परीक्षण सफल। पूर्ण TypeScript/build, वास्तविक 18/46-पृष्ठीय PDF और Android डिवाइस परीक्षण **अब भी अवरुद्ध/शेष**। APK प्रमाणित नहीं है।

## 1. जोखिम रजिस्टर — किया गया कार्य

| ID | जोखिम एवं प्रभाव | गंभीरता | Phase 459 की कार्यवाही | सत्यापन/शेष स्थिति |
|---|---|---|---|---|
| V-01 | Async Unicode/Canvas PDF बनने के बीच Main Settings बदलने से **पुराना दृश्यता-संयोजन** निर्यात हो सकता था | उच्च | `pdfExtraVisibilitySafety.ts`: दृश्यता + सूर्योदय + मांदी-विधि का snapshot; `generateWithStablePdfExtraVisibility()` बदलती स्थिति पर पुराना आउटपुट छोड़कर एक पुनः-प्रयास, लगातार बदलने पर error | Synthetic async-race यूनिट टेस्ट पास; वास्तविक PDF viewer शेष |
| V-02 | 18/46 A4 प्रिंट-प्रीव्यू बनाते समय सेटिंग/गणना-विधि बदल सकती थी | उच्च | प्रिंट आरम्भ में snapshot; DOM पृष्ठ क्रम/चित्र/फ़ॉन्ट प्रतीक्षा के बाद फिर snapshot तुलना; विरोध पर प्रिंट रोकता है | स्रोत-आधारित परीक्षण पास; वास्तविक WebView/A4 visual QA शेष |
| V-03 | Browser `Ctrl+P`/print menu सीधा पुरानी दृश्यता DOM से प्रिंट कर सकता था | उच्च | `beforeprint` पर मौजूदा Main Settings दोबारा पढ़कर सभी पृष्ठ व गणना-विधि revision synchronously render करने का निर्देश | Source/UI integration guard पास; browser-on-device print QA शेष |
| V-04 | पुराने v1-only backup के replace पर पहले से मौजूद v2 सेटिंग पुराने परिणाम को दबा देती थी | उच्च | केवल **explicit replace** में पुराने `enabled/outerPlanets/upagrahas` से प्रभावी v2 दृश्यता derive; पुराने Mandi/sunrise विकल्प सुरक्षित। आधुनिक बैकअप की v2 प्राथमिक | Legacy-only replace, आधुनिक v2 और merge यूनिट टेस्ट पास |
| V-05 | बैकअप में गलत `extraPlanetsVisible`/`upagrahasVisible` प्रकार या खराब JSON चुपचाप आ सकता था | उच्च | `validateBackupEntries` में v2 के लिए उसी कठोर parser का प्रयोग जो लाइव सेटिंग पढ़ती है; restore/export से पहले reject | Invalid JSON और non-Boolean टेस्ट पास |
| V-06 | असफल restore बीच में दृश्यता बदल दे और स्क्रीन झूठा सफल दिखाए | उच्च | मौजूदा atomic rollback बरकरार; सभी writes सफल होने के **बाद ही** custom event; fail/rollback पर कोई event नहीं | Write-then-throw + rollback टेस्ट पास |
| V-07 | सफल restore के बाद उसी टैब पर पुराना D1/PDF दृश्य दिख सकता था, क्योंकि native `storage` event वहाँ नहीं उठता | मध्यम | केवल वास्तविक `localStorage` restore की सफलता पर `jgb:extra-body-visibility-changed`/`jgb:lagna-extras-changed` event भेजना | Event-delivery यूनिट टेस्ट पास; native restore QA शेष |
| V-08 | मूल नवग्रह/दशा/फलित/पंचांग गणना अनजाने में बदलना | उच्च | इन गणना मॉड्यूलों में कोई बदलाव नहीं; adapter केवल PDF presentation और backup को प्रभावित | Phase 458 ZIP से hash/diff जाँच अपेक्षित; वास्तविक regression शेष |
| V-09 | A4 प्रिंट/Android share में अक्षर टकराना, भारी SVG, गलत paginated PDF | मध्यम-उच्च | कोड में snapshot सुरक्षित किया, लेआउट गणना नहीं बदली | वास्तविक 18/46 पृष्ठ और चार ON/OFF अवस्थाओं की A4 PDF visual QA शेष |
| V-10 | पूर्ण TypeScript/production build उपलब्ध नहीं | उच्च रिलीज़ अवरोध | वास्तविक build प्रयास और log शामिल | Node 22.16.0; अपेक्षित Node >=24.12; React/Vite/TS deps अनुपलब्ध; नौ फॉन्ट missing |
| V-11 | Android ऑफलाइन, restore, cold start, native PDF वास्तविक परीक्षण | उच्च रिलीज़ अवरोध | Windows verification CMD और manual matrix दिया | Android SDK API 36 तथा वास्तविक फोन उपलब्ध नहीं; अप्रमाणित |
| V-12 | पुराना Phase398 स्रोत assertion: `|shadbala:p402` marker दो बार अपेक्षित जबकि स्रोत में एक है | अलग मौजूदा defect | Phase458 ZIP से स्वतंत्र पुष्टि: दोनों संस्करणों में marker **एक** है; unrelated Shadbala गणना नहीं बदली | व्यापक 310 परीक्षणों में एक पूर्व-मौजूद failure; स्वतंत्र triage चाहिए |

## 2. कोड परिवर्तन, सुरक्षा और सीमा

- `src/engine/pdfExtraVisibilitySafety.ts` **नई**: स्थिर visibility+method key और bounded async retry। इससे किसी ग्रह का longitude गणना या नौ ग्रहों की गणना नहीं बदली।
- `src/components/AdminPDFStudio.tsx` **संशोधित**: Unicode PDF का cache केवल स्थिर वर्तमान key से; A4 preview का last-moment recheck; Browser `beforeprint` की वर्तमान सेटिंग refresh।
- `src/engine/backupStorageAdapter.ts` **संशोधित**: खराब v2 डेटा reject; पुराने केवल-v1 archive के `replace` पर नई v2 key derive; atomic rollback के बाद ही UI event। `merge` में वर्तमान v2 override **नहीं**।
- `src/tests/phase459VisibilityRiskHardening.test.mjs` **नया**: 10 targeted safety/race/backup/print source tests।
- `src/tests/phase458ExtraBodyVisibility.test.mjs` **संशोधित**: पहले PDF cache rule को inline source में खोजने के बजाय नए central snapshot helper में जाँचना।
- `package.json`, `package-lock.json`, `android/app/build.gradle`: सुसंगत patch/Android version increment।
- `VERIFY_PHASE459_WINDOWS.cmd`, `PHASE459_VISIBILITY_TECHNICAL_RISK_REGISTER_HI.md` **नए**।

**अपरिवर्तित रखने का नियम:** `astronomy.ts`, `lagnaExtrasEngine.ts`, `lagnaExtrasMath.ts`, `upagrahaBoundaryMath.ts`, `vargaEngine.ts`, मूल नवग्रह, दशाएँ, पंचांग, फलित, मुहूर्त, स्वतंत्र विंशोत्तरी टूल, PDF के गणनात्मक report.planets।

## 3. वास्तविक परीक्षण

| परीक्षण | परिणाम |
|---|---|
| Phase459 नया और Phase458 दृश्यता टेस्ट | **20/20 पास** |
| चुना हुआ संबंधित स्रोत/यूनिट/backup regression, Phase398 का असंबंधित पुराना परीक्षण छोड़कर | **301/301 पास** |
| बड़ा regression समूह जिसमें Phase398 का पुराना परीक्षण भी शामिल | **309/310 पास**; सिर्फ Phase398 के `1 !== 2` marker-count failure |
| पुरानी Phase458 ZIP के `KundliManagerView.tsx` में `\|shadbala:p402` occurrences | **1** — इसलिए यह failure Phase459 से नया नहीं |
| TypeScript 5.8.3 से बदली 3 TS/TSX फाइलों की transpile syntax | **3/3 पास**; औपचारिक type-check नहीं |
| version sync command | **पास**: `1.48.108`, Android `versionCode 155` |
| `npm run lint` | **अवरुद्ध**: Node 24.12+ और npm dependencies अनुपलब्ध |
| `npm run build` | **अवरुद्ध**: आवश्यक नौ फॉन्ट assets अनुपलब्ध |
| Android APK/Device/UI/PDF visual | **नहीं हुआ** |

लॉग `validation/phase459/` में उपलब्ध हैं। यूनिट टेस्ट, source integration tests और पूर्ण React/browser/Android runtime tests **अलग प्रमाण** हैं; इन्हें एक समान न समझें।

## 4. अगले release gates (Windows / Android)

1. Node **24.12+**, JDK 21, आवश्यक npm dependencies और Android SDK API 36 स्थापित करें।
2. परियोजना के विधिसम्मत **नौ फॉन्ट assets** सही paths पर उपलब्ध कराएँ। फॉन्ट placeholder नहीं लगाने हैं।
3. `VERIFY_PHASE459_WINDOWS.cmd` चलाएँ: संस्करण, node/toolchain, npm install, लक्षित परीक्षण, फॉन्ट, पूर्ण TypeScript, web build, Capacitor sync, Android check।
4. वास्तविक डिवाइस पर 4 अवस्थाएँ: OFF/OFF, ON/OFF, OFF/ON, ON/ON; प्रत्येक में D1, समर्थित Dn, ग्रह सारणी, A4 18/46 तथा Unicode PDF।
5. सेटिंग बदलते समय PDF download/share/print, `Ctrl+P`, app पुनः खोलना, v1-only restore with preexisting v2, v2 restore, rollback, offline cold start और Native Preferences restore जाँचें।
6. पुराने Phase398 Shadbala assertion का अलग स्वतंत्र triage करें; शड्बल गणना में बिना प्रमाण कोई बदलाव न करें।

**निष्कर्ष:** Phase459 के PDF तथा backup consistency जोखिम स्रोत और यूनिट स्तर पर कम हुए हैं। पूरी एप्लीकेशन की build/Android release और वास्तविक PDF प्रमाणन लंबित हैं।
