# Phase394 — Node.js, npm, TypeScript और Production Web Build का fail-closed सत्यापन

**आधार:** Phase393 Full Source, संस्करण `1.46.71`, Android `versionName 1.46.71` और `versionCode 118`।  
**सिद्धांत:** जो जाँच वास्तव में नहीं चली, उसे `PASS` नहीं कहा गया। प्रोजेक्ट का खगोलीय/ज्योतिषीय गणना-कोड नहीं बदला।

## 1. किए गए वास्तविक स्रोत-सुधार

1. `scripts/phase394-build-gate.mjs`: मानक Node.js API पर आधारित दो मोड वाला कठोर बिल्ड-प्रमाण टूल।
   - `--probe`: Node 24.12.0+, package/lock निर्भरता व संस्करण-संगति, आवश्यक npm मॉड्यूल, नौ स्थानीय फ़ॉन्ट व लाइसेंस की रीड-ओनली जाँच।
   - `--run`: पहले Node/lock जाँच, फिर क्रम से `npm ci`, `npm run prepare:fonts`, `npm run verify:fonts:all`, `npm run lint`, `npm run build`, और अंत में `dist/index.html` की अस्तित्व-जाँच।
   - चरण विफल होने पर आगे के चरण `NOT_RUN` होते हैं; साधारण syntax parse को पूर्ण `tsc` परिणाम की तरह नहीं पेश करता।
   - कमांड के आउटपुट स्थानीय `validation/PHASE394_*.log` में और मशीन-पठनीय स्थिति `validation/PHASE394_BUILD_EVIDENCE.json` में दर्ज होती है।
2. `RUN_PHASE394_FULL_BUILD_WINDOWS.cmd`: Windows में ऊपर की पूरी सत्यापन शृंखला शुरू करने के लिए।
3. `package.json`: `npm run verify:phase394:probe` और `npm run verify:phase394:full` कमांड।
4. `.github/workflows/stage2-source-android-validation.yml`: Node/npm/fonts तैयार होने के बाद अलग स्रोत-आधारित Phase394 बिल्ड-पूर्व जाँच और CI artifact में इसका JSON प्रमाण। CI की मौजूदा वास्तविक `npm run lint` और `npm run build` जाँचें यथावत।
5. `src/tests/phase394BuildGate.test.mjs`: छह नए regression tests — सही lock, दो प्रकार की lock drift, npm ci failure पर रुकना, dist मौजूद न होने पर fail, command exception fail।

## 2. इस सत्र में क्या सचमुच परीक्षण हुआ

| जाँच | परिणाम |
|---|---|
| ZIP source `package.json` और lockfile निर्भरता-संगति | PASS |
| Phase394 के 6 नए परीक्षण | **6/6 PASS** |
| सभी `.test.mjs` regression tests (Phase393 सहित) | **1,804/1,804 PASS; 0 FAIL** |
| स्थापित global TypeScript 5.8.3 से 824 TS/TSX/MTS फ़ाइलों की syntax parse | **824 PASS; 0 parse error** |
| प्रोजेक्ट की आवश्यक Node.js 24.12.0+ | **BLOCKED**: केवल Node 22.16.0 |
| `npm ci --offline --ignore-scripts` | **FAILED/ENOTCACHED**: `yauzl@2.10.0` स्थानीय कैश में अनुपस्थित |
| npm registry/Node वितरण की नेटवर्क पहुँच | **BLOCKED**: इस वातावरण में DNS resolution नहीं हुआ |
| वास्तविक 9 offline fonts | **0/9**; Phase393 के local provisioning की आवश्यकता |
| `npm run lint` (`tsc --noEmit`) | **NOT_RUN**: सही Node और npm dependencies नहीं हैं |
| `npm run build` (वास्तविक Vite production) | **NOT_RUN**: सही Node, dependencies, fonts नहीं हैं |
| Android APK/build और वास्तविक डिवाइस | **NOT_RUN**: Phase395 में अलग सत्यापन |

**अर्थ:** `1,804` परीक्षणों का पास होना *पूर्ण TypeScript और Web Build पास होना नहीं है*। 824-फ़ाइल syntax parse अर्थगत type checking की जगह नहीं लेती। Full release की कमी अभी **बंद नहीं** है; अब उसे पुनरुत्पादनीय ढंग से चलाने और रिकॉर्ड करने का सही साधन तैयार है।

## 3. Windows पर वास्तविक TypeScript और Web Build कैसे जाँचें

आवश्यक: प्रोजेक्ट-संगत **Node.js 24.12.0+** और npm, तथा पहली बार आवश्यक पैकेज और आधिकारिक फ़ॉन्ट डाउनलोड करने के लिए इंटरनेट (अथवा पहले से स्थानीय प्रमाणित artifacts)। Phase394 Full Source ZIP extract करने के बाद प्रोजेक्ट रूट में चलाएँ:

```cmd
RUN_PHASE394_FULL_BUILD_WINDOWS.cmd
```

वैकल्पिक कमांड:

```cmd
npm run verify:phase394:probe
npm run verify:phase394:full
```

`--probe` में निर्भरताएँ और फ़ॉन्ट *पहले से उपलब्ध* होने चाहिए। खाली clean source पर पहले सीधे `--full` चलाएँ, क्योंकि वही `npm ci` और font provisioning करता है। `--full` के दौरान फ़ॉन्ट डाउनलोड न हो पाने पर रुकना सही व्यवहार है।

जाँच के बाद `validation/PHASE394_BUILD_EVIDENCE.json` देखें: केवल `result: "PASS"` और प्रत्येक चरण `PASS` होने पर Phase394 का स्थानीय बिल्ड प्रमाणित माना जा सकता है। यदि `BLOCKED` या `FAIL` मिले तो संबंधित `validation/PHASE394_*.log` से त्रुटि पहचानें। `dist/index.html` के बिना उत्पादन बिल्ड को सफल नहीं माना जाएगा।

## 4. अगले सुधार चरण

- **Phase395:** Android Debug APK का वास्तविक निर्माण, स्थापना, फ़ॉन्ट एवं WebView/पीडीएफ दृश्य-जाँच। यह कार्य सफल Phase394 बिल्ड वातावरण से जुड़ेगा।
- **Phase396–397:** अरुण–वरुण–यम तथा गुलिक-मांदी के स्वतंत्र खगोलीय तुलनात्मक परीक्षण।
- आगे Phase393 की रिपोर्ट में दी गई प्राथमिकता-सूची के अनुसार एक-एक दोष।

**रिलीज़ निर्णय:** Phase394 का स्रोत-जाँच प्रावधान जोड़ा गया और dependency-free regression suite पास हुई; **वास्तविक उत्पादन बिल्ड प्रमाणन इस वातावरण में BLOCKED है**।
