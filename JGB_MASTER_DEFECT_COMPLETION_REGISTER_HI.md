# मास्टर कमी, सुधार एवं सत्यापन रजिस्टर — ज्योतिषाचार्य गणेश बहुगुणा
**स्थिर पहचान:** `JGB-MASTER-REGISTER`  |  **आधार स्रोत:** Phase 267 / v1.46.31  |  **जाँच तारीख:** 13-11-2026

> **कार्य-पद्धति:** यह एक ही स्थायी सूची है। भविष्य में Phase/संस्करण बदलने पर यही रजिस्टर अपडेट करें; नई पूरी सूची न बनाएँ। किसी नई मिली कमी को इसी में अगली स्थिर ID दें। पहले पूर्ण चिह्नित त्रुटि फिर मिले तो वही ID पुनःखोलें। किसी भी सूची को हमेशा के लिए सभी संभावित त्रुटियों का अंतिम प्रमाण नहीं कहा जा सकता।

## 1. किस आधार पर सूची बनी
- जाँचा गया स्रोत: `Jyotishacharya_Ganesh_Bahuguna_Phase267_v1.46.31_Updated_Full_Source.zip`; मूल फ़ाइलें/engine, रिपोर्टें, package scripts, ग्राहक व PDF मार्ग।
- इस सत्र में **410/410 उपलब्ध `.mjs` परीक्षण सफल**; ये पूरे React/Android या `.ts/.tsx` परीक्षण के बराबर नहीं हैं।
- `npm ci`, पूर्ण `tsc`, React production build, Android APK तथा वास्तविक मोबाइल/Firebase परीक्षण **अभी सत्यापित नहीं हैं**।
- मूल 3,503 उपसूत्र: 606 संदर्भ, 2,849 व्याख्या लंबित, 45 मसौदे, 3 स्रोत-विरोध। 79 का अलग संयुक्त समूह उसी मूल संग्रह में से है; 4 मसौदे और 75 लंबित। 75 × 6 = 450 प्रमाण-स्लॉट।
- **कमी की श्रेणी अलग रखें:** पुष्ट कार्य-अंतर/कोड-आधारित कमी = स्रोत से ठोस प्रमाण; सत्यापन शेष = अभी गलत होने का दावा नहीं; नियोजित क्षमता = अभी अपेक्षित अंतिम सुविधा नहीं; विशेषज्ञ स्वीकृति शेष = शास्त्रीय निर्णय आवश्यक।

## 2. प्राथमिकता और स्थिति नियम
| कोड | अर्थ |
|---|---|
| P0 | रिलीज़/सुरक्षा/मूल लक्ष्य रोकने वाला; पहले निष्पादित करें |
| P1 | आवश्यक फीचर, डेटा-संगति या गणना-गुणवत्ता |
| P2 | उपयोगिता, प्रदर्शन, दस्तावेज़ या पूरक QA |

**स्थिति (केवल निर्धारित मान):** `लंबित` → `प्रगति में` → `कोड पूरा—परीक्षण शेष` → `पूर्ण-सत्यापित`; यदि जरूरी प्रमाण नहीं तो `अवरुद्ध`; regression मिले तो `पुनःखोला`। किसी शास्त्रीय मद पर `विशेषज्ञ स्वीकृति शेष` भी हो सकती है।

**पूर्णता के लिए अनिवार्य छह प्रमाण:** (1) source/commit और संस्करण, (2) सुधार का सटीक विवरण, (3) automatic test व परिणाम, (4) आवश्यकता अनुसार Android/Firebase/गणना का प्रत्यक्ष परीक्षण, (5) peer/expert sign-off, (6) पीछे की सुविधाओं का regression pass। केवल कोड लिखना, SHA मिलना या `.mjs` test सफल होना पूर्णता नहीं।

## 3. समेकित स्थिति
| मॉड्यूल | कुल मदें | P0 | P1 | P2 |
|---|---:|---:|---:|---:|
| बिल्ड एवं रिलीज़ | 12 | 6 | 4 | 2 |
| मूल सूत्र एवं शास्त्रीय समीक्षा | 16 | 4 | 9 | 3 |
| जन्मकुंडली एवं गणना इंजन | 18 | 2 | 15 | 1 |
| समेकित फलित एवं रिपोर्ट | 9 | 1 | 6 | 2 |
| कुंडली मिलान एवं जन्म-इनपुट | 6 | 0 | 4 | 2 |
| PDF, AI Copy एवं प्रिंट | 9 | 3 | 5 | 1 |
| ग्राहक डेटा, बैकअप एवं क्लाउड | 15 | 4 | 9 | 2 |
| पंचांग, मुहूर्त एवं अन्य ज्योतिष | 6 | 0 | 4 | 2 |
| यूआई, ऑफलाइन एवं प्रदर्शन | 7 | 0 | 4 | 3 |
| सुरक्षा, गोपनीयता एवं संचालन | 8 | 1 | 4 | 3 |
| **कुल** | **106** | **21** | **64** | **21** |

## 4. विस्तृत एकीकृत कमी-सूची

### बिल्ड एवं रिलीज़

#### JGB-001 · npm निर्भरताओं की पुनरुत्पादित स्थापना नहीं हुई
- **प्राथमिकता/वर्ग:** `P0` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** पिछली जाँच में npm ci offline कैश में yauzl न मिलने से रुका; सभी निर्भरताओं की सफल स्थापना का प्रमाण नहीं है।
- **ठीक करने का निश्चित काम:** Node संगत वातावरण और इंटरनेट पर package-lock से npm ci; बिना --ignore-scripts निर्भरताएँ सत्यापित करें।
- **काम पूरा मानने का प्रमाण:** क्लीन सिस्टम में npm ci exit 0, lockfile अपरिवर्तित, लॉग संलग्न।
- **जाँच हेतु स्रोत:** `PHASE267_SOURCE_LOCK_AND_EXPERT_EVIDENCE_HI.md` · `package-lock.json`

#### JGB-002 · Node.js संस्करण न्यूनतम अपेक्षा से पुराना
- **प्राथमिकता/वर्ग:** `P0` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** पिछली रनटाइम v22.16.0 थी, कुछ निर्भरताओं के लिए >=24.12.0 चाहिए; build संगति सिद्ध नहीं।
- **ठीक करने का निश्चित काम:** Node संस्करण pin करें (.nvmrc/engines) और CI तथा Windows निर्देश एक रखें।
- **काम पूरा मानने का प्रमाण:** Node 24.12+ पर स्वच्छ install और tests सफल; पुराना Node स्पष्ट त्रुटि दे।
- **जाँच हेतु स्रोत:** `package.json` · `PHASE267_WINDOWS_ANDROID_BUILD_HI.md`

#### JGB-003 · पूर्ण TypeScript semantic typecheck लंबित
- **प्राथमिकता/वर्ग:** `P0` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** TS/TSX syntax parse हुआ, npm निर्भरताएँ न होने से tsc --noEmit पूर्ण नहीं चला।
- **ठीक करने का निश्चित काम:** npm ci के बाद npm run lint चलाकर सभी type errors दूर करें।
- **काम पूरा मानने का प्रमाण:** tsc --noEmit exit 0; logs/commit संलग्न।
- **जाँच हेतु स्रोत:** `package.json` · `PHASE267_SOURCE_LOCK_AND_EXPERT_EVIDENCE_HI.md`
- **पहले पूरा करें:** JGB-001

#### JGB-004 · पूरा React production build सत्यापित नहीं
- **प्राथमिकता/वर्ग:** `P0` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** vite build और package prebuild/postbuild की पूरी श्रृंखला सफल होने का प्रमाण नहीं; स्रोत ZIP को APK नहीं मानें।
- **ठीक करने का निश्चित काम:** क्लीन checkout पर npm run build, dist bundle और assets तथा console errors सत्यापित करें।
- **काम पूरा मानने का प्रमाण:** build exit 0; dist integrity, sourcemap/manifest जाँच और smoke test सफल।
- **जाँच हेतु स्रोत:** `package.json` · `PHASE267_SOURCE_LOCK_AND_EXPERT_EVIDENCE_HI.md`
- **पहले पूरा करें:** JGB-001,JGB-003

#### JGB-005 · Android SDK API36/Gradle बिल्ड लंबित
- **प्राथमिकता/वर्ग:** `P0` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** पिछले वातावरण में Android SDK API36 नहीं था; native Java और manifest का compile प्रमाण नहीं।
- **ठीक करने का निश्चित काम:** SDK API36, JDK/Gradle संगतता स्थापित कर assembleDebug/Release जाँचें।
- **काम पूरा मानने का प्रमाण:** Gradle build exit 0, APK बना, signatures और manifest जाँचे गए।
- **जाँच हेतु स्रोत:** `android/app/build.gradle` · `PHASE267_WINDOWS_ANDROID_BUILD_HI.md`
- **पहले पूरा करें:** JGB-004

#### JGB-006 · वास्तविक Android फोन पर परीक्षण नहीं
- **प्राथमिकता/वर्ग:** `P0` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** APK के startup, WebView, PDF, डेटा रिस्टोर, ऑफलाइन और permissions को किसी वास्तविक फोन पर नहीं जाँचा गया।
- **ठीक करने का निश्चित काम:** कम से कम 2 वास्तविक Android संस्करण/डिवाइस पर निश्चित smoke/edge-case टेस्ट चलाएँ।
- **काम पूरा मानने का प्रमाण:** स्क्रीनशॉट, logcat, टेस्ट-तारीख, डिवाइस/OS और signed-off परिणाम।
- **जाँच हेतु स्रोत:** `PHASE267_WINDOWS_ANDROID_BUILD_HI.md`
- **पहले पूरा करें:** JGB-005

#### JGB-007 · पूर्ण .ts और .tsx टेस्ट-संग्रह की पुष्टि नहीं
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** 410/410 केवल 57 .mjs test फाइलों के हैं; सैकड़ों TypeScript टेस्ट वाली npm test श्रृंखला अलग है।
- **ठीक करने का निश्चित काम:** npm test से .ts/.tsx/.mjs संयुक्त suite चलाएँ; असफल परीक्षणों को ट्रैक करें।
- **काम पूरा मानने का प्रमाण:** सभी test फाइलें चलीं, pass/fail रिपोर्ट और coverage baseline दर्ज।
- **जाँच हेतु स्रोत:** `package.json` · `src/tests/`
- **पहले पूरा करें:** JGB-001

#### JGB-008 · CI में एक release gate अनुपस्थित/सत्यापित नहीं
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** प्रत्येक ZIP के लिए install, typecheck, unit, build, APK, smoke चरण एक प्रमाणित pipeline से नहीं चलते।
- **ठीक करने का निश्चित काम:** एक deterministic CI workflow बनाएं, तभी नया version वितरित हो।
- **काम पूरा मानने का प्रमाण:** CI हर commit पर blocking status देता है; 실패 पर release रोकी जाए।
- **जाँच हेतु स्रोत:** `package.json` · `scripts/android-apk-builder.mjs`

#### JGB-009 · डिपेंडेंसी/लाइसेंस/सुरक्षा स्कैन रिलीज़ गेट नहीं
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** npm packages और native plugins की ज्ञात vulnerabilities तथा licensing की अद्यतन रिपोर्ट रिलीज़ के साथ उपलब्ध नहीं।
- **ठीक करने का निश्चित काम:** npm audit, Android dependency checks, SBOM और licencing review।
- **काम पूरा मानने का प्रमाण:** गंभीर issues triage और अपवाद अनुमोदित; SBOM release से जुड़ा।
- **जाँच हेतु स्रोत:** `package-lock.json` · `android/app/build.gradle`

#### JGB-010 · रिलीज़/बैकअप/rollback प्रोटोकॉल अधूरा
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** नया स्रोत लगातार बन रहा है, पर users के डेटा migration/rollback व APK upgrade के मानक acceptance प्रमाण नहीं।
- **ठीक करने का निश्चित काम:** versionCode migration, backup-first upgrade, rollback test, release notes नीति।
- **काम पूरा मानने का प्रमाण:** पुराने व नए डेटा पर upgrade/downgrade टेस्ट; डेटा नष्ट न हो।
- **जाँच हेतु स्रोत:** `android/app/build.gradle` · `STABILITY_ROADMAP.md`

