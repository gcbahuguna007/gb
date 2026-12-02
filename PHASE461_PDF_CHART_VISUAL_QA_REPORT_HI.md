# Phase 461 — अतिरिक्त ग्रह/उपग्रह PDF चार्ट पठनीयता और दृश्यता QA

**आधार:** वास्तविक Phase460 Full Source ZIP / वर्कट्री, `1.48.109`, Android `versionCode 156`।
**नया स्रोत:** `1.48.110`, Android `versionCode 157`।
**रिलीज़ स्थिति:** स्रोत सुधार और लक्षित/चयनित regression परीक्षण पास। पूर्ण TypeScript, production build, वास्तविक ऐप A4 18/46 पृष्ठ और Android PDF का सत्यापन **अभी नहीं हुआ**।

## 1. वास्तविक सुधार

1. **A4 में हिंदी अतिरिक्त ग्रह नाम:** `buildHousePlanetsMap` पहले केवल `GRAHA_ABBR[p.name] || p.name.substring(0,2)` पढ़ता था, जबकि अतिरिक्त बिंदु सही `customChartLabel` के साथ आते हैं। इसलिए A4 में `Ur`, `Ne`, `Pl` या अधूरे नाम आने का जोखिम था। अब नया pure presentation helper `chartPointDisplayLabel()` सबसे पहले गणना से प्राप्त अनुमत `customChartLabel` पढ़ता है। मूल नवग्रह का मानक संक्षेप पहले जैसा है। अतिरिक्त बिंदु `अरु`, `वरु`, `यम`, `गुलि`, `मां` होते हैं।
2. **भीड़ वाले 200x200 SVG:** छोटे भाव में पहले 6 बिंदु तक 3+3 करके दो पंक्तियाँ बनती थीं; इससे तिरछी सीमाओं/राशि संख्या से टकराव संभव था। नया `compactPrintableHouseLabels()` अधिकतम **दो छोटे टोकन प्रति पंक्ति**, दो पंक्तियाँ और आवश्यक होने पर `+N` गिनती दिखाता है। उदाहरण: 8 बिंदुओं पर `सू चं` तथा `मं +5`। मूल सभी नाम, वक्री/अस्त और अंश SVG `<title>` में पूर्ण रहते हैं। प्रिंट में `title` पर्याप्त नहीं, इसलिए अगले नियम को भी जोड़ा गया।
3. **वर्ग चार्ट में प्रिंट पर पठनीय लीजेंड:** पृष्ठ 3 के D9 और पृष्ठ 4–7 के उपलब्ध, समर्थित Dn चार्टों के नीचे चुने हुए अतिरिक्त बिंदुओं का `नाम–D-वर्ग राशि` सारांश जोड़ा गया। किसी Dn डिग्री को D1 से कॉपी करके नहीं दिखाया जाता। अनुपलब्ध/अप्रमाणित वर्ग पर अनुमानित ग्रह-राशि नहीं दिखती।
4. **A4 पृष्ठ 3 की अतिरिक्त-सारणी:** लंबे नामों में टक्कर कम करने के लिए `leading-tight break-words` जोड़ा गया। मूल ग्रहों की विस्तृत सारणी/शड्बल अंक और गणना अपरिवर्तित।
5. **पुराने Phase428 और PDF layout टेस्ट:** नया pure presentation helper पढ़ने के अनुरूप अपेक्षाएँ बदलीं; वक्री `*`, अस्त `^` और पूर्ण विवरण की पुष्टि बनी रही।

## 2. source / browser परीक्षण प्रमाण

