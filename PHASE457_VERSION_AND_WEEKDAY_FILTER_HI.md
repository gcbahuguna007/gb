# Phase 457 — संस्करण समन्वय और पंचांग खोजक का वार-आधारित प्रदर्शन सुधार

**आधार:** Phase 456 का पूर्ण स्रोत। **नया स्रोत संस्करण:** `1.48.106`; **Android `versionCode`:** `153` (`152` से बढ़ा)। कोई APK जारी या प्रमाणित नहीं हुआ है।

## किए गए परिवर्तन

1. `package.json`, `package-lock.json` के root version और `android/app/build.gradle` का `versionName` समान `1.48.106` कर दिया। Android `versionCode 153` किया। Dependencies के संस्करण नहीं बदले।
2. `scripts/sync-app-version.mjs`: `--check` पर केवल पढ़कर package/lock/Android समन्वय जाँचता है। `--bump` पर एक patch version और एक Android versionCode बढ़ाता है; अन्य dependency/source settings नहीं बदलता। दोनों की असंगति मिलने पर प्रक्रिया रुकती है। `package.json` में `verify:app-version` तथा `bump:app-version` स्क्रिप्ट जोड़ी गईं। `prebuild` की शुरुआत में check जोड़ा गया है ताकि अलग-अलग version वाली production build रोकी जाए। इस चरण में `--bump` एक बार चलाया गया।
3. `src/engine/panchangFinderPerformance.ts`: नया `civilWeekdayMatches` फ़ंक्शन। उपयोगकर्ता ने यदि वार भरा है, तो अंग्रेज़ी तारीख का UTC-आधारित नागरिक weekday गणना करके अलग वार वाले दिनों पर महँगा पंचांग इंजन नहीं चलाता। अज्ञात वार `null` होने पर **कोई फ़िल्टर नहीं**। तारीख की वैधता भी जाँचता है।
4. `src/engine/panchangDateFinder.worker.ts`: घोषित वार को केवल एक बार सत्यापित कर, सभी संभावित अंग्रेज़ी तारीखों पर हल्का प्रारम्भिक फ़िल्टर। संभावित मेल वाली तारीखों की **पहले के समान वास्तविक सूर्योदय/सौर/चन्द्र/संवत् गणना से पुष्टि अनिवार्य** है। अनुचित तारीख केवल वार असंगति में गिनी जाती है। यदि गणना उपलब्ध न हो तो कोई अनुमानित परिणाम नहीं।
5. Phase 447/448 के दो पुराने regression tests में version संख्या का स्थिर assertion भविष्य में version बढ़ाने को रोक रहा था; उन्हें न्यूनतम समर्थित version और Android code जाँच में बदला है। **विंशोत्तरी संदर्भ सारणी की गणना या UI नहीं बदली।**
6. नए `phase457WeekdayVersionSync.test.mjs` में वार, leap-day, DST, अज्ञात वार, गलत तारीख, worker के वास्तविक astronomic verification को न छोड़ने, version sync और अलग अस्थायी fixture में mismatch/bump परीक्षण हैं।

## परीक्षण

| जाँच | परिणाम |
|---|---|
| Phase 293/439/443/444/447–457 संबंधित Node regression tests | **121/121 पास** |
| प्रभावित TS/TSX फाइलें (`check_syntax.cjs`) | **3/3 पास**; यह full TypeScript type-check नहीं |
| `node scripts/sync-app-version.mjs --check` | **PASS** — web, lock, Android समन्वित |
| `node scripts/verify-phase448-reference.mjs` | **PASS** — स्वतंत्र विंशोत्तरी 9/81/729 संरक्षण |
| `npm run lint` | **BLOCKED** — Node 22.16.0; चाहिए >=24.12.0; npm dependencies अनुपलब्ध |
| `npm run build` | **BLOCKED** — नौ अधिकृत फॉन्ट assets में से 0 उपलब्ध |
| `npm run android:apk:check` | **BLOCKED** — Android SDK API 36 और Node 24 अनुपलब्ध; JDK 21 उपलब्ध |
| Android असली डिवाइस/ऑफलाइन Airplane Mode/Back | **NOT RUN** |

**महत्वपूर्ण:** वार-आधारित छँटाई से कम दैनिक पंचांग गणनाएँ लग सकती हैं, पर किसी निश्चित प्रतिशत तेज़ होने का दावा नहीं। सभी 1900–2100 वर्षों/क्षेत्रीय संक्रांति/तिथि सीमाओं का Swiss/JPL से व्यापक स्वतंत्र प्रमाणीकरण अब भी लंबित है।

## संशोधित मौजूदा फाइलें

- `package.json`
- `package-lock.json`
- `android/app/build.gradle`
- `src/engine/panchangFinderPerformance.ts`
- `src/engine/panchangDateFinder.worker.ts`
- `src/tests/phase447ToolsThemeReferenceLabels.test.mjs` — केवल version-assertion
- `src/tests/phase448VimshottariReference.test.mjs` — केवल version-assertion

## नई फाइलें

- `scripts/sync-app-version.mjs`
- `src/tests/phase457WeekdayVersionSync.test.mjs`
- `VERIFY_PHASE457_WINDOWS.cmd`
- `PHASE457_VERSION_AND_WEEKDAY_FILTER_HI.md`

**नहीं बदला:** जन्मकुंडली, दशा/विंशोत्तरी गणना, फलित, PDF, `astronomy.ts`, स्थान डेटाबेस, मुख्य navigation, React UI या निर्भरता versions। केवल version check को production prebuild में शामिल किया गया।

## Windows पर आगे के सत्यापन

Node 24.12+, JDK 21, Android SDK API 36, `npm ci` और परियोजना के लाइसेंस-संगत नौ फॉन्ट assets स्थापित करें; फिर प्रोजेक्ट रूट से `VERIFY_PHASE457_WINDOWS.cmd` चलाएँ। APK बनने के बाद उसी signing identity के साथ पहले वाले versionCode से अधिक build का परीक्षण करें। Android मोबाइल पर Airplane Mode, लंबी खोज, वार फ़िल्टर, Cancel, Back और अलग timezone की जाँच स्वतंत्र रूप से करें।

**अगले संस्करण के लिए:** प्रत्येक नई Phase में `npm run bump:app-version` एक बार, `npm run verify:app-version` और relevant tests चलाएँ। आधिकारिक store/release के वास्तविक versionCode की तुलना भी आवश्यक है; script Play Store पर प्रकाशित अंतिम versionCode नहीं जान सकती।