#### JGB-011 · build-time index scripts deterministic होने का अंत-से-अंत प्रमाण नहीं
- **प्राथमिकता/वर्ग:** `P2` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** prebuild/build में कई चरणों के स्क्रिप्ट चलते हैं; जनरेटेड JSON/manifest का clean-rebuild checksum समानता जाँचना बाकी।
- **ठीक करने का निश्चित काम:** दो clean builds का artifact diff, स्रोत hash व output manifest तुलना।
- **काम पूरा मानने का प्रमाण:** दोनों builds का अपेक्षित deterministic output; time-dependent फर्क दर्ज।
- **जाँच हेतु स्रोत:** `package.json` · `scripts/build-sutra-phalit-worklist.mjs`

#### JGB-012 · Android app icon/splash/वेब assets deployment जाँच अधूरी
- **प्राथमिकता/वर्ग:** `P2` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** मौजूदा native resources मौजूद हैं, लेकिन generated web assets, logo, splash और branded assets की device QA आवश्यक है।
- **ठीक करने का निश्चित काम:** Android install पर icons, startup, dark mode, density और bundled files निरीक्षण।
- **काम पूरा मानने का प्रमाण:** सभी test devices पर सही logo/icon, missing asset या blank screen नहीं।
- **जाँच हेतु स्रोत:** `android/app/src/main/res/` · `public/manifest.webmanifest`


### मूल सूत्र एवं शास्त्रीय समीक्षा

#### JGB-013 · 2,849 मूल अंशों की व्याख्या/शर्तें नहीं बनीं
- **प्राथमिकता/वर्ग:** `P0` · पुष्ट कार्य-अंतर · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** वर्तमान 3,503 worklist में 2,849 NEEDS_INTERPRETATION हैं; इन्हें स्वचालित MATCH/NO_MATCH नहीं कहा जा सकता।
- **ठीक करने का निश्चित काम:** हर अंश की पृष्ठ-वार विशेषज्ञ समीक्षा, फलादेश/संदर्भ/आंशिक नियम वर्गीकरण, source-locked logic।
- **काम पूरा मानने का प्रमाण:** 2,849 में प्रत्येक का अंतिम reviewer decision और applicable नियम/संदर्भ स्थिति; खुली पंक्ति शून्य।
- **जाँच हेतु स्रोत:** `public/apa-sutra/SUTRA_PHALIT_WORKLIST.json` · `PHASE245_45_FORMULA_EXPERT_REVIEW_HI.md`

#### JGB-014 · 45 गणनात्मक मसौदों की स्वतंत्र पुष्टि नहीं
- **प्राथमिकता/वर्ग:** `P0` · विशेषज्ञ स्वीकृति शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** मूल सूची में 45 REVIEW_DRAFT हैं; मसौदा होना प्रमाणित गणनात्मक फलादेश होना नहीं।
- **ठीक करने का निश्चित काम:** मूल पाठ, AND/OR/NOT, अपवाद, व्याख्या और positive/negative chart review।
- **काम पूरा मानने का प्रमाण:** 45/45 पर स्वतंत्र हस्ताक्षरित निर्णय; स्वीकृत ही gated evaluator में।
- **जाँच हेतु स्रोत:** `public/apa-sutra/SUTRA_PHALIT_WORKLIST.json`

#### JGB-015 · 3 मूल स्रोत-विरोध unresolved
- **प्राथमिकता/वर्ग:** `P1` · विशेषज्ञ स्वीकृति शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** तीन SOURCE_CONFLICT अंशों के लिए परस्पर विरोधी पाठ/पद्धति का निर्णय नहीं हुआ।
- **ठीक करने का निश्चित काम:** edition-specific स्रोत, मूल पाठ, विकल्प, विशेषज्ञ निर्णय और conflict policy दर्ज करें।
- **काम पूरा मानने का प्रमाण:** प्रत्येक 3 अंश resolved या permanently blocked with reason।
- **जाँच हेतु स्रोत:** `public/apa-sutra/SUTRA_PHALIT_WORKLIST.json`

#### JGB-016 · 606 संदर्भ/सिद्धांत अंशों की अंतिम गैर-फलित वर्गीकरण पुष्टि
- **प्राथमिकता/वर्ग:** `P1` · पुष्ट कार्य-अंतर · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** SOURCE_REFERENCE श्रेणी उचित है, पर प्रत्येक अंश का reviewer signoff और indexing सत्यापन बाकी।
- **ठीक करने का निश्चित काम:** इन्हें forced prediction में न बदलें; स्रोत-संदर्भ/search index के रूप में पूर्ण करें।
- **काम पूरा मानने का प्रमाण:** 606/606 के final review status और अन्य नियमों के citations सही।
- **जाँच हेतु स्रोत:** `public/apa-sutra/SUTRA_PHALIT_WORKLIST.json`

#### JGB-017 · 75 संयुक्त सूत्रों का अर्थ व अपवाद अभी लंबित
- **प्राथमिकता/वर्ग:** `P0` · विशेषज्ञ स्वीकृति शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** 79 संयुक्त अंशों में 75 INTERPRETATION_HOLD हैं; FAQ/review notes मात्र, executable condition नहीं।
- **ठीक करने का निश्चित काम:** 75 के formal predicates, exception trees और independently reviewed examples बनाएँ।
- **काम पूरा मानने का प्रमाण:** 75/75 review decision, rejected पर कारण; कोई implicit activation नहीं।
- **जाँच हेतु स्रोत:** `public/apa-sutra/SUTRA_PHASE259_79_COMPOUND_REVIEW.json` · `PHASE267_SOURCE_LOCK_AND_EXPERT_EVIDENCE_HI.md`

#### JGB-018 · 450 विशेषज्ञ प्रमाण स्लॉट अभी लंबित
- **प्राथमिकता/वर्ग:** `P0` · विशेषज्ञ स्वीकृति शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** 75 x 6 प्रमाण-slot template PENDING है; भरना, समीक्षा और approval दो पृथक क्रियाएँ हैं।
- **ठीक करने का निश्चित काम:** मूल स्रोत, औपचारिक शर्त, अपवाद, positive/negative tests, समय/वर्ग review की शास्त्रीय जाँच।
- **काम पूरा मानने का प्रमाण:** 450 स्लॉट में signed evidence या कारण सहित rejection; independently approved flag अलग।
- **जाँच हेतु स्रोत:** `validation/PHASE267_75_HUMAN_REVIEW_TEMPLATE.json`

#### JGB-019 · 4 यांत्रिक मसौदों का फलार्थ प्रमाणित नहीं
- **प्राथमिकता/वर्ग:** `P1` · विशेषज्ञ स्वीकृति शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** 4 DRAFT_MATCH/DRAFT_NO_MATCH केवल positions/conjunction जाँचते हैं; योगफल/जीवनफल घोषित नहीं।
- **ठीक करने का निश्चित काम:** इनकी युति नीति, दशा/बल संदर्भ, exception और source-attested फलार्थ अलग validate करें।
- **काम पूरा मानने का प्रमाण:** 4/4 में independent expert approval और multi-chart regression के बिना prediction न बने।
- **जाँच हेतु स्रोत:** `src/engine/phase259CompoundConditionReview.mjs`

#### JGB-020 · मूल अंश से executable rule की एक-से-एक linkage अपूर्ण
- **प्राथमिकता/वर्ग:** `P1` · पुष्ट कार्य-अंतर · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** एक-क्लिक को केवल exact sourceLink/approved/enabled वाले स्थानीय नियम स्वीकार हैं; बहुत से मूल अंश mapped नहीं।
- **ठीक करने का निश्चित काम:** Source span + parent hash + normalized predicate + mapping version registry बनाएं।
- **काम पूरा मानने का प्रमाण:** हर prediction rule का reverse link; duplicate link पर fail; coverage report 3,503 entries।
- **जाँच हेतु स्रोत:** `src/engine/phase265OneClickCore.mjs`

#### JGB-021 · प्रत्येक नियम का type-safe AND/OR/NOT DSL अधूरा
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** गद्य के अनेक शब्द जैसे सम्बन्ध, बलवान, लाभ, योगभंग मौजूदा सूत्रों में formal grammar में सार्वभौमिक रूप से परिभाषित नहीं।
- **ठीक करने का निश्चित काम:** typed operators, precedence, units, predicate schema और ambiguity checklist बनाएं।
- **काम पूरा मानने का प्रमाण:** सभी approved नियम schema-validated, missing operand सुरक्षित UNKNOWN।
- **जाँच हेतु स्रोत:** `src/engine/customSutraEngine.ts` · `src/engine/phase259CompoundConditionReview.mjs`

#### JGB-022 · शास्त्रीय अपवाद/योगभंग का व्यापक machine-readable mapping अधूरा
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** किस rule पर कौन-सा अपवाद लागू होगा, precedence, unknown तथा partial blocking का सभी स्रोतों में unified mapping नहीं।
- **ठीक करने का निश्चित काम:** अपवाद को source-locked predicate एवं conflict graph से जोड़ें।
- **काम पूरा मानने का प्रमाण:** प्रत्येक approved rule में exception tested या explicitly none-approved; false MATCH नहीं।
- **जाँच हेतु स्रोत:** `src/engine/sutraPhase35Conflicts.ts` · `src/engine/unifiedPhalitOrchestrator.ts`

- **v1.46.36 में प्रगति:** पहले से स्वीकृत, सटीक स्रोत से जुड़े MATCH नियमों का साक्ष्य-आधारित विषयवार सार; अपवाद/प्रमाण-विरोध पर अंतिम फलित रोका; 3,503 मूल अंशों का प्राथमिकता-आधारित समीक्षा बैकलॉग; 10 नए Phase268 परीक्षण सहित 468/468 उपलब्ध `.mjs` regression सफल।
- **अंतिम स्वीकृति बाकी:** विशेषज्ञ सत्यापन, सभी 2,849 शेष अर्थ/शर्तें, मान्य अपवाद नीति, पूर्ण React/Android build तथा वास्तविक कुंडली-परीक्षण के बिना पूर्ण नहीं।

#### JGB-023 · पृष्ठ/संस्करण/मूल उद्धरण की स्वतंत्र पठन-जाँच लंबित
- **प्राथमिकता/वर्ग:** `P1` · विशेषज्ञ स्वीकृति शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** SHA फ़ाइल की अखंडता साबित करता है, संस्कृत/हिंदी पाठ की सही लिप्यंतरण, ग्रंथ-अध्याय, edition की शुद्धता नहीं।
- **ठीक करने का निश्चित काम:** स्कैन/आधार-ग्रंथ के page, author/edition, transcription double-review और quotation proof।
- **काम पूरा मानने का प्रमाण:** published rule के साथ verified bibliographic record एवं reviewer।
- **जाँच हेतु स्रोत:** `PHASE267_SOURCE_LOCK_AND_EXPERT_EVIDENCE_HI.md` · `public/apa-sutra/SUTRA_PHALIT_WORKLIST.json`

#### JGB-024 · नए शास्त्रीय निर्णय पर स्रोत version migration प्रक्रिया नहीं
- **प्राथमिकता/वर्ग:** `P2` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** मूल exact-bytes SHA पर बंद है; सही पाठ संशोधन के लिए controlled migration व old/new diff की स्पष्ट प्रक्रिया चाहिए।
- **ठीक करने का निश्चित काम:** source manifest version, signed amendments, impacted-rule invalidation, reversible migration।
- **काम पूरा मानने का प्रमाण:** पुराने SHA को preserve, नए स्रोत पर सभी प्रभावित tests पुनः चले।
- **जाँच हेतु स्रोत:** `src/engine/phase265OneClickCore.mjs` · `src/engine/phase267RegistryIntegrity.mjs`

#### JGB-025 · expert review और release approval में भूमिकाओं का पृथक्करण
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** SUBMITTED को approved नहीं माना जाता, लेकिन reviewer/second-approver तथा signoff workflow पूर्ण नहीं।
- **ठीक करने का निश्चित काम:** reviewer, second-checker, rejection reasons, reviewer identity, provenance और locked approvals।
- **काम पूरा मानने का प्रमाण:** किसी एक व्यक्ति की draft editing से enabled नहीं; logs preserve।
- **जाँच हेतु स्रोत:** `src/engine/phase267ExpertEvidenceLedger.mjs`

