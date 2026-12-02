# Phase 458 — ग्रह एवं उपग्रह दृश्यता: कार्यान्वयन और जोखिम रिपोर्ट

**आधार:** Phase 457 (`1.48.106`, Android `versionCode 153`)।

**नया स्रोत संस्करण:** `1.48.107`, Android `versionCode 154`।

**स्थिति:** सीमित स्रोत/यूनिट परीक्षण सफल; पूर्ण TypeScript, Production Build एवं वास्तविक Android APK सत्यापन **अवरुद्ध/शेष** हैं। यह **प्रमाणित Android रिलीज नहीं** है।

## 1. वास्तविक परिवर्तन

- `src/engine/extraBodyVisibility.ts`: केंद्रीय दो-Boolean डेटा मॉडल, OFF/OFF डिफॉल्ट, स्थायी ID सिर्फ `uranus`, `neptune`, `pluto`, `gulika`, `mandi`। यम और Pluto एक ही ID हैं। व्हाइटलिस्ट फ़िल्टर अमान्य longitude नहीं दिखाता।
- `src/components/LagnaExtrasSettings.tsx`: Main Settings → उन्नत सेटिंग्स में **ग्रह एवं उपग्रह दृश्यता** — केवल दो सामूहिक ON/OFF स्विच; Master, व्यक्तिगत स्विच और अन्य उपग्रह नाम हटाए। सूर्योदय तथा मांदी के पुराने गणना-चयन **अलग गणना-पद्धति अनुभाग** में सुरक्षित हैं; वे दृश्यता नहीं बदलते।
- `src/engine/lagnaExtrasPreferences.ts`: पुराने `jgb_lagna_extras_v1` डेटा से संगतता। नया `jgb_extra_body_visibility_v2` स्रोत केवल दृश्यता नियंत्रित करता है। पुरानी sunrise/Mandi विधि बनी रहती है।
- `src/components/KundliManagerView.tsx`: D1 का स्वतंत्र quick show/hide checkbox हटाया। D1, मुख्य ग्रह स्थिति सार, विस्तृत ग्रह स्थिति और सत्यापित वर्ग चार्ट/सूची में पाँच-बिंदु प्रदर्शन। मूल नवग्रह array अथवा natal गणना को नहीं बदला। Dn में केवल प्राप्त वर्ग **राशि** दिखती है; D1 के अंश को Dn अंश बताकर नहीं दिखाया जाता।
- `src/engine/extraBodyPdfOverlay.ts`: प्रामाणिक जन्मसमय/स्थान/अयनांश और पहले से मौजूद `calculateLagnaExtras` के साथ presentation-only PDF adapter; कोई खगोलीय मान हार्डकोड नहीं।
- `src/components/AdminPDFStudio.tsx`, `src/components/Kundli46PageDocument.tsx`, `src/engine/vedicUnicodePdfEngine.ts`: PDF A4 प्रीव्यू, D1/समर्थित Dn के चार्ट और ग्रह स्थिति परिशिष्ट तथा वैकल्पिक Unicode/Canvas PDF में वर्तमान दृश्यता लागू। मूल `report.planets` और नवग्रह/षड्बल/दशा रिपोर्ट डेटा अपरिवर्तित। Cache में दृश्यता **और** sunrise/Mandi पद्धति शामिल; सेटिंग परिवर्तन पर cache अमान्य।
- `src/engine/backupStorageAdapter.ts`: पुरानी और नई दृश्यता कुंजी encrypted backup/restore allowlist में स्वीकृत। Native Preferences का critical-key guard इसी allowlist का उपयोग करता है।
- `package.json`, `package-lock.json`, `android/app/build.gradle`: patch संस्करण और Android versionCode का सुसंगत increment।
- पुराने 4 स्रोत-आधारित टेस्ट updated: `phase390CacheCleanup.test.mjs`, `phase430PanchangYoniKoota.test.mjs`, `phase440HomeToolsScreen.test.mjs`, `phase457WeekdayVersionSync.test.mjs`; उनमें से कुछ पुराने स्थिर संस्करण को मानते थे।
- नया test `src/tests/phase458ExtraBodyVisibility.test.mjs`; Windows verification `VERIFY_PHASE458_WINDOWS.cmd`।

## 2. माइग्रेशन के नियम

| पुराना Master | पुराना ग्रह | पुराना उपग्रह | नए ग्रह/उपग्रह |
|---|---|---|---|
| डेटा अनुपस्थित | — | — | OFF/OFF |
| OFF | कोई भी | कोई भी | OFF/OFF |
| ON | ON | OFF | ON/OFF |
| ON | OFF | ON | OFF/ON |
| ON | ON | ON | ON/ON |

यदि पुराने Master में `enabled:true` हो और `outerPlanets`/`upagrahas` keys हों ही नहीं, तो पुराने Phase386 defaults (ON) का पालन होगा; **स्पष्ट गलत प्रकार** के फ़ील्ड को ON नहीं माना जाता। अमान्य v2 डेटा fail-closed OFF/OFF होगा। पुराने localStorage रिकॉर्ड को न मिटाया गया है न overwrite किया गया है; नई v2 कुंजी अलग रहती है।

