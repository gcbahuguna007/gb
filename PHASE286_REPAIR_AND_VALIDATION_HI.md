# Phase286 — संशोधित स्रोत और जाँच रिपोर्ट

**प्रोजेक्ट:** ज्योतिषाचार्य गणेश बहुगुणा (`1.46.52`)  
**आधार:** Phase285 Partial Fixes / Phase284 Full Source Without Fonts  
**दिनांक:** 14 नवंबर 2026  
**रिलीज़ स्थिति:** **RELEASE NOT VERIFIED** — यह परीक्षण हेतु स्रोत-संशोधन है, सत्यापित APK नहीं।

## 1. कार्य जो वास्तविक सोर्स में किए गए

1. **पुराने PDF/AI Copy नियंत्रण:** 52 TSX components से 62 पुराने JSX button/link नियंत्रण निकाले। केवल कुंडली/मिलान के अनुमोदित `ScreenExportMenu` (तीन डॉट) के export विकल्प सुरक्षित रहे। पुराने handlers/गणना engine जानबूझकर नहीं मिटाए गए, ताकि मौजूदा गणना व रिपोर्ट डेटा न टूटे। पुरानी UI को वापस न लाने के लिए `npm run verify:exclusive-export-ui` का TypeScript-AST आधारित gate जोड़ा। यह `prebuild` और CI में चलता है।
2. **कुंडली शेयर modal:** अलग AI quick-copy panel/नियंत्रण हटाया; सामान्य टेक्स्ट कॉपी/शेयर उपलब्ध है। स्वीकृत AI copy कार्य केवल तीन-डॉट मेनू से चलता है।
3. **अन्य export paths:** अंक-ज्योतिष के डाउनलोड किए जाने वाले HTML template से `window.print()` PDF button निकाला। दैनिक पंचांग के निष्क्रिय PDF action bar को हटाया। गैर-PDF JSON/CSV/PNG/सामान्य कॉपी जैसे स्वतंत्र उपकरणों को नहीं हटाया।
4. **फ़ॉन्ट जाँच:** पहले सिर्फ `wOF2`/TTF magic bytes और छोटे आकार के नकली डेटा भी पास हो सकते थे। `scripts/verify-phase285-fonts.mjs` में TTF SFNT tables, offsets, आवश्यक glyph tables तथा WOFF2 header/length की प्रारम्भिक संरचनात्मक जाँच जोड़ी। यह असली Devanagari glyph shaping और Android में render की गारंटी नहीं है।
5. **सूत्र कार्यसूची:** मूल 3,503 सूत्रों को छेड़े बिना 45 REVIEW_DRAFT और 3 SOURCE_CONFLICT की `validation/PHASE286_PRIORITY_EXPERT_QUEUE_48.csv` बनाई। प्रत्येक में ID, पृष्ठ, मूल पाठ, SHA, शेष checks और विशेषज्ञ निर्णय के रिक्त कॉलम हैं। `scripts/build-phase286-expert-queue.mjs` 3,503 की canonical SHA तथा किसी भी अनधिकृत approval/activation को जाँचता है।
6. **Regression tests:** पुराने दो `.mjs` UI source-tests को नई तीन-डॉट नीति के अनुरूप किया; नए Phase286 tests जोड़े। पुराने unsupported controls को पुनः जोड़कर टेस्ट पास नहीं किए गए।

## 2. वास्तविक जाँच-परिणाम