#### JGB-026 · संवेदनशील फलित कथनों पर कठोर श्रेणी-नीति
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** कुछ अंश रोग, मृत्यु, संतान, गरीबी आदि से संबंधित हैं; इन्हें व्यक्तिगत निश्चित कथन में न बदला जाए।
- **ठीक करने का निश्चित काम:** high-sensitivity flags, human-only wording, absence of categorical claims और source scope।
- **काम पूरा मानने का प्रमाण:** सभी ऐसे नियम blocked/reworded; compliance regression tests।
- **जाँच हेतु स्रोत:** `src/engine/phase259CompoundConditionReview.mjs` · `public/apa-sutra/SUTRA_PHALIT_WORKLIST.json`

#### JGB-027 · विषय टैग सुझावात्मक होने पर गलत grouping का जोखिम
- **प्राथमिकता/वर्ग:** `P2` · पुष्ट कार्य-अंतर · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** कई lifeCategoryConfidence=SUGGESTED हैं; स्वचालित विश्लेषण में हर suggested category को final सत्य न मानें।
- **ठीक करने का निश्चित काम:** expert-verified category, multiple topics and unclassified label।
- **काम पूरा मानने का प्रमाण:** चयनित विषय की report में केवल reviewer-verified विषय या स्पष्ट suggested tag।
- **जाँच हेतु स्रोत:** `src/engine/phase265OneClickCore.mjs` · `src/components/SutraOneClick3503Panel.tsx`

- **v1.46.36 में प्रगति:** पहले से स्वीकृत, सटीक स्रोत से जुड़े MATCH नियमों का साक्ष्य-आधारित विषयवार सार; अपवाद/प्रमाण-विरोध पर अंतिम फलित रोका; 3,503 मूल अंशों का प्राथमिकता-आधारित समीक्षा बैकलॉग; 10 नए Phase268 परीक्षण सहित 468/468 उपलब्ध `.mjs` regression सफल।
- **अंतिम स्वीकृति बाकी:** विशेषज्ञ सत्यापन, सभी 2,849 शेष अर्थ/शर्तें, मान्य अपवाद नीति, पूर्ण React/Android build तथा वास्तविक कुंडली-परीक्षण के बिना पूर्ण नहीं।

#### JGB-028 · rule activation rollback/version pinning
- **प्राथमिकता/वर्ग:** `P2` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** approved/active नियम में संशोधन के बाद पुरानी कुंडली रिपोर्टों को version-linked रखने का पूर्ण lifecycle आवश्यक।
- **ठीक करने का निश्चित काम:** immutable rule release set, rollback, report-embedded rule version।
- **काम पूरा मानने का प्रमाण:** पुरानी report पुराने नियमों से reproduce; unsafe नई rule तुरंत disable।
- **जाँच हेतु स्रोत:** `src/engine/unifiedPhalitOrchestrator.ts` · `src/engine/customSutraEngine.ts`


### जन्मकुंडली एवं गणना इंजन

#### JGB-029 · एक-क्लिक बटन सभी 15 Omni गणना इंजन नहीं चलाता
- **प्राथमिकता/वर्ग:** `P0` · कोड-आधारित कमी · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** runPhase265OneClick runUnifiedPhalit को omniResult दिए बिना बुलाता है, जबकि ledger optional है; executed count प्रायः 0 रहेगा।
- **ठीक करने का निश्चित काम:** Master Calculation Orchestrator से आवश्यक engine results एक snapshot में गणना/कैश करें और वास्तविक ledger दें।
- **काम पूरा मानने का प्रमाण:** एक-click test में सभी required engine ledger entries, result hashes, no fake executed।
- **जाँच हेतु स्रोत:** `src/engine/phase265OneClick3503.ts` · `src/engine/unifiedPhalitOrchestrator.ts`
- **v1.46.33 परीक्षण में प्रगति:** Master blocking metadata जाँच, one-click integration परीक्षण
- **अंतिम सत्यापन बाकी:** पूरे 15 Omni calculations का निष्पादन प्रमाण और UI E2E

#### JGB-030 · एक standardized immutable ChartContext schema चाहिए
- **प्राथमिकता/वर्ग:** `P0` · नियोजित क्षमता · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** ग्रह, भाव, D9, बल, दशा विभिन्न modules से वैकल्पिक context में आते हैं; पूर्ण साझा, परिभाषित snapshot आवश्यक।
- **ठीक करने का निश्चित काम:** birth UTC, timezone, ayanamsha, house system, calculation version, asOf, data provenance को typed schema में freeze करें।
- **काम पूरा मानने का प्रमाण:** हर engine समान chartId/hash उपयोग करे; बदलाव पर सभी dependent outputs invalid।
- **जाँच हेतु स्रोत:** `src/engine/astronomy.ts` · `src/engine/advancedSutraEngine.ts`
- **v1.46.33 परीक्षण में प्रगति:** जन्म UTC/स्थान, नीति तथा कैश पहचान का consistency gate
- **अंतिम सत्यापन बाकी:** immutable signed chart snapshot / SHA / cross-engine consistency

#### JGB-031 · स्वतंत्र Swiss Ephemeris regression व्यापक नहीं
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** चार खगोलीय उदाहरणों में कुछ लग्न/ग्रह परिणाम मिले, पर complete D1/D9/D10/दशा/भावबल independent gold dataset नहीं।
- **ठीक करने का निश्चित काम:** जन्मसमय, latitude/longitude, epoch, planetary longitudes, ayanamsa, node model का external trusted comparison।
- **काम पूरा मानने का प्रमाण:** नियत tolerance के 100+ boundary/reference fixtures, independent signed results।
- **जाँच हेतु स्रोत:** `PHASE262_BUILD_AND_SHASTRA_REVIEW_REPORT_HI.md` · `src/engine/astronomy.ts`
- **v1.46.33 परीक्षण में प्रगति:** 132 स्वतंत्र Swiss numerical baseline, पुराने 32 संदर्भ सत्यापित
- **अंतिम सत्यापन बाकी:** ऐप बनाम स्वतंत्र 132+ cases की सहिष्णुता तुलना

#### JGB-032 · जन्म समय DST/समयक्षेत्र सीमा-परीक्षण अपूर्ण
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** historical DST, midnight, ambiguous/nonexistent wall time और timezone ID अलग देशों में गणना बदलते हैं।
- **ठीक करने का निश्चित काम:** DST transitions और historical time policy के golden-case tests।
- **काम पूरा मानने का प्रमाण:** गलत/अनिश्चित समय स्पष्ट unresolved; कोई fabricated UTC नहीं।
- **जाँच हेतु स्रोत:** `src/engine/timezoneEngine.ts` · `src/engine/kundliBirthEntryValidation.ts`
- **v1.46.33 परीक्षण में प्रगति:** चार विदेशी DST स्थानों में 8 fold/gap, ऐतिहासिक Kolkata, Kathmandu
- **अंतिम सत्यापन बाकी:** विस्तृत historical IANA / UI birth input / Android E2E

#### JGB-033 · स्थान निर्देशांक और offline जन्मस्थानों की authoritative QA
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** बड़ी offline city data set है; duplicate names, historical offsets, coordinates/altitude validation विश्वसनीयता से जोड़ना होगा।
- **ठीक करने का निश्चित काम:** country/state/district resolution, coordinate provenance, place override and city test fixtures।
- **काम पूरा मानने का प्रमाण:** identical place with known coordinates resolves deterministically; confusion confirmed।
- **जाँच हेतु स्रोत:** `src/engine/citiesData.ts` · `src/engine/birthplaceHierarchyEngine.ts`
- **v1.46.33 परीक्षण में प्रगति:** invalid latitude/longitude/IANA blocking
- **अंतिम सत्यापन बाकी:** offline city database का authoritative provenance व सभी duplicate-place QA

#### JGB-034 · भाव पद्धति एवं दशमांश/लग्न गणना नीतियों का end-to-end सामंजस्य
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** whole sign, cusp, house system और PDF/फलित में भिन्न पद्धति चुनने पर mismatch का जोखिम जाँचना बाकी।
- **ठीक करने का निश्चित काम:** house-system parameter हर module व export तक propagate; cross-tab tests।
- **काम पूरा मानने का प्रमाण:** सभी screens और reports में वही elected house system; deviations labeled।
- **जाँच हेतु स्रोत:** `src/engine/astronomy.ts` · `src/engine/pdfGeneratorEngine.ts`
- **v1.46.33 परीक्षण में प्रगति:** 12 भाव + ascendant/natal consistency regression, policy enum
- **अंतिम सत्यापन बाकी:** सभी house systems / PDF / UI comparison

#### JGB-035 · वर्ग कुंडली सीमा पर D9/D10/D16 सहित boundary verification
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** अंशों की सीमा पर वर्ग राशि बदलती है; D9 मात्र होने पर अन्य आवश्यक वर्ग को उपलब्ध न मानें।
- **ठीक करने का निश्चित काम:** विभिन्न varga methods और boundary precision independent test-set।
- **काम पूरा मानने का प्रमाण:** सभी प्रदर्शित वर्गों का vetted fixture set; missing verified status blocked।
- **जाँच हेतु स्रोत:** `src/engine/vargaEngine.ts` · `src/engine/phase261EvidenceSynthesis.ts`
- **v1.46.33 परीक्षण में प्रगति:** 16 वर्गों का chart-bound conflict regression
- **अंतिम सत्यापन बाकी:** स्वतंत्र divisional boundary golden cases

#### JGB-036 · षड्बल की इकाई, न्यूनतम और अनुपात की स्वतंत्र जाँच
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** किसी rule में बलवान ग्रह कहने से पहले विरूप/शस्तियांश, अनिवार्य thresholds और rank सुसंगत होना चाहिए।
- **ठीक करने का निश्चित काम:** Shadbala algorithm compare, requirement tables by planet, units and threshold policy।
- **काम पूरा मानने का प्रमाण:** verified strength inputs; invalid rank/duplicate rejected; documented tolerance।
- **जाँच हेतु स्रोत:** `src/engine/shadbalaEngine.ts` · `src/engine/phase261EvidenceSynthesis.ts`
- **v1.46.33 परीक्षण में प्रगति:** सात ग्रह षड्बल/विरूपा-रूपा/ratio checks
- **अंतिम सत्यापन बाकी:** स्वतंत्र total/threshold comparisons

#### JGB-037 · ग्रह दृष्टि की पद्धति और पूर्ण/विशेष दृष्टियों की एकरूपता
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** दृष्टि राशि/भाव/डिग्री और ग्रह-विशिष्ट special aspects का स्रोत-आधारित configurable अर्थ चाहिए।
- **ठीक करने का निश्चित काम:** policy object for aspect rules + aspect provenance; cross-engine fixtures।
- **काम पूरा मानने का प्रमाण:** हर approved दृष्टि सूत्र के साथ policy version, source and test।
- **जाँच हेतु स्रोत:** `src/engine/customSutraEngine.ts` · `src/engine/advancedSutraEngine.ts`
- **v1.46.33 परीक्षण में प्रगति:** विशिष्ट full-sign aspect method और overlay exclusion
- **अंतिम सत्यापन बाकी:** शास्त्रीय source-specific दृष्टि policies

#### JGB-038 · युति का राशि/भाव/डिग्री अर्थ source-specific होना चाहिए
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** चार मसौदों में राशिगत साथ को preliminary condition माना गया; हर ग्रंथ में युति की एक अनिवार्य परिभाषा नहीं।
- **ठीक करने का निश्चित काम:** explicit conjunction rule per source, or unknown until expert signed interpretation।
- **काम पूरा मानने का प्रमाण:** same-house different-sign और same-sign degree boundary test।
- **जाँच हेतु स्रोत:** `src/engine/phase259CompoundConditionReview.mjs`
- **v1.46.33 परीक्षण में प्रगति:** SAME_SIGN conjunction preliminary evidence, no made-up orb
- **अंतिम सत्यापन बाकी:** source-approved orb/house/sign semantics

#### JGB-039 · उच्च, नीच, स्वगृही, अस्त, वक्री स्थितियों का समेकन
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** ग्रह की dignity को multi-factor फलित के साथ जोड़ा जाए; अलग engines की contradictory labels न रहें।
- **ठीक करने का निश्चित काम:** normalized dignity/combust/retrograde evidence with source policy।
- **काम पूरा मानने का प्रमाण:** expected dignity facts for selected planetary fixtures compare।
- **जाँच हेतु स्रोत:** `src/engine/astronomy.ts` · `src/engine/phase261EvidenceSynthesis.ts`
- **v1.46.33 परीक्षण में प्रगति:** retrograde-speed, combustion-distance, dignity label validator, near-station warning
- **अंतिम सत्यापन बाकी:** actual ephemeris speed / dignity / combustion independent outcomes