पुरानी sunrise/Mandi विधियों की गणना व डेटा आगे भी सुरक्षित हैं। यदि नई कुंजी लिखने की सुविधा उपलब्ध नहीं है तो वास्तविक UI में स्थायी सेव असफल होने की चेतावनी है।

## 3. चार अवस्थाएँ और गणना सुरक्षा

सभी अपेक्षित समूहात्मक अवस्थाओं की exact-ID unit जाँच है:

- OFF/OFF → कोई अतिरिक्त बिंदु नहीं।
- ON/OFF → `uranus,neptune,pluto`।
- OFF/ON → `gulika,mandi`।
- ON/ON → कुल पाँच।

`kala`, `mrityu`, `yamaghantaka`, `ardhaprahara`, `dhuma`, `vyatipata`, `parivesha`, `indrachapa`, `upaketu` आदि मौजूदा गणना संरचना से नहीं हटाए गए; **नए अतिरिक्त ग्रह/उपग्रह UI में नहीं दिखेंगे**। मूल सूर्य, चन्द्र, मंगल, बुध, बृहस्पति, शुक्र, शनि, राहु, केतु पर कोई फ़िल्टर लागू नहीं किया गया है। स्वतंत्र विंशोत्तरी संदर्भ सारणी भी असंबद्ध है।

## 4. सत्यापन

| जाँच | स्थिति |
|---|---|
| Phase430–458 संबंधित स्रोत/यूनिट/रेग्रेशन | **179/179 पास** (Node 22 की उपलब्ध strip-types सुविधा) |
| Phase390/391/458 प्राथमिक प्राथमिकता परीक्षण | **21/21 पास** |
| केंद्रीय चार अवस्थाएँ, legacy माइग्रेशन, invalid डेटा, localStorage पुनःपठन | पास |
| Backup adapter `isBackupEligibleKey` runtime जाँच | पास (नई व पुरानी दोनों कुंजियाँ) |
| Source स्तर पर दोनों PDF मार्ग, केवल Main Settings नियंत्रण | पास |
| `scripts/sync-app-version.mjs --check` | पास: `1.48.107` / `154` |
| TS/TSX `transpileModule` parsing | पास, औपचारिक type-check नहीं |
| `npm run lint` / पूर्ण `tsc` | **अवरुद्ध**: Node 24.12+ और स्थानीय npm dependencies अनुपलब्ध |
| `npm run build` | **अवरुद्ध**: नौ फॉन्ट फाइलें अनुपलब्ध |
| Actual React component rendering / PDF visual diff | **अप्रमाणित** (React/runtime packages अनुपलब्ध) |
| Android SDK, APK generation, hardware Back, airplane-mode, device reopening | **अप्रमाणित** |
| ग्रहों की मूल Swiss Ephemeris तुलना | Phase458 में पुनः नहीं चलाई; पुराने गणना इंजन अपरिवर्तित |

दिए गए log: `validation/phase458/related_source_tests.log`, `version_check.log`, `full_typescript_attempt.log`, `full_build_attempt.log`।

## 5. शेष जोखिम और रिलीज़ गेट

1. PDF के वास्तविक 18/46-पृष्ठीय A4 layout और Unicode PDF को Android WebView/प्रिंट viewer पर चारों दृश्यता अवस्थाओं में जाँचना आवश्यक है। भीड़भाड़ वाले चार्ट में छह से अधिक ग्रह होने पर SVG शीर्षक में पूरा विवरण रहता है, संक्षिप्त चार्ट में `+N` हो सकता है।
2. सत्यापित वर्गों में केवल **राशि** की गणना दर्शायी गई है; स्वतंत्र Dn longitude/अंश का दावा नहीं है। कुछ special charts जैसे आरूढ़, KP, शड्बल, फलित में जानबूझकर extras नहीं जोड़े गए, क्योंकि वे साधारण जन्मराशि प्रस्तुतियाँ नहीं हैं।
3. पूर्ण Node 24 + `npm ci` + आवश्यक licensed font assets + `npm run lint` + `npm run build` + Capacitor sync + Android API 36 environment के बाद वास्तविक APK चाहिए।
4. Cross-device native restore, offline cold start और physical-device visibility persistence अभी runtime पर सत्यापित होना शेष है।
5. समान नाम वाले अन्य शास्त्रीय गणना/मुहूर्त फ़ंक्शन जानबूझकर नहीं हटाए गए।

### Windows पर परीक्षण

प्रोजेक्ट के रूट से `VERIFY_PHASE458_WINDOWS.cmd` चलाएँ। स्क्रिप्ट पहले संस्करण, फिर dependencies/लक्षित परीक्षण, फॉन्ट, पूर्ण TypeScript, build और Android build-check जाँचती है। सफल स्रोत जाँच अपने-आप APK या वास्तविक फ़ोन परीक्षण का प्रमाण नहीं है।

**निष्कर्ष:** Phase458 में केंद्रीय UI नियंत्रण, legacy डेटा-सुरक्षा, presentation-only चार्ट/PDF और version-sync लागू। अभी Android certified release नहीं।
