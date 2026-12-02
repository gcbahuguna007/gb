# चरण 2 — 18 मदों की अतिरिक्त कोड-सुरक्षा और परीक्षण रिपोर्ट
**ज्योतिषाचार्य गणेश बहुगुणा | v1.46.33 | 13 नवंबर 2026**

## निर्णय (महत्वपूर्ण)
**18/18 मदों पर नया या पुनरावृत्त परीक्षण-साक्ष्य दर्ज है; 18/18 पूर्ण-सत्यापित नहीं हैं।**
बेसलाइन 106 मदों में अब **18 प्रगति में, 88 लंबित, 0 पूर्ण-सत्यापित** हैं।
एक ही स्थायी रजिस्टर `JGB_Master_Defect_Completion_Register_Stage2_v1.46.33.xlsx` को बदला गया है; 106 ID और 3,503 मूल सूत्र अपनी जगह हैं।

## स्रोत कोड में वास्तविक बदलाव
1. **`src/engine/masterCalculationQuality.mjs` नया** — जन्म UTC/lat/lon, IANA टाइमज़ोन, मौजूदा UTC ऑफसेट में DST/ऐतिहासिक असंगति की चेतावनी, ज्ञात अयनांश/भाव/राहु-केतु नीति। गलत मानों पर `BLOCKED`। ग्रहों के वेग बनाम वक्री, सूर्य-दूरी बनाम अस्त तथा प्रतिष्ठा-वर्ग के अंदरूनी विरोध पर `BLOCKED`; अधूरे वेग/वक्री metadata पर `PARTIAL`। अत्यल्प ग्रह-वेग पर गलत निश्चय के बजाय समीक्षा-संकेत। **यह स्वयं खगोलीय गणना की स्वतंत्र सही होने की मुहर नहीं।**
2. **`src/engine/masterCalculationIntegrity.mjs`** — दशा का सिर्फ चुनी तारीख पर नहीं, **पूरा tree** जाँचा जाएगा: उपदशा मूल महादशा के बाहर, भविष्य की अवधि में आपसी overlap, उलटी तारीख आदि `INVALID`। साथ लगे वैध अंतराल half-open सीमा `[start,end)` रखते हैं।
3. **`src/engine/masterCalculationEngine.ts`** — ऊपर के दोनों validator एक-क्लिक से जुड़े। किसी गंभीर विरोध पर मुख्य Master को `BLOCKED` करके नियम-मिलान नहीं चलने दिया जाएगा। `PROVENANCE` व `PLANET_EVIDENCE` नए गणना-परिवार। योग/योगभंग का शास्त्रीय अर्थ बिना विशेषज्ञ पुष्टि `REVIEW_REQUIRED`; योग के नाम पर नई स्वचालित भविष्यवाणी नहीं।
4. **`src/tests/masterCalculationFinalReview.test.mjs` नया** — 17 नए वास्तविक Node परीक्षण (कई में अनेक cases) जोड़ा। मौजूदा 423 Node `.mjs` परीक्षण भी दोबारा चले।
5. **`validation/verifyStage2SwissIndependent.py` व `STAGE2_SWISS_132_OFFLINE_REFERENCE.json` नए** — स्वतंत्र स्थापित `pyswisseph` 2.10.03 + Moshier + निरयण Lahiri से **132 गैर-व्यक्तिगत reference chart cases** तैयार/पुन: सत्यापित। पुराने चार Phase262 मानों के **32 ग्रह/लग्न** संख्यात्मक तुलना भी सफल। अलग Python Swiss लाइब्रेरी या लाइसेंस वाला ephemeris ZIP में नहीं दिया गया। **132 का प्रत्यक्ष React/Android engine मुकाबला अभी 0**; यह भविष्य की app regression का gold baseline है, उसे पारित करने का प्रमाण नहीं।
6. `package.json` / `package-lock.json` — v1.46.33; `npm run verify:stage2-final` एवं वैकल्पिक `npm run verify:stage2-swiss` निर्देश। PDF/AI Copy मेनू के स्थान में कोई बदलाव नहीं।

## परीक्षण और वास्तविक सीमाएँ