#### JGB-040 · राहु/केतु, mean/true node नीति का परीक्षण
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** node-type बदलने पर ग्रह व फलित आउटपुट बदल सकते हैं; report और stored settings तक consistency अनिवार्य।
- **ठीक करने का निश्चित काम:** node-type immutable in chart snapshot, cache key, export and comparative tests।
- **काम पूरा मानने का प्रमाण:** mean/true tests and no stale mixing।
- **जाँच हेतु स्रोत:** `src/engine/astronomy.ts` · `src/engine/kundliStorageEngine.ts`
- **v1.46.33 परीक्षण में प्रगति:** explicit Mean/True node mode and opposite points
- **अंतिम सत्यापन बाकी:** both modes' app/caching/PDF independent comparisons

#### JGB-041 · विंशोत्तरी दशा और अन्तर्दशा की स्वतंत्र तुलना शेष
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** चार खगोलीय उदाहरणों में गणितीय period जाँच हुई, production dasha engine से independent compare नहीं।
- **ठीक करने का निश्चित काम:** nakshatra balance, year convention, rounding, date-boundaries और all layers verify।
- **काम पूरा मानने का प्रमाण:** fixtures पर active MD/AD/PD और boundary dates match; timezone explicit।
- **जाँच हेतु स्रोत:** `PHASE262_BUILD_AND_SHASTRA_REVIEW_REPORT_HI.md` · `src/engine/dashaEngine.ts`
- **v1.46.33 परीक्षण में प्रगति:** entire dasha interval tree, nested bounds, future overlap
- **अंतिम सत्यापन बाकी:** full independent Vimshottari golden cycles and dates

#### JGB-042 · चयनित asOf date के सभी संदर्भों में समान उपयोग की जाँच
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** वर्तमान तारीख, जन्मतिथि, गोचर का समय और दशा की effective date अलग हैं; stale partial run से गलत परिणाम का जोखिम।
- **ठीक करने का निश्चित काम:** one asOfUtc per computation, reversible rerun, delta invalidation checks।
- **काम पूरा मानने का प्रमाण:** asOf बदलने पर downstream reports invalid and recalc; deterministic clocks।
- **जाँच हेतु स्रोत:** `src/engine/unifiedPhalitOrchestrator.ts` · `src/engine/phase265OneClick3503.ts`
- **v1.46.33 परीक्षण में प्रगति:** half-open effective asOf boundaries, stale reports check in previous suite
- **अंतिम सत्यापन बाकी:** every omni/gochar engine with same date in Android

#### JGB-043 · जन्मग्रह व गोचर लेयर की सीमा अन्य modules में जाँचें
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** Phase 267 ने चार मसौदों में isTransitOverlay guard सुधारा; अन्य chart consumers में समान separation की जाँच जरूरी।
- **ठीक करने का निश्चित काम:** natal/transit metadata formally typed, all engines audit against doubled planets।
- **काम पूरा मानने का प्रमाण:** सभी participating modules में natal+transit no fake duplicate or mix।
- **जाँच हेतु स्रोत:** `src/engine/phase259CompoundConditionReview.mjs` · `src/engine/phase260NatalIntegrity.mjs`
- **v1.46.33 परीक्षण में प्रगति:** transit/natal no-mixing code regression
- **अंतिम सत्यापन बाकी:** all other screen consumers and runtime tests

#### JGB-044 · योग निर्माण/भंग पर सार्वभौमिक conflict परीक्षण
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** राजयोग, विपरीत राजयोग, अष्टकवर्ग आदि के विरोधी या भंग नियम अलग code paths से चलते हैं।
- **ठीक करने का निश्चित काम:** yoga IDs, source criteria, cancellation conditions, strength qualifiers central graph।
- **काम पूरा मानने का प्रमाण:** same chart on two screens yields same yoga evidence and exception outcome।
- **जाँच हेतु स्रोत:** `src/engine/sutraPhase35Conflicts.ts` · `src/engine/ashtakavargaEngine.ts`
- **v1.46.33 परीक्षण में प्रगति:** yoga exception stays REVIEW_REQUIRED, structural missing inputs visible
- **अंतिम सत्यापन बाकी:** verified yoga/bhanga central graph and expert source approval

#### JGB-045 · अष्टकवर्ग, भावबल, वर्गबल का स्वतंत्र क्रॉसचेक
- **प्राथमिकता/वर्ग:** `P2` · सत्यापन शेष · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** संख्या तालिका और फलादेश में प्रयुक्त thresholds तथा BAV/SAV totals की स्वतंत्र तुलना आवश्यक।
- **ठीक करने का निश्चित काम:** golden fixtures, conservation invariants and regression for points।
- **काम पूरा मानने का प्रमाण:** reported totals and rule inputs match independent calculations।
- **जाँच हेतु स्रोत:** `src/engine/ashtakavargaEngine.ts` · `src/engine/shadbalaEngine.ts`
- **v1.46.33 परीक्षण में प्रगति:** SAV/BAV 337 invariants, Bhava Bala/Divisional status
- **अंतिम सत्यापन बाकी:** independent numeric gold and strength thresholds

#### JGB-046 · missing बनाम false बनाम invalid का एकरूप three-valued logic
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** कुछ checks UNKNOWN/INVALID लौटाते हैं, बाकी engines में unavailable inputs का semantics समान करना है।
- **ठीक करने का निश्चित काम:** typed TRUE/FALSE/UNKNOWN/INVALID with reasons and propagate into evaluator।
- **काम पूरा मानने का प्रमाण:** missing D9/shadbala/dasha से NO_MATCH या MATCH नहीं बनता।
- **जाँच हेतु स्रोत:** `src/engine/phase259CompoundConditionReview.mjs` · `src/engine/unifiedPhalitOrchestrator.ts`
- **v1.46.33 परीक्षण में प्रगति:** BLOCKED/PARTIAL/REVIEW_REQUIRED distinctions
- **अंतिम सत्यापन बाकी:** all rule evaluators' tri/quad-valued proof and E2E

### समेकित फलित एवं रिपोर्ट

#### JGB-047 · सभी लागू सूत्रों का विषयवार संयुक्त निष्कर्ष पूर्ण नहीं
- **प्राथमिकता/वर्ग:** `P0` · पुष्ट कार्य-अंतर · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** वर्तमान one-click matched सूची और विषयवार count दिखाता है; पूरी multi-rule reconciliation narrative स्वतः नहीं बनती।
- **ठीक करने का निश्चित काम:** evidence graph of same-topic claims, support/conflict/neutral classifications, explainable synthesis।
- **काम पूरा मानने का प्रमाण:** एक chart पर mixed evidence summary with references and no ungrounded prediction।
- **जाँच हेतु स्रोत:** `src/components/SutraOneClick3503Panel.tsx` · `src/engine/phase265OneClick3503.ts`

- **v1.46.36 में प्रगति:** पहले से स्वीकृत, सटीक स्रोत से जुड़े MATCH नियमों का साक्ष्य-आधारित विषयवार सार; अपवाद/प्रमाण-विरोध पर अंतिम फलित रोका; 3,503 मूल अंशों का प्राथमिकता-आधारित समीक्षा बैकलॉग; 10 नए Phase268 परीक्षण सहित 468/468 उपलब्ध `.mjs` regression सफल।
- **अंतिम स्वीकृति बाकी:** विशेषज्ञ सत्यापन, सभी 2,849 शेष अर्थ/शर्तें, मान्य अपवाद नीति, पूर्ण React/Android build तथा वास्तविक कुंडली-परीक्षण के बिना पूर्ण नहीं।

#### JGB-048 · योग उपस्थित बनाम फल समय का अलग निर्णय
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** जन्म योग मिलने पर दशा/गोचर से स्वतः निश्चित समय या फल नहीं निकलना चाहिए।
- **ठीक करने का निश्चित काम:** separate yoga presence, eligibility, timing, exception, unknown states।
- **काम पूरा मानने का प्रमाण:** जन्म योग बिना date evidence के definite event timing न लिखे।
- **जाँच हेतु स्रोत:** `src/engine/unifiedPhalitOrchestrator.ts` · `src/engine/dashaEngine.ts`

#### JGB-049 · विरोधी शास्त्रीय कथनों का precedence reviewer-approved नहीं
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** दो approved rules साथ में विपरीत फल दें तो numerically invented weights से तर्क नहीं बनाना चाहिए।
- **ठीक करने का निश्चित काम:** source edition, condition breadth, exceptions, stated uncertainty, human override ledger।
- **काम पूरा मानने का प्रमाण:** conflicting matched rules both shown, deterministic reason/hold path।
- **जाँच हेतु स्रोत:** `src/engine/sutraPhase35Conflicts.ts` · `src/engine/phase261EvidenceSynthesis.ts`

- **v1.46.36 में प्रगति:** पहले से स्वीकृत, सटीक स्रोत से जुड़े MATCH नियमों का साक्ष्य-आधारित विषयवार सार; अपवाद/प्रमाण-विरोध पर अंतिम फलित रोका; 3,503 मूल अंशों का प्राथमिकता-आधारित समीक्षा बैकलॉग; 10 नए Phase268 परीक्षण सहित 468/468 उपलब्ध `.mjs` regression सफल।
- **अंतिम स्वीकृति बाकी:** विशेषज्ञ सत्यापन, सभी 2,849 शेष अर्थ/शर्तें, मान्य अपवाद नीति, पूर्ण React/Android build तथा वास्तविक कुंडली-परीक्षण के बिना पूर्ण नहीं।

#### JGB-050 · फलित की प्रकाशित भाषा में स्थिति-अनुसार सावधानी
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** स्रोत कथन, सहायक गणना, अप्राप्त डेटा और व्याख्यात्मक निष्कर्ष अलग-अलग स्पष्ट होने चाहिए।
- **ठीक करने का निश्चित काम:** templated output: source verbatim / met facts / exceptions / unresolved / traditional interpretation।
- **काम पूरा मानने का प्रमाण:** published sentence traced to evidence; no unsupported certainty।
- **जाँच हेतु स्रोत:** `src/engine/phase261EvidenceSynthesis.ts` · `src/components/SutraOneClick3503Panel.tsx`

- **v1.46.36 में प्रगति:** पहले से स्वीकृत, सटीक स्रोत से जुड़े MATCH नियमों का साक्ष्य-आधारित विषयवार सार; अपवाद/प्रमाण-विरोध पर अंतिम फलित रोका; 3,503 मूल अंशों का प्राथमिकता-आधारित समीक्षा बैकलॉग; 10 नए Phase268 परीक्षण सहित 468/468 उपलब्ध `.mjs` regression सफल।
- **अंतिम स्वीकृति बाकी:** विशेषज्ञ सत्यापन, सभी 2,849 शेष अर्थ/शर्तें, मान्य अपवाद नीति, पूर्ण React/Android build तथा वास्तविक कुंडली-परीक्षण के बिना पूर्ण नहीं।

#### JGB-051 · पूर्ण 3,503 स्थिति स्क्रीन की उपयोगिता/लंबी सूची
- **प्राथमिकता/वर्ग:** `P2` · नियोजित क्षमता · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** screen 20-20 पंक्तियों की pagination देती है; filters, source sort और reviewer workflow को scale पर QA करना है।
- **ठीक करने का निश्चित काम:** status, page, category, approval, proof gap filters and virtualized scrolling।
- **काम पूरा मानने का प्रमाण:** 3,503 rows low-end Android पर responsive, navigation retains filters।
- **जाँच हेतु स्रोत:** `src/components/SutraOneClick3503Panel.tsx`

- **v1.46.36 में प्रगति:** पहले से स्वीकृत, सटीक स्रोत से जुड़े MATCH नियमों का साक्ष्य-आधारित विषयवार सार; अपवाद/प्रमाण-विरोध पर अंतिम फलित रोका; 3,503 मूल अंशों का प्राथमिकता-आधारित समीक्षा बैकलॉग; 10 नए Phase268 परीक्षण सहित 468/468 उपलब्ध `.mjs` regression सफल।
- **अंतिम स्वीकृति बाकी:** विशेषज्ञ सत्यापन, सभी 2,849 शेष अर्थ/शर्तें, मान्य अपवाद नीति, पूर्ण React/Android build तथा वास्तविक कुंडली-परीक्षण के बिना पूर्ण नहीं।

