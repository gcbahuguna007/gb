# चरण 387 — AI कॉपी जन्म-पंचांग एवं गण–नाड़ी मिलान सुधार

आधार: JGB Phase386 Full Source (v1.46.66) → Phase387 (v1.46.67)

## दोष 1: जन्म-पंचांग छूट जाता था

मूल कारण: `src/utils/kundliShareUtils.ts` में AI कॉपी का जन्मतिथि parser केवल `DD-MM-YYYY` स्वीकार करता था, जबकि `KundliManagerView` जन्मतिथि को `DD/MM/YYYY` में देता है। इससे `birthPanchang` null हो जाता और पंचांग अंगों की जगह `गणना उपलब्ध नहीं` आता।

सुधार:
- `parseAndValidateLocalDateParts` से DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD और ISO टाइमस्टैम्प-उपसर्ग मान्य किए गए। अमान्य कैलेंडर दिनांक स्वीकार नहीं होता।
- `parsedBirthDate` के वैध UTC जन्मक्षण का उपयोग प्राथमिकता से होता है; सिर्फ दिनांक और स्थानीय समय उपलब्ध हों तो `localTimeToUtc` द्वारा वही जन्मक्षण निकाला जाता है। IANA DST fold/gap को अनुमान से नहीं भरा जाता।
- जन्म क्षण के स्थानीय कैलेंडर दिनांक और दर्ज जन्मतिथि में विरोध होने पर AI कॉपी त्रुटि देती है, गलत दिनांक नहीं चुनती। यदि प्रदर्शन-तिथि का प्रारूप खराब हो पर वैध जन्मक्षण मौजूद है, स्थानीय दिनांक उससे पुनः लिया जाता है।
- `calculateDailyPanchang` से दिन/सूर्योदय संदर्भ और `calculateSankalpInstantAngas` से जन्म समय की तिथि, नक्षत्र, योग, करण; प्रातः सूर्योदय से पहले का हिन्दू वार `calculateDailyPanchang(Date, ...)` के अनुसार।
- यदि केवल दिनांक है और जन्मक्षण/समय नहीं है, सूर्योदय-आधारित पंचांग को **सूर्योदय-आधारित** नाम से चिह्नित किया जाता है, जन्मक्षण कहकर नहीं।
- AI के पठनीय टेक्स्ट तथा संरचित JSON में `birthPanchang` जोड़ा गया; उपयोग हुए पंचांग अयनांश को स्पष्ट रूप से **लाहिड़ी** चिह्नित किया गया।
- KundliManager से शहर का IANA timezoneId भी AI payload में भेजा गया। पुरानी संग्रहीत कुंडलियों में इस विकल्प के न होने पर वैध timezoneOffset प्रयुक्त होगा।

## दोष 2: गण तथा नाड़ी गलत

मूल कारण: `nakshatraIndex % 3` (गण/नाड़ी) शास्त्रीय 27-नक्षत्र सूची का प्रतिनिधित्व नहीं करता था। यह गण में 15/27 और नाड़ी में 8/27 नक्षत्रों के लिए मिलान इंजन से अलग था।

सुधार: दोनों वर्गीकरण अब `matchmakingEngine.ts` की `NAKSHATRA_GANA`, `NAKSHATRA_NADI`, `GANA_HINDI`, `NADI_HINDI` तालिकाओं से सीधे निकलते हैं। मान्य नक्षत्र क्रमांक (0–26) नहीं होने पर काल्पनिक वर्गीकरण के बजाय त्रुटि दी जाती है। मिलान इंजन की स्वयं की गणना/तालिकाएँ अपरिवर्तित हैं।

## बदलाव

1. `src/utils/kundliShareUtils.ts`: एकल आधिकारिक वर्गीकरण, मान्य DOB parser, जन्मक्षण पंचांग, संरचित डेटा।
2. `src/components/KundliManagerView.tsx`: timezoneId अग्रेषित; AI export cache version बढ़ाया गया।
3. `src/tests/phase387AiPanchangGanaNadi.test.ts`: 27 नक्शत्र, 3 DOB प्रारूप, जन्मक्षण/UTC fallback, गलत तिथि, DST fold पर regression tests।
4. `package.json`, `package-lock.json`: संस्करण 1.46.67।

## सत्यापन एवं शेष जाँच

- संशोधित TS/TSX फ़ाइलों की TypeScript AST सिंटैक्स-जाँच: **PASS** (सिस्टम में उपलब्ध TypeScript 5.8.3)।
- मूल 27-नक्षत्र तालिकाओं और वास्तविक बदले हुए helper को पृथक JS sandbox में चलाकर मिलान: **PASS**; पुराने `% 3` की असंगति क्रमशः **15 और 8** पुष्ट।
- साझा `parseAndValidateLocalDateParts` को पृथक sandbox में जाँचकर DD/MM/YYYY, DD-MM-YYYY, ISO एवं अमान्य leap date का परीक्षण: **PASS**।
- पूर्ण TypeScript typecheck, Node24 + निर्भरता-आधारित test suite, `npm run build`, वास्तविक UI, Android APK और स्वतंत्र खगोलीय मिलान: **इस परिवेश में सत्यापित नहीं**। इस स्रोत का Node इंजन >=24.12.0 है, जबकि उपलब्ध Node 22.16.0 है; npm dependency installation पूर्ण नहीं हुई। regression tests जोड़े गए हैं, किन्तु चलाए नहीं जा सके।

जब Node.js >=24.12.0 और dependencies उपलब्ध हों, तब:

```bash
npm ci
npm run lint
node --import tsx --test src/tests/phase387AiPanchangGanaNadi.test.ts src/tests/kundliFullAiCopyPhase138.test.ts src/tests/completeKundliAiExport.test.ts
npm run build
```

सावधानी: एकल AI कॉपी के लिए सूर्यादि पंचांग गणनाएँ लाहिड़ी पर आधारित हैं; अन्य चुना हुआ कुंडली अयनांश होने पर चुने हुए अयनांश और पंचांग अयनांश की गणनाओं में अंतर संभव है।