| परीक्षा | परिणाम | दावा-सीमा |
|---|---|---|
| सभी `src/tests/*.test.mjs` | **440/440 पास** | dependency-free code / integrity regression |
| `npm run verify:stage2` | **13/13 पास**; स्रोत checkpoint सफल | master preflight और corpus source सुरक्षा |
| `node --experimental-strip-types --test src/tests/masterCalculationFinalReview.test.mjs` | **17/17 पास** | नए स्रोत/समय/दशा सुरक्षा केस |
| स्वतंत्र `python ... --verify` | **132/132 generated references वही**; पहले 32 मान मेल खाते | Swiss file consistency, **app से comparison नहीं** |
| बदलाव की TS/MJS syntax parse | **0 syntax errors** | semantic typecheck नहीं |
| `npm run lint` / `tsc --noEmit` | **शेष / अवरोध: vite/client नहीं मिला** | Node 22.16.0, npm dependencies missing |
| React production build / Android APK / वास्तविक फ़ोन | **नहीं चले** | आवश्यक npm निर्भरता, Node >=24.12, SDK API36 अनुपलब्ध |
| विशेषज्ञ द्वारा 75 सूत्रों का अर्थ/अपवाद सत्यापन | **शेष** | कोई नया सूत्र अनुमोदित नहीं |

## 18 JGB मुद्दों का खुला सत्यापन लेखा

| ID | इस चरण में परीक्षण/सुधार | अंतिम रूप से बंद करने के लिए बाकी |
|---|---|---|
| JGB-029 | Master blocking metadata जाँच, one-click integration परीक्षण | पूरे 15 Omni calculations का निष्पादन प्रमाण और UI E2E |
| JGB-030 | जन्म UTC/स्थान, नीति तथा कैश पहचान का consistency gate | immutable signed chart snapshot / SHA / cross-engine consistency |
| JGB-031 | 132 स्वतंत्र Swiss numerical baseline, पुराने 32 संदर्भ सत्यापित | ऐप बनाम स्वतंत्र 132+ cases की सहिष्णुता तुलना |
| JGB-032 | चार विदेशी DST स्थानों में 8 fold/gap, ऐतिहासिक Kolkata, Kathmandu | विस्तृत historical IANA / UI birth input / Android E2E |
| JGB-033 | invalid latitude/longitude/IANA blocking | offline city database का authoritative provenance व सभी duplicate-place QA |
| JGB-034 | 12 भाव + ascendant/natal consistency regression, policy enum | सभी house systems / PDF / UI comparison |
| JGB-035 | 16 वर्गों का chart-bound conflict regression | स्वतंत्र divisional boundary golden cases |
| JGB-036 | सात ग्रह षड्बल/विरूपा-रूपा/ratio checks | स्वतंत्र total/threshold comparisons |
| JGB-037 | विशिष्ट full-sign aspect method और overlay exclusion | शास्त्रीय source-specific दृष्टि policies |
| JGB-038 | SAME_SIGN conjunction preliminary evidence, no made-up orb | source-approved orb/house/sign semantics |
| JGB-039 | retrograde-speed, combustion-distance, dignity label validator, near-station warning | actual ephemeris speed / dignity / combustion independent outcomes |
| JGB-040 | explicit Mean/True node mode and opposite points | both modes' app/caching/PDF independent comparisons |
| JGB-041 | entire dasha interval tree, nested bounds, future overlap | full independent Vimshottari golden cycles and dates |
| JGB-042 | half-open effective asOf boundaries, stale reports check in previous suite | every omni/gochar engine with same date in Android |
| JGB-043 | transit/natal no-mixing code regression | all other screen consumers and runtime tests |
| JGB-044 | yoga exception stays REVIEW_REQUIRED, structural missing inputs visible | verified yoga/bhanga central graph and expert source approval |
| JGB-045 | SAV/BAV 337 invariants, Bhava Bala/Divisional status | independent numeric gold and strength thresholds |
| JGB-046 | BLOCKED/PARTIAL/REVIEW_REQUIRED distinctions | all rule evaluators' tri/quad-valued proof and E2E |

## ज़रूरी सुरक्षा सीमा
- 3,503 मूल उपसूत्रों का source SHA और 75/79 समीक्षा सुरक्षा यथावत। **सभी 3,503 स्वतः फलादेश नहीं हैं**।
- 4 mechanical मसौदे और 75 लंबित विशेषज्ञ-समीक्षा में कोई स्वीकृति नहीं दी गई।
- PDF/AI Copy केवल कुंडली और कुंडली मिलान के ऊपरी **⋮** मेनू में रहेंगे।
- फ़ाइलें Source ZIP हैं, APK नहीं।

## अगली अनिवार्य स्वीकृति
Node >=24.12 और `npm ci` से clean install, `npm run lint`, `npm run build`, Android API36 build और वास्तविक फोन पर smoke/negative tests; उसके बाद independent 132 Swiss cases का **वास्तविक ऐप आउटपुट** से तुलना। सभी संबंधित प्रमाण के बाद ही आवश्यक JGB मदों को `पूर्ण-सत्यापित` करें।