#### JGB-052 · रिपोर्ट को calculation snapshot से पुनरुत्पादित करना
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** screen में inputSnapshot रहता है; downloadable audit manifest, app/engine/rule versions and hashes को full report से जोड़ना बाकी।
- **ठीक करने का निश्चित काम:** immutable run-id, engine version, source sha, data fingerprint, date, error ledger।
- **काम पूरा मानने का प्रमाण:** same input and rule release produces same result; mismatch detect।
- **जाँच हेतु स्रोत:** `src/engine/phase265OneClick3503.ts` · `src/engine/phase265OneClickCore.mjs`

#### JGB-053 · लंबी गणना में progress, cancellation और partial-state policy
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** सभी इंजन/3,503 आकलन के रन समय और cancel/abort के बाद stale report न बचे।
- **ठीक करने का निश्चित काम:** worker-based calculation, progress stages, AbortController and atomic commit।
- **काम पूरा मानने का प्रमाण:** cancel/failure पर पुरानी रिपोर्ट को नई के रूप में न दिखाएँ; UI responsive।
- **जाँच हेतु स्रोत:** `src/components/SutraOneClick3503Panel.tsx` · `src/engine/workerClient.ts`

#### JGB-054 · एक-क्लिक के वास्तविक positive/negative निजी-रहित chart परीक्षण सीमित
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** चार खगोलीय उदाहरण और चार मसौदों का match chart-study हैं, व्यक्तिगत जीवन-फल या 3,503 नियम परीक्षण नहीं।
- **ठीक करने का निश्चित काम:** consented anonymized real data + synthetic boundary fixtures + expert reviews।
- **काम पूरा मानने का प्रमाण:** हर approved rule के positive, negative, missing and exception tests independent।
- **जाँच हेतु स्रोत:** `PHASE262_BUILD_AND_SHASTRA_REVIEW_REPORT_HI.md`

- **v1.46.36 में प्रगति:** पहले से स्वीकृत, सटीक स्रोत से जुड़े MATCH नियमों का साक्ष्य-आधारित विषयवार सार; अपवाद/प्रमाण-विरोध पर अंतिम फलित रोका; 3,503 मूल अंशों का प्राथमिकता-आधारित समीक्षा बैकलॉग; 10 नए Phase268 परीक्षण सहित 468/468 उपलब्ध `.mjs` regression सफल।
- **अंतिम स्वीकृति बाकी:** विशेषज्ञ सत्यापन, सभी 2,849 शेष अर्थ/शर्तें, मान्य अपवाद नीति, पूर्ण React/Android build तथा वास्तविक कुंडली-परीक्षण के बिना पूर्ण नहीं।

#### JGB-055 · शून्य matched फलित का अर्थ स्पष्ट रखना
- **प्राथमिकता/वर्ग:** `P2` · नियोजित क्षमता · **स्थिति:** प्रगति में
- **मौजूदा कमी/जोखिम:** कोई approved match न मिलने पर “कुछ नहीं होगा” जैसी गलत व्याख्या नहीं होनी चाहिए; screen चेतावनी है, future exports में भी।
- **ठीक करने का निश्चित काम:** same uncertainty copy across UI/PDF/AI; summary of why none matched।
- **काम पूरा मानने का प्रमाण:** 0-match run has honest explanation, counts and pending-data reason।
- **जाँच हेतु स्रोत:** `src/components/SutraOneClick3503Panel.tsx`


### कुंडली मिलान एवं जन्म-इनपुट

- **v1.46.36 में प्रगति:** पहले से स्वीकृत, सटीक स्रोत से जुड़े MATCH नियमों का साक्ष्य-आधारित विषयवार सार; अपवाद/प्रमाण-विरोध पर अंतिम फलित रोका; 3,503 मूल अंशों का प्राथमिकता-आधारित समीक्षा बैकलॉग; 10 नए Phase268 परीक्षण सहित 468/468 उपलब्ध `.mjs` regression सफल।
- **अंतिम स्वीकृति बाकी:** विशेषज्ञ सत्यापन, सभी 2,849 शेष अर्थ/शर्तें, मान्य अपवाद नीति, पूर्ण React/Android build तथा वास्तविक कुंडली-परीक्षण के बिना पूर्ण नहीं।

#### JGB-056 · 36-गुण अष्टकूट तालिका का संस्करणवार मूल स्रोत प्रमाण
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** कोड के अनुसार कुछ edition-cell scans/lipyantaran का प्रत्यक्ष पठन बाकी है; अंक विवाद का source matrix final नहीं।
- **ठीक करने का निश्चित काम:** original printed tables double-review; edition configuration with exact citations।
- **काम पूरा मानने का प्रमाण:** हर कूट/cell के independent verified edition data and tests।
- **जाँच हेतु स्रोत:** `src/engine/matchmakingPdfReport.ts` · `src/engine/matchmakingEditionCellAudit.ts`

#### JGB-057 · मिलान में जन्मस्थान/समयक्षेत्र/DST की cross-person QA
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** वर और वधू का अलग जन्मस्थान/UTC/नक्षत्र एक ही screen/report में सुसंगत होना जरूरी।
- **ठीक करने का निश्चित काम:** multi-country DST and ambiguous-birthtime matching fixtures।
- **काम पूरा मानने का प्रमाण:** same couple displayed and printed nakshatra/guna equal।
- **जाँच हेतु स्रोत:** `src/components/KundliMatchmakingView.tsx` · `src/engine/matchmakingEngine.ts`

#### JGB-058 · मांगलिक परीक्षण के संदर्भ और परिहार की स्थिरता
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** लग्न/चन्द्र आदि संदर्भों के लिए selected tradition और parihara exceptions स्पष्ट reviewer policy।
- **ठीक करने का निश्चित काम:** reference-specific Manglik matrix & exception signoffs; no disguised 36-point changes।
- **काम पूरा मानने का प्रमाण:** groom/bride symmetry, same-policy rule tests, print evidence।
- **जाँच हेतु स्रोत:** `src/engine/matchmakingEngine.ts` · `src/engine/matchmakingPdfReport.ts`

#### JGB-059 · मिलान में निष्कर्ष और मूल कूट अंक का संबंध
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** स्रोत के अनुसार parihara अंक नहीं जोड़े जाते; UI तथा PDF narrative में same original score सही रहना चाहिए।
- **ठीक करने का निश्चित काम:** single canonical snapshot from result, multi-screen comparisons।
- **काम पूरा मानने का प्रमाण:** all 8 koota sum = 36 max, pariharaPointsAdded = 0, output consistent।
- **जाँच हेतु स्रोत:** `src/engine/matchmakingPdfReport.ts`

#### JGB-060 · पुरानी कुंडली से वर-वधू autofill के record-identity edge cases
- **प्राथमिकता/वर्ग:** `P2` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** saved chart खोलते समय दो ग्राहकों का same name/date या account swap होने पर गलत व्यक्ति autofill न हो।
- **ठीक करने का निश्चित काम:** record-ID based selection, duplicate marker, owner scoping tests।
- **काम पूरा मानने का प्रमाण:** no silent swap, cross-owner data access denied।
- **जाँच हेतु स्रोत:** `src/components/KundliMatchmakingView.tsx` · `src/engine/kundliStorageEngine.ts`

#### JGB-061 · कुंडली input validation में जन्म अनिश्चितता का explicit mode
- **प्राथमिकता/वर्ग:** `P2` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** अनुमानित जन्मसमय वाले व्यक्ति के लिए पूर्ण लग्न/दशा या ग्रहफल का दावा न हो।
- **ठीक करने का निश्चित काम:** known/estimated/unknown birthTime status and propagation।
- **काम पूरा मानने का प्रमाण:** uncertain inputs trigger appropriate block/warning in one-click and PDF।
- **जाँच हेतु स्रोत:** `src/engine/kundliBirthEntryValidation.ts` · `src/engine/phase265OneClick3503.ts`


### PDF, AI Copy एवं प्रिंट

#### JGB-062 · 18 और 46 पृष्ठों की वास्तविक PDF page count QA
- **प्राथमिकता/वर्ग:** `P0` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** native PdfRenderer गिनता है, लेकिन Android physical export page count/blank pages device पर सत्यापित नहीं।
- **ठीक करने का निश्चित काम:** two-page modes generate & inspect on devices and sample charts।
- **काम पूरा मानने का प्रमाण:** 18/18 या 46/46, कोई blank/cut page नहीं, expected appendix present।
- **जाँच हेतु स्रोत:** `src/components/Kundli46PageDocument.tsx` · `PHASE260D_EXPORT_MENU_REPORT_HI.md`

#### JGB-063 · PDF HTML Preview जैसी pagination का end-to-end प्रमाण
- **प्राथमिकता/वर्ग:** `P0` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** HTML preview और WebView PDF एक print source इस्तेमाल करते हैं; device CSS, font/watermark flow में mismatch जाँचना जरूरी।
- **ठीक करने का निश्चित काम:** page-by-page screenshot-vs-render diff on 18/46 variants।
- **काम पूरा मानने का प्रमाण:** page boundaries, margins, charts, fonts & numbers match approved visual baselines।
- **जाँच हेतु स्रोत:** `src/engine/kundliPdfPrintFormat.ts` · `PHASE260D_EXPORT_MENU_REPORT_HI.md`

#### JGB-064 · बिना Print Dialog सार्वजनिक Downloads में save की पुष्टि
- **प्राथमिकता/वर्ग:** `P0` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** native Java MediaStore path है; Android 10+/various manufacturers पर Save/Failure/Cancel end-to-end नहीं हुआ।
- **ठीक करने का निश्चित काम:** MediaStore write, error cleanup, duplicate filename, revoke/scoped storage QA।
- **काम पूरा मानने का प्रमाण:** PDF Downloads में openable, correct filename/bytes, no dialog, failure honest।
- **जाँच हेतु स्रोत:** `android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/VerifiedA4PdfStore.java`

#### JGB-065 · गलत PDF byte/page सत्यापन के बाद cleanup
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** %PDF header, page count, file size code checks हैं; crash/partial write/native cache removal के fault injection tests बाकी।
- **ठीक करने का निश्चित काम:** I/O failure simulation, double-save, disk full, interrupted process tests।
- **काम पूरा मानने का प्रमाण:** no leaked temp files; corrupt document never reported saved।
- **जाँच हेतु स्रोत:** `src/engine/a4PdfExportValidation.mjs` · `android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/NativePdfPrintPlugin.java`

#### JGB-066 · AI Copy/PDF केवल दो स्क्रीन की runtime-policy सुरक्षा
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** UI actions hide policy है; export handlers सीधे API/other flows से बुलाए जा सकते हैं या नहीं audit आवश्यक।
- **ठीक करने का निश्चित काम:** central runtime authorization checks, router-level policy, E2E screen test।
- **काम पूरा मानने का प्रमाण:** home, panchang, admin, other screens no PDF/AI action; kundli/matching top ⋮ only।
- **जाँच हेतु स्रोत:** `src/engine/exportMenuPolicy.ts` · `src/components/ScreenExportMenu.tsx`

#### JGB-067 · AI Copy में संवेदनशील जन्म डेटा की पुष्टि/न्यूनतमकरण
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** Copy output में नाम, तारीख, स्थान, मिलान के दो व्यक्तियों की जानकारी शामिल हो सकती है।
- **ठीक करने का निश्चित काम:** user preview/redact option, copy acknowledgement, optional privacy mode।
- **काम पूरा मानने का प्रमाण:** Clipboard only deliberate user action; nonessential personal identifiers absent/redactable।
- **जाँच हेतु स्रोत:** `src/components/KundliManagerView.tsx` · `src/components/KundliMatchmakingView.tsx`

#### JGB-068 · मिलान PDF में लंबे देवनागरी टेक्स्ट और पेज-क्रम का परीक्षण
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** मिलान PDF अलग canvas Unicode path से बनती है; अनेक पृष्ठों व जटिल संयुक्ताक्षरों का device-level audit बाकी।
- **ठीक करने का निश्चित काम:** long-name, Hindi ligature, koota matrix, multipage, font embedding and print tests।
- **काम पूरा मानने का प्रमाण:** PDF text legible, no cut text, all 8 koota and evidence visible।
- **जाँच हेतु स्रोत:** `src/engine/matchmakingPdfReport.ts` · `src/engine/personalityCanvasPdf.ts`

