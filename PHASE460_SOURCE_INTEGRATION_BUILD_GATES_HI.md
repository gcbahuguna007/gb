# Phase 460 — PDF दृश्यता एकीकरण, स्रोत-अंतर और Release Gates

**आधार (वास्तविक पूर्ण ZIP):** `JGB_Phase459_Visibility_Risk_Hardening_Full_Source.zip`, संस्करण **1.48.108 / Android versionCode 155**।  
**इस चरण का स्रोत संस्करण:** **1.48.109 / Android versionCode 156**।  
**स्थिति:** स्रोत और व्यापक dependency-free regression परीक्षण पास; पूर्ण web build, Android APK और असली PDF visual QA **अब भी अवरुद्ध / शेष**। इसे प्रमाणित Android रिलीज़ न कहा जाए।

## 1. दो Phase459 रिपोर्टों का reconciliation

- उपलब्ध मुख्य Phase459 Full Source ZIP में `pdfExtraVisibilitySafety.ts`, A4 18/46 पृष्ठों का दृश्यता ओवरले, Unicode PDF की अलग अतिरिक्त-बिंदु सारणी, v1/v2 backup rollback और print-snapshot सुरक्षा **मौजूद** थे।
- अलग `PHASE459_VISIBILITY_PDF_QA_REPORT_HI.md` दस्तावेज़ में `extraPointPresentation.ts` और `phase459PdfGroupVisibility.test.mjs` का उल्लेख है, **लेकिन ये फाइलें उपलब्ध Phase459 मुख्य Full Source ZIP में नहीं मिलीं**। इसलिए उस अलग कार्य-पैकेज के स्रोत का exact merge/bytewise verification संभव नहीं है।
- इस Phase460 स्रोत में उसी आवश्यकता को उपलब्ध मुख्य ZIP पर **स्वतंत्र रूप से** लागू किया गया: `extraPointPresentation.ts` की कड़ी allowlist/evidence gate, Unicode PDF के D1 चार्ट में उपयुक्त अतिरिक्त लेबल और नई परीक्षण फाइल। यह दावा नहीं है कि अनुपलब्ध दूसरे स्रोत-पैकेज की हर फाइल byte-for-byte merge की गई।

## 2. किए गए सीमित स्रोत-सुधार

1. **`src/engine/extraPointPresentation.ts` (नई):** सिर्फ `uranus, neptune, pluto, gulika, mandi` के वास्तविक गणना से प्राप्त बिंदुओं की रक्षा: सही group, canonical नाम, सीमित निरयण देशांतर, देशांतर-संगत राशि व अंश, प्रमाण-विधि, duplicate निषेध। बाहरी/अन्य उपग्रहों को नहीं अपनाता। शून्य/अप्रमाणित स्रोत बिंदु पर कोई अनुमान नहीं।
2. **`src/engine/extraBodyPdfOverlay.ts`:** PDF को मिलने वाले वास्तविक extra points पर केंद्रीय evidence gate लागू। पुराने `calculateLagnaExtras()` की गणना बिल्कुल वैसी ही रहती है।
3. **`src/engine/vedicUnicodePdfEngine.ts`:** D1 वेक्टर मॉडल के प्रस्तुति-चरण में पाँच चयनित वास्तविक बिंदुओं के लेबल जोड़ना; Main Settings की चालू स्थिति को अंतिम builder में भी फिर पढ़ना। अतिरिक्त गणना-विधि वाली अलग सारणी कायम। D9, चन्द्र और अन्य Dn चार्टों की मौलिक प्रस्तुति अपरिवर्तित।
4. **`src/engine/pdfGeneratorEngine.ts`:** Phase402 के **पहले से उपलब्ध** `drikNatureUncertainIds` और `bhavaDrishtiUncertainIds` को PDF की चेतावनी-पंक्तियों में स्पष्ट दिखाया। मूल Shadbala/Bhavabala अंक, ग्रह, दशा और गणना नहीं बदली।
5. **पुराने परीक्षणों की न्यूनतम समीक्षा:** Phase398, 401, 402 के `|shadbala:p402` की पुरानी गिनती `2` अपेक्षित थी, जबकि Phase458/459 में केवल एक वास्तविक साझा कैश कॉल-साइट थी। इसे स्रोत-संगत `1` में बदला। Phase423 के Back की जगह Phase441 का Close, और Phase424/426 के स्थिर `1.46.x` constraints को वास्तविक SemVer न्यूनतम सीमा से बदला; native version equality checks सुरक्षित रखे। यह सिर्फ test assertions का समायोजन है।
6. **`package.json`, `package-lock.json`, `android/app/build.gradle`:** सिर्फ app/versionCode वृद्धि; dependencies और calculation modules नहीं बदले।

