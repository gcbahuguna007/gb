# चरण 2 — Master Calculation Engine · v1.46.32
**ज्योतिषाचार्य गणेश बहुगुणा | 13 नवंबर 2026 | JGB-029, JGB-030, JGB-031–046**

## 1. इस चरण में किया गया वास्तविक विकास

1. `src/engine/masterCalculationIntegrity.mjs` (dependency-free) — सात भौतिक ग्रह, जन्म/गोचर पृथक्करण, राहु/केतु 180° नीति, देशांतर-राशि-नक्षत्र, 12 अद्वितीय/क्रमबद्ध भाव-कसप और लग्न मिलान। मुख्य गड़बड़ी पर `BLOCKED`। समराशि युति एवं **सात ग्रहों की पराशरी पूर्ण राशि-दृष्टि** गणना (विरूपा-दृष्टि के साथ न मिलाएँ)। भाव के राशि-अधिपति (नियत क्लासिकल सात-ग्रह नीति)।
2. `src/engine/masterCalculationEngine.ts` — एक-क्लिक पर मौजूदा D1 संदर्भ का मानकीकृत preflight। D9, D10 सहित 16 सत्यापित पराशरी वर्गों के पहले से मौजूद परिणामों का D1 गणना से मिलान; अनुपलब्ध वर्ग उसी जन्मकुंडली के देशांतर/लग्न से `calculateDivisionalChart` द्वारा निकालना; **गलत पूर्वगणित वर्ग का स्वतः प्रतिस्थापन नहीं**, संबंधित सत्यापन हटाकर `INVALID` दिखाना।
3. 7 ग्रहों के षड्बल, इकाई/अनुपात तथा कुल बल की जाँच; समय/स्थान चाहिए तो ही `calculateShadbala`। सफल षड्बल पर वास्तविक `calculateBhavaBala` से 12 भावबल की जाँच।
4. मूल अष्टकवर्ग के 337 SAV बिंदु, 7 BAV पंक्तियाँ, उनकी 12 राशि संख्या और जोड़ की जाँच; अनुपलब्ध होने पर वास्तविक जन्मग्रह+लग्न से गणना। अमान्य अष्टकवर्ग शर्तों में उपलब्ध नहीं माना जाएगा।
5. विंशोत्तरी दशा: वास्तविक `asOfDate` पर शुरू/समाप्ति की वैधता, अवधि परस्पर विरोध, सक्रिय महादशा/अन्तर्दशा; **पहली महादशा को मौन fallback नहीं**। जन्म UTC/चन्द्र देशांतर उपलब्ध हों तो ही नई गणना। `PARTIAL` महादशा की सीमित सूचना में अन्तर्दशा के बिना कोई अन्तर्दशा-निर्णय नहीं बनाया जाता।
6. जन्म UTC, टाइमज़ोन, अयनांश, भाव पद्धति, राहु/केतु model, calculationKey और `asOfDate` का अलग provenance record। स्क्रीन पर `CALCULATED`, `REUSED`, `PARTIAL`, `MISSING`, `INVALID` और `BLOCKED` के वास्तविक आँकड़े व समस्याएँ। **किसी सूत्र की शास्त्रीय स्वीकृति नहीं बदली।**
7. `src/engine/phase265OneClick3503.ts` अब `runUnifiedPhalit` तथा 79 संयुक्त मसौदों की जाँच के लिए **Master द्वारा छाँटा गया सुरक्षित `planets/context`** इस्तेमाल करता है। D1 मुख्य रूप से असंगत हो तो 3,503 की गणना शुरू नहीं होती। मूल 3,503/75/79 SHA लॉक पहले की तरह अनिवार्य है।
8. `KundliManagerView → SutraPhaladeshView → SutraOneClick3503Panel` में जन्म-समय/भौगोलिक डेटा तथा गणना-विकल्प बिना नए जन्म फार्म के पहुँचे। PDF और AI Copy के स्थान में कोई बदलाव नहीं।

## 2. सत्यापन

- `node --experimental-strip-types --test src/tests/*.test.mjs`: **423/423 सफल** (पिछला 410; इस चरण में 13 नए परीक्षण)।
- `npm run verify:stage2`: सफल — मूल Phase260A स्रोत checkpoint तथा 13 लक्षित टेस्ट।
- बदली TS/TSX फाइलों की TypeScript parser syntax: **0 errors**।
- `tsc --noEmit`: **अभी पूरा नहीं हुआ**; स्थापित npm निर्भरताओं का `vite/client` type definition अनुपलब्ध है। यह TypeScript semantic verification नहीं है।
- पूर्ण React production build, Android APK, वास्तविक मोबाइल/क्लाउड परीक्षण **इस वातावरण में नहीं हुए**।
- 3,503 मूल अंशों में कोई परिवर्तन नहीं किया गया; 75 की विशेषज्ञ-समीक्षा अभी लंबित है।