#### JGB-069 · ब्राउज़र PDF fallback की सीमाएँ स्पष्ट
- **प्राथमिकता/वर्ग:** `P2` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** Android print dialog-free exact pagination की बात browser पर बराबर मानना गलत; unsupported platform पर silent success नहीं।
- **ठीक करने का निश्चित काम:** browser app behavior explicitly unsupported/export alternative with label।
- **काम पूरा मानने का प्रमाण:** web display clear unsupported message, no false file claim।
- **जाँच हेतु स्रोत:** `PHASE260D_EXPORT_MENU_REPORT_HI.md` · `src/engine/a4PdfExportValidation.mjs`

#### JGB-070 · रिपोर्ट/Preview stale data से export सुरक्षा
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** कुंडली बदलाव, settings या asOf change के बाद old PDF target preview खुला रह सकता है; consistency audit।
- **ठीक करने का निश्चित काम:** PDF snapshot lock to input fingerprint; mismatch prompts regenerate।
- **काम पूरा मानने का प्रमाण:** same chart settings show in preview and generated file; update invalidates stale।
- **जाँच हेतु स्रोत:** `src/components/KundliManagerView.tsx` · `src/engine/pdfGeneratorEngine.ts`


### ग्राहक डेटा, बैकअप एवं क्लाउड

#### JGB-071 · वास्तविक Firebase multi-device conflict QA लंबित
- **प्राथमिकता/वर्ग:** `P0` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** transaction/check policy source में है, पर वास्तविक Firestore/Emulator पर device A/B simultaneous edits verified नहीं।
- **ठीक करने का निश्चित काम:** 2 devices, offline edit, concurrent update/delete, snapshot reconciliation tests।
- **काम पूरा मानने का प्रमाण:** दोनों users का data intact; conflicts explicit; no silent overwrite।
- **जाँच हेतु स्रोत:** `src/engine/cloudSyncEngine.ts` · `PHASE264_CLOUD_BACKUP_SAFETY_REPORT_HI.md`

#### JGB-072 · क्लाउड conflicting records का UI resolution नहीं
- **प्राथमिकता/वर्ग:** `P1` · पुष्ट कार्य-अंतर · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** वर्तमान guard conflict रोकता है, लेकिन user compare/choose/merge/copy की पूर्ण कार्यप्रणाली नहीं देता।
- **ठीक करने का निश्चित काम:** conflict center with local-vs-cloud diff, keep-both/copy selected fields with audit।
- **काम पूरा मानने का प्रमाण:** all conflict cases resolvable without unreviewed data loss।
- **जाँच हेतु स्रोत:** `src/engine/cloudKundliConflictPolicy.ts` · `PHASE264_CLOUD_BACKUP_SAFETY_REPORT_HI.md`

#### JGB-073 · offline deletions का क्लाउड में सुरक्षित प्रसार सीमित
- **प्राथमिकता/वर्ग:** `P1` · पुष्ट कार्य-अंतर · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** acknowledged revision न मिले तो guarded deletion remote तक नहीं जाता; टकराव प्रबंधन चाहिए।
- **ठीक करने का निश्चित काम:** tombstones with version, deletion review, eventual sync, recovery window।
- **काम पूरा मानने का प्रमाण:** offline delete eventually reconciled or surfaced; never silently ignored।
- **जाँच हेतु स्रोत:** `PHASE264_CLOUD_BACKUP_SAFETY_REPORT_HI.md` · `src/engine/cloudSyncEngine.ts`

#### JGB-074 · स्थानीय और क्लाउड customer note सीमा अलग
- **प्राथमिकता/वर्ग:** `P1` · पुष्ट कार्य-अंतर · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** local notes 4,000 chars, Firestore 2,000; बड़ा note cloud sync से रुकेगा।
- **ठीक करने का निश्चित काम:** lossless schema upgrade and Firestore rules, backward compatibility, migration।
- **काम पूरा मानने का प्रमाण:** 4,000-char notes sync across devices with exact bytes, no truncation।
- **जाँच हेतु स्रोत:** `PHASE264_CLOUD_BACKUP_SAFETY_REPORT_HI.md`

#### JGB-075 · क्लाउड स्कीमा में जन्म रिकॉर्ड metadata अधूरा
- **प्राथमिकता/वर्ग:** `P1` · पुष्ट कार्य-अंतर · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** कुछ local fields gender, locationId, non-default defaultDivision आदि supported नहीं; sync lossless नहीं।
- **ठीक करने का निश्चित काम:** versioned cloud schema, rules and migration; all relevant birth/calculation fields।
- **काम पूरा मानने का प्रमाण:** local → cloud → other device roundtrip equality।
- **जाँच हेतु स्रोत:** `PHASE264_CLOUD_BACKUP_SAFETY_REPORT_HI.md` · `src/engine/cloudSyncEngine.ts`

#### JGB-076 · क्लाउड ग्राहक डेटा end-to-end encrypted नहीं
- **प्राथमिकता/वर्ग:** `P0` · पुष्ट कार्य-अंतर · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** Firestore owner-restricted है लेकिन end-to-end encryption नहीं; व्यक्तिगत birth details cloud plaintext fields हो सकते हैं।
- **ठीक करने का निश्चित काम:** end-to-end field encryption + key management, security implications and recovery design।
- **काम पूरा मानने का प्रमाण:** provider cannot read protected fields; authorized device decrypts; conflict still works।
- **जाँच हेतु स्रोत:** `PHASE264_CLOUD_BACKUP_SAFETY_REPORT_HI.md`

#### JGB-077 · स्थानीय Kundli storage encrypted-at-rest नहीं
- **प्राथमिकता/वर्ग:** `P0` · पुष्ट कार्य-अंतर · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** स्रोत रिपोर्ट अनुसार localStorage स्वयं encrypted-at-rest नहीं; shared unlocked WebView/browser risk है।
- **ठीक करने का निश्चित काम:** Android Keystore-backed key, indexedDB encrypted records or secure native storage; migration।
- **काम पूरा मानने का प्रमाण:** offline data unreadable outside authenticated app context under documented threat model।
- **जाँच हेतु स्रोत:** `PHASE263_CLIENT_MANAGEMENT_REPORT_HI.md` · `src/engine/kundliStorageEngine.ts`

#### JGB-078 · मोबाइल पर ग्राहक बैकअप और restore का end-to-end परीक्षण
- **प्राथमिकता/वर्ग:** `P0` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** AES-GCM roundtrip unit tests सफल हैं; Android file picker/permissions/rotation/crash case सत्यापित नहीं।
- **ठीक करने का निश्चित काम:** real phone backup/export/import, wrong passphrase, corrupted file, interrupted restore QA।
- **काम पूरा मानने का प्रमाण:** restored records exact match, invalid files blocked, no partial corrupt write।
- **जाँच हेतु स्रोत:** `src/engine/secureBackupEngine.ts` · `PHASE263_CLIENT_MANAGEMENT_REPORT_HI.md`

#### JGB-079 · पासफ़्रेज़ खोने और recovery/rotation नीति नहीं
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** 12+ char passphrase सुरक्षित है पर user भूलने पर recovery, key rotation और secure storage instructions होने चाहिए।
- **ठीक करने का निश्चित काम:** clear no-recovery warning, re-encrypt with new passphrase, recovery tests।
- **काम पूरा मानने का प्रमाण:** wrong passphrase safe reject; rotation old/new backups unaffected।
- **जाँच हेतु स्रोत:** `src/engine/secureBackupEngine.ts` · `PHASE263_CLIENT_MANAGEMENT_REPORT_HI.md`

#### JGB-080 · legacy/unscoped और अन्य खाते के सुरक्षित माइग्रेशन का UX
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** cross-owner backups guard के कारण reject होते हैं; authorized transfer के लिए explicit import/ownership flow नहीं।
- **ठीक करने का निश्चित काम:** user-confirmed owner transfer wizard, provenance and audit, no mass auto migration।
- **काम पूरा मानने का प्रमाण:** authorized legacy migration with independent safeguards; unauthorized blocked।
- **जाँच हेतु स्रोत:** `src/engine/clientBackupScope.ts` · `PHASE264_CLOUD_BACKUP_SAFETY_REPORT_HI.md`

#### JGB-081 · backup restore atomicity तथा versioned schema migration
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** merge/replace में power loss, quota full, old backup schema update पर rollback test चाहिए।
- **ठीक करने का निश्चित काम:** transactional staging, checksum, schema-version migrations, rollback。
- **काम पूरा मानने का प्रमाण:** fault injection leaves old data intact; restart recovers safely।
- **जाँच हेतु स्रोत:** `src/components/BackupRestoreCenter.tsx` · `src/engine/secureBackupEngine.ts`

#### JGB-082 · क्लाइंट डुप्लिकेट के सुरक्षित manual merge का workflow
- **प्राथमिकता/वर्ग:** `P2` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** समान नाम+जन्मतिथि केवल संभावित डुप्लिकेट; duplicate detection के बाद keep-both/merge options नहीं हैं।
- **ठीक करने का निश्चित काम:** side-by-side compare, owner verified merge, reversible action, preserves history।
- **काम पूरा मानने का प्रमाण:** no automatic delete; approved merges reversible and tested।
- **जाँच हेतु स्रोत:** `PHASE263_CLIENT_MANAGEMENT_REPORT_HI.md` · `src/components/KundliManagerView.tsx`

#### JGB-083 · account switch/guest/user isolation का integration परीक्षण
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** unit-level isolation exists; actual login/logout, guest recovery, cloud login across users on device test needed।
- **ठीक करने का निश्चित काम:** mixed guest/user sessions and storage roundtrips on Android/Browser।
- **काम पूरा मानने का प्रमाण:** user B sees zero user A records; unscoped recovery explicit only।
- **जाँच हेतु स्रोत:** `src/engine/kundliStorageEngine.ts` · `src/engine/authSystem.ts`

#### JGB-084 · app lifecycle kill/resume में recent client edits durability
- **प्राथमिकता/वर्ग:** `P2` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** native preference backup scheduling मौजूद है; OS background kill में recent writes और cloud queue recovery QA आवश्यक।
- **ठीक करने का निश्चित काम:** rapid save-kill-relaunch, screen rotation and background network tests।
- **काम पूरा मानने का प्रमाण:** last acknowledged edit persists, no duplicate or overwrite।
- **जाँच हेतु स्रोत:** `src/App.tsx` · `src/engine/backupStorageAdapter.ts`

#### JGB-085 · ग्राहक data deletion और retention पर नीति
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** क्लाउड/backup/offline copies में delete का scope और retention user को स्पष्ट नहीं।
- **ठीक करने का निश्चित काम:** account/data erase, local/exported backup notice, GDPR-style delete tests as appropriate।
- **काम पूरा मानने का प्रमाण:** delete request completes for controllable stores and gives accurate residual-backup disclosure।
- **जाँच हेतु स्रोत:** `src/engine/cloudSyncEngine.ts` · `src/engine/secureBackupEngine.ts`


### पंचांग, मुहूर्त एवं अन्य ज्योतिष

#### JGB-086 · पंचांग का देशांतर आधारित स्थानीय सूर्योदय cross-check
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** तिथि/वार/नक्षत्र sunrise anchoring स्थान व DST पर निर्भर; independent drik reference cases चाहिए।
- **ठीक करने का निश्चित काम:** multi-city/timezone sunrise, tithi end and calendar day comparative fixtures।
- **काम पूरा मानने का प्रमाण:** known reference values within declared tolerance, exclusions documented。
- **जाँच हेतु स्रोत:** `src/engine/hinduCalendarPanchangEngine.ts` · `DRIK_PANCHANG_REMAINING_ISSUES_VERIFIED_2026-11-07_HI.md`

#### JGB-087 · तिथि/नक्षत्र/योग/करण संक्रमण और दिन-सीमा परीक्षण
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** local midnight और sunrise के आसपास समय-परिवर्तन से दो तिथि/दो दिन परिणाम हो सकता है।
- **ठीक करने का निश्चित काम:** transition-based test cases at exact boundary and ±1 minute。
- **काम पूरा मानने का प्रमाण:** timeline, calendar date and report display consistent。
- **जाँच हेतु स्रोत:** `src/engine/hinduCalendarPanchangEngine.ts` · `src/engine/liveSankalpPanchang.ts`