| जाँच | स्थिति |
|---|---|
| `.test.mjs` regression suite (कुल 81 फ़ाइल) | **659/659 पास; शून्य असफल** |
| TSX source UI AST gate | **157 TSX फ़ाइल और 691 button/link nodes की जाँच; पास** |
| `src` + `scripts` TS/TSX/MTS parsing | **788 फ़ाइलें; 0 syntax diagnostics** (सिर्फ parsing, TypeScript typecheck नहीं) |
| मूल 3,503 सूत्र SHA/source integrity | **पास**; canonical SHA `0c94a61543f4ed0500c2dcafd0e92048ee94d79f015b71829f20755c6a149da2` |
| Phase284 25 preliminary cues | **पास**, 7 भावेश संकेत सहित; **0 नए approved rules** |
| 48 सूत्र-विशेषज्ञ प्राथमिकता queue | **बनाई गई**; स्वचालित गणना/फलकथन चालू नहीं की |
| तीन ऑफ़लाइन Noto फ़ॉन्ट | **3/3 अनुपस्थित**; प्रीफ्लाइट अपेक्षा अनुसार असफल |
| सभी 275 `.test.ts` और 1 `.test.tsx` | **पूर्ण रूप से नहीं चल सके**; `tsx`/प्रोजेक्ट dependencies नहीं |
| चयनित 11 `.ts` टेस्ट बिना dependencies | 46 assertions में 34 पास, 12 असफल/अपूर्ण — पुराने UI अपेक्षा-विरोध तथा अनुपस्थित dependencies/build artifacts सहित; पूर्ण सूट का विकल्प नहीं |
| TypeScript semantic/type checking | **नहीं चल सकी**, project typings अनुपस्थित |
| वास्तविक `npm ci`, Vite production build | **नहीं हो सके**; ऑफ़लाइन cache अपूर्ण, नेटवर्क DNS अनुपलब्ध |
| Android APK और वास्तविक उपकरण | **नहीं जाँचा**; सही SDK/build environment आवश्यक |

## 3. शेष कमियाँ, जिन्हें छिपाया नहीं गया

- यह स्रोत ZIP **Without Fonts** है; इसमें `public/fonts/NotoSansDevanagari-Regular.ttf`, `public/assets/fonts/NotoSansDevanagari-Variable.woff2` और `public/assets/fonts/NotoSansDevanagari-Latin-Variable.woff2` **शामिल नहीं**। फ़ॉन्ट की अधिकृत प्रतियाँ लगाने के लिए `PHASE285_FONT_TEST_RELEASE_PREP_HI.md` देखें। असली PDF में Hindi glyph shaping/embedded font और पृष्ठ-संख्या जाँचना ज़रूरी है।
- Node.js `24.12.0+`, सभी npm dependencies और Android SDK/Java environment में `npm ci`, `npm run lint`, `npm test`, `npm run build`, `npm run android:sync` तथा Android debug APK का असल परीक्षण करना शेष है। इस रनटाइम में केवल Node `22.16.0` है।
- ज्योतिष सूत्रों में **2,849 व्याख्या लंबित**, **45 मसौदे**, **3 स्रोत-विरोध** और **606 स्रोत-संदर्भ** हैं। `25` केवल प्रारम्भिक गणनात्मक संकेत हैं, 3,503 पूर्ण verified predictions नहीं। शास्त्रीय स्रोत, स्वतंत्र चार्ट-फिक्सचर और विशेषज्ञ स्वीकृति के बिना इन्हें स्वचालित सक्रिय करना अनुचित है।
- पहले मौजूद export-handler functions में से कुछ अब UI से अप्राप्य हैं; उन्हें हटाने से पहले dependent calculations और पूरा TypeScript test संग्रह चलाना आवश्यक है। AST source gate JavaScript से गतिशील रूप से बनाए गए सभी संभावित export रास्तों का वास्तविक डिवाइस-स्तर का प्रमाण नहीं है।

## 4. पूर्ण release के लिए आदेश

```sh
# Node 24.12.0+ का उपयोग करें
npm ci
npm run install:fonts -- /path/to/authorized-fonts
npm run verify:exclusive-export-ui
npm run verify:fonts
npm run index:phase286-review
npm run lint
npm test
npm run build
npm run android:apk:check
npm run android:sync
cd android && ./gradlew :app:assembleDebug
```

**मूल Phase284/285 ZIP को ओवरराइट नहीं किया गया।** कोई फ़ॉन्ट बाइनरी या Android APK इस पैकेज में जोड़ा/गढ़ा नहीं गया।