## 3. पास परीक्षण — स्पष्ट प्रमाण सीमाएँ

- **496/496** (71 चुनी हुई dependency-free `.test.mjs` फाइलें, Phase385–460 सहित) — पूर्णतः पास। इसमें Phase398, Phase401, Phase402 और Phase460 के टेस्ट शामिल हैं। **यह पूरे npm/React/Android runtime suite का पर्याय नहीं है।**
- Phase460 + Phase398 + Phase458 + Phase459 के **39/39** केंद्रित टेस्ट पास (बम्प से पहले); नए Phase460 अकेले **10/10**।
- TypeScript parser: चार मुख्य बदली TS फाइलों के **0 syntax diagnostics**। यह पूर्ण TypeScript semantic type-check नहीं है।
- Version sync: `1.48.109`, Android `156` — पास।

## 4. वास्तविक build / release blockers

| Gate | परिणाम | साक्ष्य |
|---|---|---|
| Node.js | **BLOCKED** | वर्तमान Node **22.16.0**, अपेक्षित **>=24.12.0** |
| npm packages | **BLOCKED** | `typescript-compiler-api`, `tsx`, `vite`, React, Capacitor, Firebase आदि आवश्यक dependencies उपलब्ध नहीं |
| Fonts | **BLOCKED** | आधिकारिक नौ `Noto Sans Devanagari`, `Vesper Libre`, `Sumana` assets: **0/9** |
| `npm run lint` | **BLOCKED** | ऊपर बताए toolchain/dependencies के कारण prelint में रुका |
| `npm run build` | **BLOCKED** | prebuild fonts verification से रुका; `dist` प्रमाणित नहीं |
| Android APK | **BLOCKED** | Phase395 probe में Android SDK/API prerequisites अवरुद्ध; वास्तविक APK नहीं बना |
| वास्तविक PDF दृश्य परीक्षण | **NOT RUN** | 18/46 A4 तथा Unicode PDF के चार संयोजन, fonts/wrapping/page count/print/share शेष |

लॉग: `validation/phase460/`। Windows हेतु प्रोजेक्ट की जड़ में **`VERIFY_PHASE460_WINDOWS.cmd`** उपलब्ध है। फॉन्ट placeholder या synthetic APK से pass घोषित नहीं करना है।

## 5. जोखिम रजिस्टर — शेष

| जोखिम | स्थिति | आगे का Gate |
|---|---|---|
| P0 — असंगत Phase459 कार्य-पैकेज | **आंशिक समाधान** | व्यवहार दोबारा लागू; अलग PDF-QA कार्य-पैकेज का मूल source ZIP मिलने पर diff जरूरी |
| P0 — TypeScript/Web build अवरुद्ध | **खुला** | Node24.12+, `npm ci`, अधिकृत नौ fonts, `npm run lint`, `npm run build` |
| P0 — Android APK अनुपलब्ध | **खुला** | SDK API36, Capacitor sync, real APK, cold-start/offline testing |
| P0 — PDF दृश्यता 4 अवस्थाएँ | **स्रोत/यूनिट पास, डिवाइस शेष** | OFF/OFF, ON/OFF, OFF/ON, ON/ON पर A4 + Unicode PDF visual QA |
| P1 — गलत/अन्य अतिरिक्त बिंदु PDF में आना | **स्रोत gate लागू** | वास्तविक astronomy-engine runtime, सही sign/longitude provenance |
| P1 — मूल नवग्रह / शड्बल गणना बदलना | **स्रोत diff सुरक्षित** | स्वतंत्र गणना/Swiss runtime tests उचित toolchain पर |
| P1 — Phase398 पुराना count-failure | **स्थिर source-test repair** | वास्तविक Shadbala result regression अभी deployment पर आवश्यक |
| P2 — PDF छोटे चार्ट में नामों की भीड़ | **खुला** | मोबाइल 320–768 px, 18/46 A4, Unicode rendering visual QA |

## 6. अगला चरण

**Phase461:** Phase460 का verified build environment उपलब्ध होने पर दोनों PDF मार्ग और D1/Dn की चारों अवस्थाओं का वास्तविक Android/WebView visual acceptance, chart label overlap, 18/46 पृष्ठ संख्या, PDF वर्तमान सेटिंग consistency और download/share confirmation।

**आवश्यक सुरक्षा:** `astronomy.ts`, `lagnaExtrasEngine.ts`, `lagnaExtrasMath.ts`, `upagrahaBoundaryMath.ts`, `vargaEngine.ts`, `shadbalaEngine.ts`, `dashaEngine.ts`, `VimshottariToolView.tsx`, `vimshottariReference.mjs` और मूल जन्मकुंडली/पंचांग गणनाएँ इस चरण में **बिना परिवर्तन** रखी गई हैं।