## 3. 18 मास्टर मदों की वास्तविक स्थिति — यही स्थायी रजिस्टर अपडेट हुआ

| ID | स्थिति | इस चरण का योगदान / सत्यापन शेष |
|---|---|---|
| JGB-029 | प्रगति में | Master एक-क्लिक से जुड़ा; **15 Omni इंजनों का पूरा ledger अभी बाकी** |
| JGB-030 | प्रगति में | मानकीकृत डेटा/provenance; पूर्ण immutable SHA chart snapshot बाकी |
| JGB-031 | लंबित | 100+ स्वतंत्र ephemeris golden references बाकी |
| JGB-032 | लंबित | ऐतिहासिक DST/fold/gap golden tests बाकी |
| JGB-033 | लंबित | city coordinates/timezone authoritative QA बाकी |
| JGB-034 | प्रगति में | लग्न/भाव integrity; 3 house systems का पूर्ण E2E बाकी |
| JGB-035 | प्रगति में | 16 वर्गों का D1 मिलान; independent boundary fixtures बाकी |
| JGB-036 | प्रगति में | षड्बल अनुपात/रूपा guard; independent unit QA बाकी |
| JGB-037 | प्रगति में | पूर्ण राशि-दृष्टि अलग policy; विरूपा/source QA बाकी |
| JGB-038 | प्रगति में | समराशि युति-पूर्वशर्त; ग्रंथानुसार युति व्याख्या बाकी |
| JGB-039 | लंबित | उच्च/नीच/अस्त/वक्री cross-engine comparison बाकी |
| JGB-040 | प्रगति में | node 180° + mean/true provenance; स्वतंत्र comparative tests बाकी |
| JGB-041 | प्रगति में | दशा असंगति/सीमा जाँच; external dasha gold cases बाकी |
| JGB-042 | प्रगति में | asOf UTC और पुरानी स्क्रीन invalidation; सभी modules QA बाकी |
| JGB-043 | प्रगति में | जन्म बनाम गोचर अलग; व्यापक पूरे-ऐप regression बाकी |
| JGB-044 | लंबित | सभी योग/योगभंग का विशेषज्ञ-स्वीकृत सुसंगत graph बाकी |
| JGB-045 | प्रगति में | BAV/SAV/भावबल/वर्गबिंदु guards; स्वतंत्र मान-तुलना बाकी |
| JGB-046 | प्रगति में | master में अलग स्थिति; सभी सूत्र-conditions पर पूर्ण four-state QA बाकी |

**किसी मद को `पूर्ण-सत्यापित` नहीं बनाया गया।** कुल 106 स्थायी मास्टर मदें वहीं हैं; इसी कार्यपुस्तिका में `Stage2_Progress` टैब जोड़ा गया है।

## 4. जरूरी शेष कार्य (यह चरण पूर्ण रिलीज़ नहीं)

- JGB-029: पूरा 15 Omni इंजन execution path, वास्तविक ledger, कोई fabricated engine count नहीं। Master इस चरण में **कुंडली-फलित के लिए आवश्यक संबंधित परिवार** जोड़ता है; मुहूर्त, अंकशास्त्र, BTR आदि Omni families नहीं चलाता।
- JGB-030: frozen/immutable, source-hashed chart snapshot; सभी engines में समान `chartKey` और mutation safety।
- JGB-031/032/033: स्वतंत्र ephemeris, DST एवं जन्म-स्थान टेस्ट।
- JGB-044: योग-निर्माण, योगभंग, बल एवं exceptions की स्वीकृत policy। `YOGA` को इस Master में **MISSING** कहा जाएगा, केवल लग्न/दृष्टि/युति से योग सिद्ध नहीं।
- विशेषज्ञ-प्रमाण के बिना 2,849 लंबित मूल अंश सक्रिय न करें। शास्त्रीय फलित पारंपरिक व्याख्या है, निश्चित वैज्ञानिक भविष्यवाणी नहीं।
- React तथा Android build/deployment आधिकारिक कंप्यूटर पर Node 24.12+, `npm ci`, `npm run lint`, `npm run build`, `npm run android:sync`, `npm run android:apk:debug` के साथ आवश्यक हैं।

## 5. स्रोत और संचालन

- स्रोत ZIP में मूल `public/apa-sutra/` संग्रह, पुराना Android प्रोजेक्ट, और नए Master TS/MJS मॉड्यूल शामिल हैं।
- मास्टर परीक्षण: `npm run verify:stage2` तथा `node --experimental-strip-types --test src/tests/*.test.mjs`।
- स्थायी Master Excel: `JGB_Master_Defect_Completion_Register_Stage2_v1.46.32.xlsx` — सभी 106 मदें, 3,503 मूल सूत्र, 79 संयुक्त सूत्र, 450 proof slots और Stage2 प्रगति।
