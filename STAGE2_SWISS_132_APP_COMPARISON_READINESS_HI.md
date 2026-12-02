# चरण 2 — वास्तविक 132 Swiss × ऐप तुलना की तैयारी एवं सत्यापन स्थिति

**ज्योतिषाचार्य गणेश बहुगुणा · v1.46.34 · 13 नवंबर 2026**

## तथ्य-आधारित परिणाम

- **132/132 स्वतंत्र Swiss Ephemeris/Moshier/Lahiri संख्यात्मक संदर्भ फिर सफल**; चार पुराने उदाहरणों के 32 मानों में कोई अंतर नहीं। ये **केवल स्वतंत्र संदर्भ** हैं।
- **ऐप से वास्तव में गणित कुंडलियाँ: 0/132।** `tsx` और `astronomy-engine` npm निर्भरता बिना `calculateVedicPlanets()` का लाइव निर्यात संभव नहीं हुआ। **किसी ऐप-विरुद्ध-Swiss संख्यात्मक मान का मिलान सफल होने का दावा नहीं।**
- 132 × (सात ग्रह + चार mean/true nodes + लग्न) = **1,584 संख्यात्मक मानों** की तुलना करने वाला `validation/stage2SwissAppComparator.mjs` बनाया। यह केवल तभी परिणाम `PASS` दे सकता है जब अलग वास्तविक ऐप आउटपुट उपलब्ध हो।
- नया CLI `scripts/export-stage2-app-132.mts` रनटाइम पर **मौजूदा production `calculateVedicPlanets()`** को 132 बार mean और true nodes के लिए बुलाता है, Swiss library नहीं। `scripts/compare-stage2-swiss-app.mjs` बिना नकली fallback के वास्तविक आउटपुट को स्वतंत्र संदर्भ से मिलाता है।
- पुराने 440 सहित **451/451 `.mjs` regression परीक्षण सफल**; नए **11 comparator/metadata परीक्षण** synthetic/mock आधारित हैं, **वास्तविक ऐप के खगोलीय परीक्षण नहीं**।
- 3,503 मूल सूत्र-संग्रह के source integrity checks और PDF/AI Copy केवल कुंडली/मिलान के ⋮ मेनू वाली सीमा अपरिवर्तित। कोई शास्त्रीय सूत्र नया सक्रिय नहीं।

## क्या नया बनाया गया?

| काम | फाइल | सुनिश्चित व्यवहार |
|---|---|---|
| ऐप के वास्तविक 132 जन्म-UTC/निर्देशांक का निर्यात | `scripts/export-stage2-app-132.mts` | `calculateVedicPlanets()` का वास्तविक D1 ग्रह/लग्न आउटपुट, Mean/True nodes अलग |
| एक-एक डिग्री की स्वतंत्र तुलना | `validation/stage2SwissAppComparator.mjs` | 132 चार्ट/1,584 मान, 360° wrap, अंतर-सीमा, fail-closed |
| उपयोगकर्ता के लिए CLI | `scripts/compare-stage2-swiss-app.mjs` | JSON report और अंतर-सीमा पार होने पर nonzero exit |
| regression परीक्षण | `src/tests/stage2SwissAppComparator.test.mjs` | डुप्लिकेट, गुम, गलत UTC, node, लग्न, hash, गलत स्रोत, version consistency |
| वर्तमान वास्तविक स्थिति | `validation/STAGE2_APP_SWISS_RUN_STATUS.json` | ऐप तुलना 0 और अवरोध स्पष्ट |
| स्थायी कमी रजिस्टर | `JGB_Master_Defect_Completion_Register_Stage2_v1.46.34.xlsx` (प्रोजेक्ट से बाहर) | JGB-001/002/003/031 प्रमाण अपडेट, 132 ट्रैकिंग पंक्तियाँ |

## निष्पादन के निश्चित चरण (Node >= 24.12, इंटरनेट/निर्भरता उपलब्ध होने पर)

Windows PowerShell / Linux:

```bash
npm ci
npm run lint
npm run verify:stage2-final
npm run verify:stage2-app-swiss
npm run build
npm run android:apk:check
npm run android:sync
npm run android:apk:debug
```

`verify:stage2-app-swiss` का सफल परिणाम:

- `validation/STAGE2_APP_132_ACTUAL_OUTPUT.json` — एप्लिकेशन से निकले **वास्तविक** 132 synthetic charts।
- `validation/STAGE2_APP_SWISS_COMPARISON.json` — pass/fail, ग्रहवार अधिकतम त्रुटि, failed values, 25 सबसे अधिक अंतर वाले मान और सभी विफल मामले (अधिकतम 250)।
- तुलना की **प्रारंभिक engineering सीमा**: सात ग्रह 0.10°, राहु/केतु 0.50°, लग्न 0.10°। इन्हें शास्त्रीय/खगोलीय अनुमोदन न समझें। सीमा पर विशेषज्ञ समीक्षा और समय-स्थान/गणना-पद्धति मिलान ज़रूरी है।
- `npm run verify:stage2-comparator` — केवल तुलना-सुरक्षा के synthetic परीक्षण; वास्तविक ऐप-परीक्षण का विकल्प **नहीं**।

## इस वातावरण में पुष्ट अवरोध

| काम | परिणाम |
|---|---|
| `npm ci --offline` | `yauzl-2.10.0.tgz` npm cache में नहीं (`ENOTCACHED`) |
| `npm view astronomy-engine` | registry.npmjs.org DNS `EAI_AGAIN` |
| Node.js | 22.16.0 उपलब्ध; project `.nvmrc`/engines में 24.12.0 pin |
| `npm run lint` | `TS2688: vite/client` नहीं मिला |
| `npm run verify:stage2-app-swiss` | `ERR_MODULE_NOT_FOUND: tsx`; ऐप के ग्रह calculate नहीं हुए |
| `npm run android:apk:check` | API 36 SDK नहीं मिला; APK नहीं बना |
| स्वतंत्र Swiss reference | 132/132 पुनः सत्यापित (pyswisseph 2.10.03) |

## स्थायी 106 मदों का अपडेट

**0 पूर्ण-सत्यापित, 18 प्रगति में, 88 लंबित**। JGB-031 में तुलना-कार्यप्रवाह तैयार होने का प्रमाण जोड़ा है, लेकिन **0/132 ऐप मामलों का सीधा मिलान**, इसलिए मद **प्रगति में** ही है। JGB-001, 002, 003 में वास्तविक पर्यावरण अवरोध दर्ज किए हैं। बाकी मदें बंद नहीं की गईं।

## सावधानी

D1 ग्रह/लग्न की 132 तुलना सफल होने पर भी D9, D10, भाव-बल, दशा, अष्टकवर्ग, शास्त्रीय फलित तथा वास्तविक Android/UI परीक्षण स्वतंत्र रूप से आवश्यक होंगे। केवल `.mjs` सुरक्षा-परीक्षण या source ZIP मौजूद होना पूरे ऐप की सटीकता की पुष्टि नहीं।