#### JGB-088 · एकादशी/पर्व/व्रत बहुदिन निर्णय का authoritative audit
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** अलग परंपराओं में व्रत दिन अलग हो सकते हैं; ऐप के selected convention और source को स्पष्ट रखना होगा।
- **ठीक करने का निश्चित काम:** edition and locality aware decision traces; independent 12-month fixtures。
- **काम पूरा मानने का प्रमाण:** all dual-date cases with named rule and crosscheck।
- **जाँच हेतु स्रोत:** `PHASE60_EKADASHI_DUAL_DATE_CALENDAR_HINDI.md` · `src/engine/hinduCalendarPanchangEngine.ts`

#### JGB-089 · मुहूर्त पर स्थानीय नियम, निषेध और अपवाद का crosscheck
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** भद्रा, तिथि, नक्षत्र, समयखंड, राहुकाल आदि बिना source precedence गलत शुभ परिणाम दे सकते हैं।
- **ठीक करने का निश्चित काम:** source-specific priorities, daylight saving, timezone, exceptions and manual signoff。
- **काम पूरा मानने का प्रमाण:** muhurat boundary fixtures with accepted exclusions; clear no-result reason।
- **जाँच हेतु स्रोत:** `src/engine/muhuratEngine.ts` · `src/engine/muhuratVersionedRuleEngine.ts`

#### JGB-090 · ग्रहण, दिशा, विशेष चक्र modules की independent QA
- **प्राथमिकता/वर्ग:** `P2` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** इंजनों का अस्तित्व परीक्षण की पूर्ण प्रमाणिकता नहीं; ग्रहण दृश्यता, कम्पास अनुमति और चक्र शर्तों का crosscheck।
- **ठीक करने का निश्चित काम:** eclipse circumstances reference; device sensor calibration; source scope review。
- **काम पूरा मानने का प्रमाण:** engine-specific fixtures and device tests signed।
- **जाँच हेतु स्रोत:** `src/engine/specialChakraEngine.ts` · `src/engine/vastuCompassEngine.ts`

#### JGB-091 · प्रश्न/BTR/BNN/अंकज्योतिष में stale context guard
- **प्राथमिकता/वर्ग:** `P2` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** कुंडली बदलने पर सभी ancillary modules में पिछला जन्म डेटा या गणना न रह जाए।
- **ठीक करने का निश्चित काम:** dependency invalidation matrix across each screen, switching sessions tests。
- **काम पूरा मानने का प्रमाण:** new session never shows prior person result; incomplete inputs block output。
- **जाँच हेतु स्रोत:** `src/App.tsx` · `src/components/BTRViewer.tsx` · `src/components/BhriguNandiNadiView.tsx`


### यूआई, ऑफलाइन एवं प्रदर्शन

#### JGB-092 · छोटे Android स्क्रीन पर होम/कुंडली नेविगेशन QA
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** मोबाइल स्क्रीन में बड़ा लोगो, sticky header, nested sections और तीन-डॉट menu सही दिखने का screenshot matrix शेष।
- **ठीक करने का निश्चित काम:** 320-480dp devices, font-scale 200%, landscape, dark mode interaction tests।
- **काम पूरा मानने का प्रमाण:** no clipped menu, overlapping button or trapped navigation。
- **जाँच हेतु स्रोत:** `src/components/HomePageHub.tsx` · `src/components/KundliManagerView.tsx`

#### JGB-093 · दीर्घ 3,503-लाइन फलित स्क्रीन की low-end performance
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** list + filters+evidence large data; older phones पर main thread blocking का profiling नहीं।
- **ठीक करने का निश्चित काम:** virtualized list, memory budgets, performance harness + 3,503 dataset।
- **काम पूरा मानने का प्रमाण:** defined device baseline (e.g. tap latency <200ms after load) and no ANR。
- **जाँच हेतु स्रोत:** `src/components/SutraOneClick3503Panel.tsx`

#### JGB-094 · 100MB+ unpacked asset और offline cold-start बजट
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** स्रोत 123MB+ और public लगभग 86MB; वास्तविक Vite output/download size और cold-start profiling बाकी।
- **ठीक करने का निश्चित काम:** audit emitted chunks, lazy assets, offline manifest update, cache limits。
- **काम पूरा मानने का प्रमाण:** bundle-size budget and first offline launch reproducible。
- **जाँच हेतु स्रोत:** `public/` · `scripts/audit-bundle-performance.mjs`

#### JGB-095 · पहली offline लॉन्च और service-worker upgrade safety
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** Service worker caching मौजूद है पर app update के बीच stale HTML/JSON/js mismatch device परीक्षण शेष।
- **ठीक करने का निश्चित काम:** fresh/offline/update/corrupt-cache test scenarios; content-addressed assets。
- **काम पूरा मानने का प्रमाण:** no blank screen, version mismatch detected and safely recovers。
- **जाँच हेतु स्रोत:** `public/sw.js` · `src/components/OfflineUpdateNotice.tsx`

#### JGB-096 · देवनागरी font fallback और PDF Unicode QA
- **प्राथमिकता/वर्ग:** `P2` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** native/browser fonts के difference से गणना लेबल, मात्रा और संस्कृत संयुक्ताक्षर टूट सकते हैं।
- **ठीक करने का निश्चित काम:** Hindi/English/संस्कृत screenshot font matrix with long text।
- **काम पूरा मानने का प्रमाण:** all text readable, chart labels unambiguous and accessible。
- **जाँच हेतु स्रोत:** `PHASE230_BILINGUAL_HINDI_ENGLISH_FONT_REPORT_HI.md` · `src/index.css`

#### JGB-097 · Accessibility screen reader/keyboard focus का व्यवस्थित audit
- **प्राथमिकता/वर्ग:** `P2` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** ग्राफिक कुंडली चार्ट, menus, long tables में aria labels, focus trap, contrast सभी के लिए प्रमाणित नहीं।
- **ठीक करने का निश्चित काम:** WCAG 2.2 AA checklist, keyboard/VoiceOver/TalkBack tests。
- **काम पूरा मानने का प्रमाण:** all primary tasks keyboard/TalkBack accessible, no critical contrast issues。
- **जाँच हेतु स्रोत:** `src/components/KundliChart.tsx` · `src/components/ScreenExportMenu.tsx`

#### JGB-098 · रूट पर वापस लौटने पर state/unsaved inputs
- **प्राथमिकता/वर्ग:** `P2` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** कुंडली से PDF/matching/backup लौटने पर forms और unsaved edits खोने का risk end-to-end QA।
- **ठीक करने का निश्चित काम:** navigation session state tests, unsaved-change guard, deterministic Back behavior。
- **काम पूरा मानने का प्रमाण:** leave and return same uncommitted content or clear prompt。
- **जाँच हेतु स्रोत:** `src/App.tsx` · `src/engine/tabSessionStore.ts`


### सुरक्षा, गोपनीयता एवं संचालन

#### JGB-099 · Firestore security rules का वास्तविक deployment व emulator test
- **प्राथमिकता/वर्ग:** `P0` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** firestore.rules मौजूद हैं, पर deployed version और real multi-user permission tests verified नहीं।
- **ठीक करने का निश्चित काम:** Firebase emulator + staging deployment + restrictive allow/deny cases, indexes。
- **काम पूरा मानने का प्रमाण:** cross-owner reads/writes denied, audit logs and deployed hash recorded।
- **जाँच हेतु स्रोत:** `firestore.rules` · `src/tests/firestore.rules.test.ts`

#### JGB-100 · AI / external API उपयोग में जन्म-डेटा privacy समीक्षा
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** कुछ app modules Google GenAI या अन्य network calls उपयोग करते हैं; प्रत्येक में personal chart fields के भेजने की अनुमति/notice audit चाहिए।
- **ठीक करने का निश्चित काम:** network inventory, consent, data minimization, no secrets in client bundle。
- **काम पूरा मानने का प्रमाण:** explicit opt-in for any PII transfer; traffic test and security review。
- **जाँच हेतु स्रोत:** `package.json` · `src/firebase.ts` · `src/App.tsx`

#### JGB-101 · क्षतिग्रस्त sources/invalid data पर सुरक्षित error messages
- **प्राथमिकता/वर्ग:** `P1` · सत्यापन शेष · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** SHA guards हैं, लेकिन सारे modules में error boundary/no partial stale results की end-to-end consistency audit चाहिए।
- **ठीक करने का निश्चित काम:** fault injection: corrupt JSON, empty IndexedDB, bad network, invalid timezone।
- **काम पूरा मानने का प्रमाण:** no crash or misleading success; actionable retry and audit event。
- **जाँच हेतु स्रोत:** `src/components/AppErrorBoundary.tsx` · `src/engine/phase265OneClickCore.mjs`

#### JGB-102 · संवेदनशील कुंडली परिणामों के सीमित दावा/उपयोग नियम
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** फलित स्वास्थ्य, विवाह, मृत्यु आदि में वैज्ञानिक निश्चितता/परिणाम की गारंटी देना अनुचित है।
- **ठीक करने का निश्चित काम:** source-based traditional interpretation disclaimer plus sensitive-topic human review।
- **काम पूरा मानने का प्रमाण:** no certain/fear-inducing prediction or unwarranted medical/legal claims across exports।
- **जाँच हेतु स्रोत:** `src/components/SutraOneClick3503Panel.tsx` · `src/engine/phase259CompoundConditionReview.mjs`

#### JGB-103 · डेटा एवं गणना के लिए structured anonymized logging
- **प्राथमिकता/वर्ग:** `P2` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** console errors हैं, लेकिन privacy-safe diagnosis, run IDs और crash report triage का shared standard आवश्यक।
- **ठीक करने का निश्चित काम:** PII redaction, error codes, local export of diagnostic metadata, user consent。
- **काम पूरा मानने का प्रमाण:** logs contain no birth date/name by default; repair trace usable。
- **जाँच हेतु स्रोत:** `src/App.tsx` · `src/engine/phase265OneClick3503.ts`

#### JGB-104 · Master Defect Register से release gate बाध्य करना
- **प्राथमिकता/वर्ग:** `P1` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** पहले अलग-अलग Phase सूचियाँ बनीं; एक स्थिर ID/status/closure evidence मानक लागू नहीं था।
- **ठीक करने का निश्चित काम:** यही master register source-of-truth; PR/commit, tests, evidence, signer linked।
- **काम पूरा मानने का प्रमाण:** no item closed without acceptance evidence; reopen same ID on regression。
- **जाँच हेतु स्रोत:** `STABILITY_ROADMAP.md` · `PHASE267_SOURCE_LOCK_AND_EXPERT_EVIDENCE_HI.md`

#### JGB-105 · डेटा/ग्रंथ लाइसेंस और citation provenance audit
- **प्राथमिकता/वर्ग:** `P2` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** ग्रंथ-स्कैन, offline place datasets, fonts, PDFs के उपयोगाधिकार तथा bibliographic source list release में traceable हो।
- **ठीक करने का निश्चित काम:** asset licenses and document/edition provenance inventory, attribution notes।
- **काम पूरा मानने का प्रमाण:** all bundled assets documented or replaced with licensable sources。
- **जाँच हेतु स्रोत:** `public/` · `README_APA_SUTRA_CORPUS_HI.md`

#### JGB-106 · उपयोगकर्ता संचालन और बचाव दस्तावेज़ एक स्थान पर
- **प्राथमिकता/वर्ग:** `P2` · नियोजित क्षमता · **स्थिति:** लंबित
- **मौजूदा कमी/जोखिम:** अलग-अलग 260+ चरण निर्देश हैं; नवीनतम installation/backup/restore/known limitations ढूँढना कठिन।
- **ठीक करने का निश्चित काम:** single operational handbook linked to register and versioned tested procedures。
- **काम पूरा मानने का प्रमाण:** fresh user can install, operate, backup/restore following one validated guide。
- **जाँच हेतु स्रोत:** `README.md` · `PHASE267_WINDOWS_ANDROID_BUILD_HI.md`

## 5. सभी मूल सूत्रों को स्थायी रूप से कैसे ट्रैक करना है
साथ दी गई Excel फाइल में `Original_3503` शीट प्रत्येक मूल उपसूत्र की **ID, पृष्ठ, स्रोत SHA, मूल श्रेणी, समीक्षा-स्थिति और गणना-स्थिति** रखती है। ग्रंथ का लंबा मूल पाठ दोबारा नहीं छापा गया है; source zip में उसी ID से पाठ मिलाया जा सकता है। हर सूत्र के लिए समीक्षा/स्वीकृति इसी पंक्ति पर अपडेट होगी।

