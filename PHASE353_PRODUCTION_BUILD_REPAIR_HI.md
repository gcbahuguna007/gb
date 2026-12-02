# JGB Phase353 — Production Build API / Export Gate सुधार

## समस्या और समाधान

1. **TypeScript 7 API टूटना:** `verify-phase286-exclusive-export-ui.cjs` पहले TypeScript 7.0.2 के मुख्य पैकेज से `ts.ScriptTarget.Latest`/`createSourceFile` इस्तेमाल कर रहा था। इस पैकेज में पुराना AST compiler API उपलब्ध नहीं है। `typescript-compiler-api` alias से निश्चित `typescript@5.9.3` केवल AST सत्यापन के लिए इस्तेमाल किया गया है; प्रोजेक्ट का मुख्य `typescript@7.0.2` और `lint`/`tsc` अलग रहते हैं। `package.json` और `package-lock.json` एक-दूसरे से मेल खाते हैं। अगर AST पैकेज गायब हो तो अब साफ error मिलता है।
2. **इसके बाद सामने आए दो export-policy violations:** `SutraOneClick3503Panel.tsx` का स्रोत-साक्ष्य Unicode PDF और `VastuHouseSurveyView.tsx` का वास्तु रिपोर्ट प्रिंट, दोनों अलग specialist workflows हैं। इनके मौजूदा कार्य बिना हटाए संबंधित **रिपोर्ट विकल्प** मेनू के अंदर रखे गए हैं। Kundli/Milan के PDF/AI export अब भी अपने निर्धारित 3-dot मेनू में रहते हैं।
3. **AST release gate की सीमित छूट:** दो specialist मेनू के लिए file, button test-id और parent `details` menu test-id, तीनों की सख्त जाँच है। किसी अन्य screen या नए PDF/AI control को सामान्य छूट नहीं है। गलत, duplicate या menu के बाहर के controls block किए जाते हैं।
4. **Regression tests:** compiler compatibility, unauthorized PDF/AI, malformed JSX, specialist menus के valid/invalid cases और असली source के लिए tests जोड़े गए हैं।
5. **Windows के लिए आसान web build:** `BUILD_JGB_WEB_PHASE353_WINDOWS.cmd` सही Node version की पुष्टि करता है, clean `npm ci`, TypeScript lint और production build चलाता है।

## नए source पर किए गए सत्यापन

- AST export-policy gate: PASS — 162 TSX files, 729 button/link nodes.
- Regression test: `src/tests/phase353CompilerApiGate.test.mjs`: 6/6 PASS.
- Phase260D, 286, 306 और Vastu से जुड़े चुने गए tests: 62/62 PASS.
- अतिरिक्त Vastu Phase344/345/353: 25/25 PASS.
- TypeScript 5.8 (इस मशीन में उपलब्ध parser) से `src/` एवं `scripts/` की 1128 code files की parsing: 0 syntax errors.
- Package/lock verification: `typescript=7.0.2`, AST alias `typescript-compiler-api=5.9.3` resolve होने के लिए configured.

**महत्वपूर्ण सीमा:** यह जाँच करने वाला वातावरण Node 22.16.0 पर चलता है; प्रोजेक्ट के लिए Node 24.12.0+ आवश्यक है। इस वातावरण में `npm ci` के लिए network उपलब्ध नहीं और `node_modules` भी नहीं हैं। इसलिए इस मशीन पर पूरा TypeScript 7 lint, `npm run build` और Android APK build फिर से चलाना संभव नहीं हुआ। ऊपर की सफलता को पूर्ण production build / APK सफलता न मानें। AST tests यहाँ उपलब्ध TypeScript 5.8.3 parser की मदद से हुए; clean install में alias TypeScript 5.9.3 उपलब्ध होगा।

### Fonts की आवश्यकता

प्राप्त source archive में आधिकारिक font binaries नहीं हैं। Production build का `prepare:fonts` चरण online host पर आधिकारिक 9 font files व licenses स्थापित करता है, फिर `verify:fonts:all` सख्ती से सत्यापित करता है। **Offline clean build में fonts अनुपस्थित हों तो build रुकेगा**; वह अलग runtime API bug नहीं है। Fonts जाँच को bypass न करें। Windows build के पहले इंटरनेट कनेक्शन रखें।

## सही build क्रम

Windows में source ZIP को extract करके प्रोजेक्ट root में `BUILD_JGB_WEB_PHASE353_WINDOWS.cmd` चलाएँ। या CMD/Terminal में:

```bat
node --version
npm ci
npm run lint
node --test src/tests/phase353CompilerApiGate.test.mjs
npm run build
```

न्यूनतम Node **24.12.0**, और package-lock के अनुसार `npm ci` आवश्यक है। पुराने `node_modules` अथवा अलग TypeScript compiler dependency से compiler gate की compatibility न जाँचें। किसी त्रुटि के समय अंतिम console output सुरक्षित रखें।

## Source files बदले गए

- `package.json`, `package-lock.json`, `scripts/check-phase287-toolchain.mjs` — TypeScript API patch में बदलाव।
- `scripts/verify-phase286-exclusive-export-ui.cjs` — compiler alias, informative failure और restricted specialist-menu allowance।
- `src/components/SutraOneClick3503Panel.tsx` और `src/components/VastuHouseSurveyView.tsx` — रिपोर्ट विकल्प के अंदर पुराने export/print actions।
- `src/engine/exportMenuPolicy.ts` — policy की सीमा स्पष्ट।
- `src/tests/phase353CompilerApiGate.test.mjs` — अतिरिक्त सुरक्षा परीक्षण।
- `BUILD_JGB_WEB_PHASE353_WINDOWS.cmd` — Windows web production build सहायता।

कुंडली गणना, वास्तु गणना, PDF engine, दूसरे widgets, Android source और अन्य मौजूदा modules नहीं बदले गए हैं।
