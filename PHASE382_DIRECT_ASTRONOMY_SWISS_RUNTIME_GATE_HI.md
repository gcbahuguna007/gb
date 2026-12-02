# Phase382 — वास्तविक Astronomy Engine बनाम Swiss Ephemeris: प्रत्यक्ष रनटाइम गेट

**दिनांक:** 17 नवंबर 2026  
**आधार:** Phase381, Version `1.46.61`  
**नया संस्करण:** `1.46.62`; Android `versionCode 109`  
**कार्यक्षेत्र:** वास्तविक खगोलीय इंजन से निकले चंद्र-देशांतर और सूर्योदय की स्वतंत्र Swiss Ephemeris संदर्भों से प्रत्यक्ष तुलना के लिए निष्पादन/CI व्यवस्था। **जन्म चंद्रमा, अयनांश, दशाशेष, महादशा/अंतर्दशा/प्रत्यंतर की गणना और वर्षमान के वास्तविक सूत्रों को नहीं बदला गया है।**

## 1. इस वातावरण में वास्तविक परिणाम

**प्रत्यक्ष रनटाइम स्थिति = `BLOCKED` (पास नहीं)।** `node v22.16.0` उपलब्ध है जबकि एप्लिकेशन को Node `>=24.12` चाहिए; `astronomy-engine` और `tsx` npm dependencies उपलब्ध नहीं हैं। `npm view astronomy-engine` करने पर npm registry DNS `EAI_AGAIN` मिला। इसलिए **वास्तविक Astronomy Engine बनाम Swiss का एक भी प्रत्यक्ष अवलोकन यहाँ नहीं चला**। इसे PASS बताना गलत होगा। मशीन से निकले प्रमाण का JSON: `phase382_direct_runtime_evidence.json`।

इस चरण में **वास्तविक खगोलीय parity पूरी होने का दावा नहीं है**। पहले के archived Swiss fixture तथा source-only tests वास्तविक runtime comparison के विकल्प नहीं हैं।

## 2. नए निष्पादन-पथ में मापी जाने वाली 144 स्थितियाँ

`npm run verify:phase382:direct` वास्तविक **प्रोडक्शन** `calculateVedicPlanets()`, `getSiderealMoonLongitude()` और `calculateDailyPanchang()` चलाता है। नकली खगोलीय घटना नहीं दी जाती। स्वतंत्र PySwissEph 2.10.03/Moshier संदर्भ पहले से प्रोजेक्ट में संरक्षित हैं।

| वर्ग | प्रत्यक्ष मापन | अधिकतम QA सहिष्णुता |
|---|---:|---:|
| ऐप का निरयण जन्म-चंद्रमा बनाम Swiss | 48 | 2 arcminutes |
| जन्म-कुंडली बनाम पंचांग चंद्र-रास्ता | 48 | 0.00000001 arcminute |
| दृश्य ऊपरी-किनारे का सूर्योदय बनाम Swiss | 12 | 180 सेकंड |
| अपवर्तन-विरहित हिंदू सूर्य-केंद्र सूर्योदय | 12 | 90 सेकंड |
| पिछले दिन का हिंदू सूर्योदय | 12 | 90 सेकंड |
| स्पष्ट 1,500 m ऊँचाई पर दृश्य सूर्योदय | 12 | 180 सेकंड |
| **कुल** | **144** | सभी माप आवश्यक |

**सावधानी:** उपरोक्त अंक दो अलग खगोलीय मॉडलों की QA सीमाएँ हैं, वास्तविक खगोलीय घटनाओं की सेकंड-स्तरीय प्रमाणित सत्यता नहीं। जाँच में ऐतिहासिक UTC, अयनांश-पद्धतियाँ, विभिन्न देश और DST परिवर्तन की तिथियाँ शामिल हैं। वास्तविक हवामान, पर्वतीय क्षितिज और स्थानीय अपवर्तन को इस मॉडल में नहीं मापा गया।

## 3. क्या जोड़ा गया?