- 72 प्रासंगिक dependency-free `.test.mjs` फाइलें (Phase385–461), **505/505 पास** (नया Phase461: 9 नए टेस्ट)।
- TypeScript parser: बदली हुई `kundli46PageEngine.ts`, `Kundli46SvgCharts.tsx`, `Kundli46PageDocument.tsx`, और पुराने print-layout TS test में **0 syntax errors**। पूर्ण semantic `tsc` नहीं चल पाया।
- Chromium/Playwright synthetic fixture: **4 दृश्यता अवस्थाएँ × 5 viewport = 20** no-horizontal-overflow smoke checks, सीमा 320/360/375/412/768 px। SVG में दो पंक्ति सीमाएँ जाँची गईं।
- Chromium synthetic A4 print smoke: **18 और 46 पृष्ठ के नमूना PDF** उत्पन्न कर PyMuPDF से वास्तविक page_count और पाठ सत्यापित किया। अलग 3x3 Dn legend test-sheet भी **एक A4 पृष्ठ** में समाई।
- **यह आवश्यक स्पष्ट अंतर है:** उपरोक्त browser/PDF fixture केवल उपयोग किए गए chart geometry और छपाई के व्यवहार का कृत्रिम rehearsal है; यह React/Android में बनी वास्तविक ज्योतिष PDF या वास्तविक ग्राहक कुंडली नहीं है। इसका pass **वास्तविक 18/46-page app PDF प्रमाणन का विकल्प नहीं**। Synthetic PDF में उपयुक्त सिस्टम Noto Devanagari का उपयोग हुआ, मूल ऐप के नौ फॉन्ट अनुपलब्ध हैं।
- परिणाम: `validation/phase461/` में `browser_layout_matrix.json`, टेस्ट/गेट लॉग, नमूना स्क्रीनशॉट और स्पष्ट `FIXTURE_ONLY_*.pdf` उपलब्ध। `scripts/phase461_browser_layout_smoke.py` और `scripts/phase461_varga_grid_smoke.py` वैकल्पिक स्थानीय browser-rehearsal स्क्रिप्टें हैं।

## 3. वास्तविक अवरोध

| Gate | स्थिति |
|---|---|
| `npm run lint` | BLOCKED: Node 22.16.0; अपेक्षित >=24.12, npm packages अनुपलब्ध। |
| `npm run build` | BLOCKED: आधिकारिक नौ brand font assets 0/9 उपलब्ध। |
| `npm run android:apk:check` | BLOCKED: Android SDK/API36 और Node24 अनुपलब्ध; JDK21 उपलब्ध। |
| Real A4 18/46 print | NOT RUN: वास्तविक APK/ब्राउज़र-रेंडर्ड Kundli PDF की पृष्ठ-संख्या, लेआउट और फॉन्ट जाँच शेष। |
| Real Unicode PDF | NOT RUN: वास्तविक PDF viewer/Android file-share/print जाँच शेष। |

## 4. वास्तविक डिवाइस acceptance matrix (अभी शेष)

प्रत्येक संयोजन: `ग्रह OFF/उपग्रह OFF`, `ON/OFF`, `OFF/ON`, `ON/ON`। हर संयोजन में D1, D9, सत्यापित Dn, ग्रह-सारणी, A4 18-पृष्ठ, A4 46-पृष्ठ, Unicode PDF, print/share और cold-start restore जाँचें।

- OFF/OFF: पाँचों अतिरिक्त बिंदु अनुपस्थित; मूल नौ यथावत।
- ON/OFF: केवल अरुण, वरुण, यम; नाम/राशि/लीजेंड/PDF बराबर।
- OFF/ON: केवल गुलिक एवं मांदी; विधि बदले बिना।
- ON/ON: सभी पाँच; crowded house में `+N` और अलग छपने योग्य Dn राशि-लीजेंड।
- PDF बनते या export के बीच Main Settings बदलें: पुराना output नहीं लौटना चाहिए। `Ctrl+P`, Android WebView print, file-share तथा cached PDF की स्वतंत्र जाँच करें।
- प्रमाण-रिपोर्ट में **वास्तविक** PDF page_count, APK SHA-256, फोन/Android संस्करण और original fonts का नाम दर्ज करें; असफल स्थिति छिपाएँ नहीं।

## 5. फाइल सुरक्षा व चरण सीमाएँ

`astronomy.ts`, `lagnaExtrasEngine.ts`, `lagnaExtrasMath.ts`, `upagrahaBoundaryMath.ts`, `vargaEngine.ts`, `shadbalaEngine.ts`, `dashaEngine.ts`, `VimshottariToolView.tsx` और `vimshottariReference.mjs` अपरिवर्तित। केवल presentation-layer helper, A4 chart labels/legends, संबंधित परीक्षण, version sync और QA artefacts बदले। वास्तविक ग्रहों का नया अंश गढ़ा नहीं जाता।

**सटीक स्थिति:** Phase461 source / synthetic browser QA सफल; production release gate अब भी खुला है। `VERIFY_PHASE461_WINDOWS.cmd` में वास्तविक toolchain मिलने पर आगे की पूरी जाँच का क्रम दिया है।