- `Compound_79`: 79 संयुक्त सूत्रों का अलग review view; यह 3,503 के ऊपर अतिरिक्त सूत्र नहीं।
- `Evidence_450`: 75 सूत्रों के 450 मानव-साक्ष्य स्लॉट, reviewer और sign-off की जगह।
- `Release_Gates`: न्यूनतम स्वीकृति-परीक्षण एवं वास्तविक लॉग/प्रमाण।
- `Master_Issues`: ऊपर के सभी मुद्दे, स्थिति, owner, संस्करण, परीक्षण परिणाम, reviewers और blockers।

## 6. अनुशासित सुधार क्रम — इसी रजिस्टर में काम आगे बढ़े
1. **रिलीज़ आधार:** JGB-001–JGB-008, पूर्ण npm/typecheck/React/Android टेस्ट गेट।
2. **सुरक्षा:** जाँच और क्लाउड वाले सभी P0, PDF 18/46 पृष्ठ तथा owner isolation को device पर सत्यापित करें।
3. **गणना-मुख्य:** Master Calculation Orchestrator, typed chart snapshot और स्वतंत्र astronomy/dasha fixtures।
4. **शास्त्रीय नियम:** 2,849 व्याख्याएँ, 45 मसौदे, 3 स्रोत-विरोध; 75 संयुक्त सूत्रों के 450 प्रमाण, फिर expert approval।
5. **फलित संयोजन:** approved rules के मिलान, अपवाद, विरोध, दशा-समय का traceable synthesis।
6. **सम्पूर्ण रिलीज़:** ग्राहक बैकअप/क्लाउड, मिलान, पंचांग, UI/performance, accessibility, प्रकाशन और rollback।

## 7. आगे नयी सूची बनाने की आवश्यकता कैसे रोकी जाएगी
1. इसी `Master_Issues` शीट में IDs `JGB-001` से आगे **अपरिवर्तित** रहें; कोई पुराना ID न मिटाएँ।
2. हर परिवर्तन में Status, Owner, Commit/Version, Test evidence, Reviewer और Closure date भरें।
3. कोई नई समस्या मिले तो पुरानी सूची फिर न लिखें—नया ID इसी sheet में जोड़ें और `Original_3503` में संबंधित सूत्र-ID लिंक करें।
4. यदि फिक्स बाद में असफल हो तो वही ID `पुनःखोला` करें, पुराना test evidence न हटाएँ।
5. हर रिलीज़ से पहले `Release_Gates` के P0 शर्तों पर **वास्तविक** ग्रीन प्रमाण चाहिए।
6. शास्त्रीय नियम मानव द्वारा प्रमाणित किए बिना `approved` अथवा `enabled` न हों।

**सीमा:** यह उपलब्ध v1.46.31 स्रोत और रिपोर्टों की व्यापक समीक्षा है, नए उपकरण/जन्म-डेटा/सर्वर से भविष्य में मिलने वाली अनदेखी त्रुटियों की शून्य गारंटी नहीं। उनकी नई पहचान भी इसी मास्टर रजिस्टर में ही जोड़ना होगा।

---
## Stage2 v1.46.32 पर स्थायी रजिस्टर अपडेट — 13 नवंबर 2026
यह नई कमी सूची **नहीं** है। `JGB-029`, `JGB-030`, `JGB-034`–`JGB-038`, `JGB-040`–`JGB-043`, `JGB-045`–`JGB-046` पर कोड-स्तरीय प्रगति दर्ज है, लेकिन कोई मद पूर्ण-सत्यापित नहीं है। `JGB-031`, `JGB-032`, `JGB-033`, `JGB-039`, `JGB-044` अब भी लंबित हैं। विस्तृत गणना, परीक्षण और शेष कार्य `STAGE2_MASTER_CALCULATION_REPORT_HI.md` में हैं। अद्यतन मूल 106-मद Excel `validation/JGB_Master_Defect_Completion_Register_Stage2_v1.46.32.xlsx` में है।

## Stage2 Final Review v1.46.33 — वर्तमान अधिकृत स्थिति (13 नवंबर 2026)

पिछले Stage2 v1.46.32 सारांश की जगह इस अद्यतन प्रमाण को मानें: **18 गणना-मदें प्रगति में, 88 अन्य मदें लंबित, शून्य पूर्ण-सत्यापित**। 17 नए परीक्षणों के साथ कुल **440/440 `.mjs`** पास। Swiss Ephemeris के 132 गैर-व्यक्तिगत **स्वतंत्र reference values** तैयार, लेकिन उनका वास्तविक ऐप परिणामों से मुकाबला **अभी शून्य** है। पूर्ण TypeScript typecheck (`vite/client` dependency), React build, Android APK और विशेषज्ञ सत्यापन अब भी लंबित।

एकमात्र संपादन योग्य मूल ट्रैकर `validation/JGB_Master_Defect_Completion_Register_Stage2_v1.46.33.xlsx` है। इसमें `Master_Issues`, `Stage2_Progress` और `Stage2_Final_Review` टैब देखें। कोई नियम/सूत्र स्वतः स्वीकृत नहीं हुआ।

## Stage2 v1.46.34 — नवीनतम प्रमाण-अद्यतन (13 नवंबर 2026)

यह **मूल 106 मदों की नई सूची नहीं**, पहले के एकल रजिस्टर का अपडेट है। Stage2 के 18 गणना-मदों की स्थिति `प्रगति में` और शेष 88 की स्थिति `लंबित` है। **0 मदें पूर्ण-सत्यापित** हैं।

JGB-031 के लिए अब 132 synthetic Swiss charts में 1,584 वास्तविक ग्रह/लग्न मानों की तुलना करने वाला engine, वास्तविक ऐप `calculateVedicPlanets()` export CLI और 11 fail-closed synthetic/metadata परीक्षण तैयार हैं। कुल **451/451 `.mjs` परीक्षण पास**, स्वतंत्र Swiss 132/132 रेफरेंस दोबारा सफल; **वास्तविक ऐप तुलना 0/132**, क्योंकि `tsx`, `vite/client` सहित npm निर्भरता और Android SDK API36 उपलब्ध नहीं। Node v22.16.0 है, अपेक्षित >=24.12.0; registry `EAI_AGAIN` और offline cache `ENOTCACHED` देखे गए। इनके रहते JGB-001/002/003/031 बंद नहीं किए गए।

अधिकृत संपादन योग्य ट्रैकर `validation/JGB_Master_Defect_Completion_Register_Stage2_v1.46.34.xlsx` है (पूर्व XLSX को ऐतिहासिक snapshot मानें)। नया `Stage2_Swiss_132` टैब सभी 132 synthetic संदर्भों की **APP_NOT_RUN** स्थिति दर्ज करता है। आगामी परीक्षण के लिए `STAGE2_SWISS_132_APP_COMPARISON_READINESS_HI.md` और `npm run verify:stage2-app-swiss` उपयोग करें।

---

## चरण 275 — v1.46.43 · वही स्थायी ID, नया परीक्षण-साक्ष्य

- **JGB-013 / JGB-020 / JGB-021 / JGB-022:** 258 उन्नत सूत्र-संकेतों के विशेषज्ञ-प्रस्तावित एकल conditions को SHA-लॉक स्रोत और वास्तविक Master D1/दशा/D9 snapshot से जोड़कर चार-स्थिति समीक्षा `MATCH`, `NO_MATCH`, `UNKNOWN`, `DATA_CONFLICT` उपलब्ध। पूर्ण सूत्र व्याख्या, अपवाद और मानव स्वीकृति अभी लंबित; कोई नया फलित सक्रिय नहीं।
- **JGB-029 / JGB-046:** D1 natal cache coherence, दशा interval tree, D9 जन्म-देशांतर और family states की fail-closed जाँच; synthetic fixtures पर 19 परीक्षण और पूरे 551/551 `.mjs` regression सफल। स्वतंत्र वास्तविक कुंडली एवं Android/React E2E सत्यापन लंबित।
- 106 ID अपरिवर्तित। नवीन Excel में `Phase275_ChartProbe` पर 258 वास्तविक समीक्षा मामले **NOT_RUN** हैं। स्रोत-लॉक 3,503 की मूल SHA-256 अपरिवर्तित। कोई काम अंतिम CLOSED नहीं।

## चरण 276 — स्थिर रजिस्टर के सात ID पर समीक्षा-इंजन प्रगति (v1.46.44)

- **JGB-013, JGB-020:** 258 उन्नत मूल अंशों का exact source-linked AND/OR/NOT review-only logic graph; शास्त्रीय अर्थ अब भी लंबित।
- **JGB-021:** प्रत्येक शर्त का source-anchored typed validator और पूरे वृक्ष का चार-स्थिति सत्य-नियम; 18 नए targeted tests।
- **JGB-022:** अपवाद का अलग स्रोत-साक्ष्य, MATCH/UNKNOWN/CONFLICT hold और `UNRESOLVED` स्वतंत्र human review।
- **JGB-046:** गणना-विरोध को प्राथमिकता देकर UNKNOWN को false मानने से रोकना।
- **JGB-047:** नियम-पक्ष का संयुक्त review ledger; अंतिम topic-wise approved फलित UI के बराबर नहीं।
- **JGB-049:** एक ही AND शाखा में परस्पर-असंगत ग्रहगणना मान अलग चिह्नित; cross-sutra reviewer precedence अभी शेष।
- **प्रमाण:** `src/tests/phase276CompositeChartReview.test.mjs` 18/18 PASS; पूरे उपलब्ध `.mjs` 569/569 PASS; मूल 3,503 SHA सुरक्षित; 0 नए approved, 0 enabled, 0 published फल।
- **रजिस्टर:** 106 स्थायी ID, स्थिति 29 प्रगति / 77 लंबित / 0 पूर्ण। मूल 106-ID Excel v1.46.44 में Phase276_Review सारांश और 7 ID के साक्ष्य सफल निर्यात हुए; पूर्ण 106-पंक्ति CSV तथा 258 समीक्षा CSV भी सुरक्षित हैं। इस चरण में किसी ID को `पूर्ण-सत्यापित` नहीं किया गया।


## चरण 277 — v1.46.45 · 7 स्थायी मदों की साक्ष्य-प्रगति

- `JGB-013 / 020 / 021`: 258 मूल उन्नत अंशों के source-locked composite प्रस्ताव के लिए 1–12 synthetic/private scenario और 1–16 rule per batch अपेक्षित/वास्तविक त्रि-स्थिति कवरेज; विशेषज्ञ अर्थ सत्यापन अभी लंबित।
- `JGB-022`: अपवाद के MATCH/NO_MATCH/UNKNOWN परीक्षणों की अनुपस्थिति अलग गिनी जाएगी; अपवाद मानवीय निर्णय UNRESOLVED।
- `JGB-046 / 049`: MAHA vs ANTAR parent contradiction दोनों क्रमों में पकड़ा, conjunction pair swapping duplicate रोका; cross-sutra precedence अब भी मानव समीक्षा में।
- `JGB-047`: निजी CLI में evidence-only report, assertion mismatch पर fail code 2; स्वचालित publish 0।
- 581/581 उपलब्ध `.mjs` regression PASS, 30/30 targeted; 258 वास्तविक विशेषज्ञ बैच NOT_SUBMITTED, 0 independent real charts, 0 approved।
- वही 106 स्थायी ID; 29 प्रगति में / 77 लंबित / 0 पूर्ण-सत्यापित।

## चरण 278 — v1.46.46
- JGB-013, 020, 021, 022, 046, 047, 049 में per-exception evidence और explicit expected truth guard जोड़ा; 34/34 लक्षित और 585/585 उपलब्ध mjs PASS।
- 258 expert compound submissions NOT_SUBMITTED; approved/enabled/published 0; मूल 106 ID और सभी statuses अपरिवर्तित।


## Phase283 (v1.46.51) अद्यतन

4 नए स्रोत-बद्ध राशि/भाव प्रारंभिक संकेत; कुल 18 प्रारंभिक संकेत। 640/640 .mjs परीक्षण सफल। 106 मूल ID में 29 प्रगति में, 77 लंबित, 0 पूर्ण। नया विशेषज्ञ-अनुमोदन/फलादेश शून्य। इस चरण की अपडेटेड CSV में सात संबंधित ID का नया प्रमाण सुरक्षित है।