1. `scripts/phase382-direct-swiss-gate.mts` — असली प्रोडक्शन खगोलीय API पर आधारित मापन, हर परिणाम की त्रुटि, अधिकतम अंतर और 144 नमूनों की JSON रिपोर्ट।
2. `scripts/phase382-direct-comparison.mjs` — गोलाकार 0°/360° अंतर, समय-अंतर, सीमा, अनुपस्थित माप और दोहराव की शुद्ध जाँच।
3. `scripts/phase382-run-direct-swiss-gate.mjs` — Node/npm preflight, स्पष्ट `BLOCKED`/`FAIL`/`PASS` तथा non-zero exit code; कोई missing dependency सफल प्रमाण नहीं बन सकती।
4. `.github/workflows/phase382-astronomy-swiss-runtime.yml` — GitHub Actions का **manual `workflow_dispatch`**; Node 24.12, `npm ci`, 144 रनटाइम माप और असफलता पर भी JSON evidence artifact। जब तक user वास्तव में workflow नहीं चलाता, उसका कोई PASS रिकॉर्ड नहीं है।
5. `src/tests/phase382DirectAstronomySwissGateReadiness.test.mjs` — source-only readiness के 5 परीक्षण। ये gate की fail-closed व्यवस्था के परीक्षण हैं, वास्तविक Astronomy Engine का टेस्ट नहीं।
6. पैकेज/Android संस्करण `1.46.62` / `109`।

## 4. पुनरुत्पादन

उपयुक्त नेटवर्क और Node के साथ प्रोजेक्ट के मूल फ़ोल्डर में:

```bash
node --version            # 24.12.0 या नया
npm ci
npm run verify:phase382:direct
```

आउटपुट: `validation/phase382-direct-runtime-evidence.json`। रिपोर्ट में `status: PASS` केवल तब आएगा जब **सभी 144 वास्तविक मापन** संबंधित सहिष्णुता में सफल हों। शून्य या अधूरे मापन पर `BLOCKED` अथवा `FAIL` मिलेगा; pipeline असफल होगी। GitHub में **Actions → Phase382 - real Astronomy Engine versus Swiss Ephemeris → Run workflow** पर यही गेट चलता है, और JSON artifact सहेजा जाता है।

यदि कोई मापन असफल हो, स्रोत-गणना के बजाय पहले उसकी तारीख, timezone, प्रेक्षक की ऊँचाई, ephemeris convention और refractive model का अंतर स्पष्ट कर पुनः जाँच करें। **बिना परीक्षण पूरा हुए threshold ढीला करके PASS न करें।**

## 5. इस वातावरण में जो सत्यापित हुआ

- `src/tests/phase382DirectAstronomySwissGateReadiness.test.mjs` → **5/5 PASS** (gate readiness only)।
- उपलब्ध `.mjs` source-only regression → **1,737/1,737 PASS**, 0 failure।
- TypeScript 5.8.3 से **830 TS/TSX/MTS/CTS फाइलों** का syntax parse सफल; semantic `tsc --noEmit` नहीं चला।
- डायरेक्ट लॉन्चर → **`BLOCKED`, exit code 3**, स्पष्ट missing dependencies रिपोर्ट; **0 प्रत्यक्ष खगोलीय मापन**।
- `node --check` से JS wrapper एवं comparator का syntax सफल।
- ZIP packaging का full और updates archive SHA256/CRC मिलान अलग रिपोर्ट में।

## 6. शेष अनिवार्य कार्य

- नेटवर्क तथा आधिकारिक dependency lockfile उपलब्ध Node 24.12 environment में 144 प्रत्यक्ष माप **वास्तव में चलाने होंगे** और JSON देखना होगा।
- उसके बाद `npm run lint`, पूरा `npm test`, Vite build तथा Android debug APK निर्माण और उपकरण परीक्षण अलग-अलग करना बाकी है।
- ऐप की जन्म-चंद्रमा और सूर्योदय की संख्या Swiss से सचमुच न मिली हो तो इस चरण में खगोलीय सटीकता **प्रमाणित नहीं** है।

**निष्कर्ष:** Phase382 में खगोलीय मिलान का कठोर, माप-आधारित और fail-closed runtime/CI द्वार बन गया है। लेकिन उपलब्ध पर्यावरण में वास्तविक खगोलीय इंजन चलाने के लिए निर्भरताएँ नहीं हैं; इसलिए वास्तविक parity को **लंबित** रखना ही तकनीकी रूप से सही है।
