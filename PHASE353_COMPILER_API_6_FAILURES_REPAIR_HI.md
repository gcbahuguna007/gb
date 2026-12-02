# Phase353: छह compiler-API test failures — कारण, सुधार और सत्यापन

दिनांक: 16 नवंबर 2026

## मूल समस्या

`src/tests/phase353CompilerApiGate.test.mjs` के छह tests, `scripts/verify-phase286-exclusive-export-ui.cjs` के आरम्भ में `require('typescript-compiler-api')` उपलब्ध नहीं होने के कारण असफल थे। वे वास्तविक PDF/AI UI policy जाँच तक पहुँचे ही नहीं। ये छह अलग production feature दोष नहीं थे।

`package.json` और lockfile में `typescript-compiler-api` की `npm:typescript@5.9.3` alias dependency **पहले से मौजूद** है; GitHub CI / Windows release पर `npm ci` से इसे इंस्टॉल करना अभी भी अनिवार्य है। TypeScript 7.0.2 का मुख्य entry point पुराना Compiler API नहीं देता।

## बदलाव

1. `scripts/verify-phase286-exclusive-export-ui.cjs`: pinned `typescript-compiler-api` को प्राथमिकता; यदि वह उपलब्ध न हो, तो स्थानीय `typescript` 5.8.x या 5.9.x के वास्तविक, समर्थित AST API का नियंत्रित fallback।
2. संस्करण, `createSourceFile`, JSX AST predicates, `ScriptTarget` और `ScriptKind` का fail-closed verification। TypeScript 7 का default API या missing/incompatible module होने पर gate FAIL होगा, PASS नहीं।
3. `src/tests/phase353CompilerApiResolution.test.mjs` में तीन regression tests: असली compatible fallback, TypeScript 7 अस्वीकार, दोनों modules गायब होने पर अस्वीकार।
4. मूल UI policy (अनधिकृत PDF/AI controls रोकना, malformed JSX अस्वीकार करना, निर्दिष्ट specialist menu) अपरिवर्तित है। कोई test skip/disable नहीं किया गया।

## निष्पादित जाँच

- पहले फेल होने वाले छह tests: **6 PASS / 0 FAIL** (स्थानीय TypeScript 5.8.3 के साथ)।
- नए तीन tests: **3 PASS / 0 FAIL**।
- सभी उपलब्ध `.mjs` tests: **1,285 PASS / 0 FAIL** (`node --experimental-strip-types --test src/tests/*.test.mjs`)।
- AST gate: **PASS; 162 TSX files / 729 link/button nodes**।
- `node --check` JS syntax check: PASS।
- सभी `.mjs` tests Node.js 22.16.0 पर चलाए गए; स्थानीय TypeScript 5.8.3 (global installation) था।

## स्पष्ट सीमाएँ

- **पूरा `npm test` (TypeScript/TSX tests) और `npm run build` यहाँ PASS प्रमाणित नहीं हैं**। इस वातावरण में Node 24.12.0+, npm dependency tree और नौ font binaries अनुपलब्ध हैं, तथा npm registry DNS से पहुँचा नहीं जा सका।
- ZIP अभी भी **source-only** है; 9 font binaries, `node_modules`, generated `dist/` और Android SDK cache इसमें शामिल नहीं हैं। पिछली font-audit चेतावनी कायम है।
- पहले उल्लेखित **112 full-suite failures के प्रत्येक कारण का समाधान प्रमाणित नहीं**; पूरा suite और उसका वास्तविक log आवश्यक है।
- यह सुधार missing dependency के लिए सुरक्षित, compatible fallback है; release reproducibility के लिए Node 24.12.0+ पर `npm ci` द्वारा pinned compiler API और बाकी dependencies आवश्यक हैं।

## Release पर अनिवार्य कमांड

```bash
npm ci
npm run lint
npm run build
npm run android:sync
npm test
```

पहले generated outputs बनने की CI ordering पिछले phase के अनुसार कायम है। कोई failure आने पर CI logs से अलग root-cause triage करें; केवल चुने हुए पास tests को release PASS न मानें।
