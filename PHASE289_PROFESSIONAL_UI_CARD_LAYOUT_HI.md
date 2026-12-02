# Phase289 — प्रोफेशनल UI, कार्ड आकार और Responsive Layout

**बेस:** Phase288 का पूर्ण सोर्स। इस चरण में केवल डिज़ाइन, कार्ड लेआउट और संबद्ध regression assertions बदले गए हैं। **यह APK या अंतिम production-certified रिलीज़ नहीं है।**

## किए गए बदलाव

1. **होम डैशबोर्ड:** आठ कार्ड (सात मुख्य सेवाएँ + सेटिंग) में समान सतह, सूक्ष्म shadow, संतुलित border, छोटे मोबाइल पर सही अंतर, और चयन/focus की स्पष्ट स्थिति। Saved card size, alignment, density, corner radius और icons/labels सेटिंग बरकरार। 320–639px में 2-column, सामान्य tablet/desktop पर 4-column; उपयोगकर्ता का चुना layout mode अभी भी लागू होता है।
2. **आज का पंचांग:** पहले लगभग सपाट/पारदर्शी summary को readable panel; तिथि, नक्षत्र, सूर्योदय और सूर्यास्त को अलग संतुलित छोटे कार्ड में व्यवस्थित किया। मोबाइल पर 2 और बड़ी स्क्रीन पर 4 कॉलम।
3. **सभी टूल्स/Settings:** छोटे Android फ़ोन के लिए एक कॉलम में पूरे नाम/विवरण; tablet में 2, desktop में 3 कॉलम। Tools का search, filters, category grouping, saved order, routes, Close/Back और appearance preview नहीं बदले।
4. **महत्त्वपूर्ण मॉड्यूल:** कुंडली मिलान के वर/वधू फ़ॉर्म, संकल्प के मुख्य पैनल, तथा शुभ मुहूर्त के चुनिंदा पैनल/परिणाम-कार्ड में एकसमान radius, surface और हल्की elevation। महत्त्वपूर्ण warning/highlight/status के भीतर सामग्री सुरक्षित।
5. **पूरे ऐप में readability:** पुरानी CSS की वह blanket rule हटाई जो अन्य स्क्रीन के `bg-white` वाले card/section को लगभग पारदर्शी बना देती थी। इसलिए बाकी मॉड्यूल अपने पहले से निर्दिष्ट readable content panels वापस दिखा सकते हैं। Screen content, inputs, print pages, SVG Kundli charts, compass sensor display, dialogs और data logic नहीं बदले।
6. **Accessibility:** `:focus-visible`, reduced-motion, छोटे स्क्रीन पर text wrapping, touch-friendly control, viewport width और theme palette variables बरकरार/बेहतर।

## फ़ाइल परिवर्तन

- `src/index.css`
- `src/components/HomePageHub.tsx`
- `src/components/ShubhMuhuratViewer.tsx`
- `src/components/SankalpViewer.tsx`
- `src/components/KundliMatchmakingView.tsx`
- `src/engine/customizationEngine.ts` (**केवल UI layout selector**)
- `src/tests/phase231WatermarkClearLayout.test.mjs` (**पुरानी पारदर्शिता अपेक्षा आधुनिक की**)
- `src/tests/phase289ResponsiveUi.test.mjs` (**8 नए regression टेस्ट**)

## वास्तविक सत्यापन

| जाँच | परिणाम |
|---|---|
| `.mjs` regression suite | **681/681 पास** |
| चयनित TypeScript UI टेस्ट | **23/23 पास** |
| `src/` और `scripts/` की TypeScript/TSX/MTS AST syntax | **788 फ़ाइलें, 0 parsing errors** |
| CSS stylesheet parser | **0 errors** |
| Phase288 की तुलना में बदलते/नए कोड | **7 पुराने बदले, 1 नई test फ़ाइल**; कोई फ़ाइल हटाई नहीं |
| ज्योतिष गणना engines (customization के अतिरिक्त) | **अपरिवर्तित** |
| मूल `public/apa-sutra/` corpus, reference सामग्री एवं Android स्रोत | **अपरिवर्तित** |

## जो सत्यापन अभी शेष है

- सभी `.ts`/`.tsx` tests और `tsc --noEmit` के लिए पूर्ण npm dependencies चाहिए।
- `npm run build`/`npm ci` इस वातावरण में सफल नहीं हुए थे; इसलिए Phase289 production build सफल होने का दावा नहीं है।
- **वास्तविक Android डिवाइस** पर 320/360/390dp, landscape, system font scaling, 4 palette themes और bottom safe-area की visual QA बाकी है।
- ZIP में फ़ॉन्ट binaries अभी भी नहीं हैं; Phase287 का आधिकारिक फ़ॉन्ट setup workflow बरकरार है।
- 3,503 सूत्रों की शास्त्रीय विशेषज्ञ समीक्षा इस UI बदलाव में शामिल नहीं है।

## रिलीज़ से पहले Windows पर सत्यापन

1. Node.js 24.12+ और पूर्ण नेटवर्क/निर्भरता के साथ `npm ci`।
2. `npm run setup:fonts` और `npm run verify:fonts`।
3. `npm run lint`, `npm test`, `npm run build`।
4. `npm run android:sync` के बाद Android Studio से APK और वास्तविक मोबाइल visual QA।

**नोट:** पुराने PDF/AI Copy नियंत्रण वापस नहीं जोड़े गए। इनका स्थान कुंडली व मिलान के शीर्ष तीन-डॉट मेनू में ही रखा है।
