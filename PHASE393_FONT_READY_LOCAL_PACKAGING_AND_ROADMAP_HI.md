# Phase393 — ऑफ़लाइन फ़ॉन्ट तैयारी और शेष दोषों का चरणबद्ध सुधार क्रम

**आधार:** Phase392 Full Source; प्रोजेक्ट संस्करण `1.46.71` और Android `versionName 1.46.71`, `versionCode 118` यथावत।
**इस चरण में गणना, APK और UI के व्यवहार में कोई बदलाव नहीं किया गया।**

## 1. पुष्ट कमी और सुधार का सटीक दायरा

Phase392/393 स्रोत में 9 आवश्यक Noto Sans Devanagari, Vesper Libre और Sumana बाइनरी फ़ॉन्ट **अनुपस्थित (0/9)** हैं। लाइसेंस नोटिस और फ़ॉन्ट डाउनलोड/सत्यापन स्क्रिप्ट पहले से मौजूद थीं, लेकिन बांटे गए ZIP को सीधे पूर्ण ऑफ़लाइन स्रोत पैकेज मानना गलत था।

Phase393 में जोड़ा गया:

1. `scripts/package-phase393-local-font-ready.mjs` — उपयोगकर्ता के **अपने कंप्यूटर** पर, सभी नौ वास्तविक फ़ॉन्ट + लाइसेंस नोटिस पास होने पर ही पूर्ण फ़ॉन्ट-सहित स्रोत ZIP बनाना। कोई फ़ॉन्ट डाउनलोड इस स्क्रिप्ट में नहीं होता।
2. ZIP में `PHASE393_LOCAL_FONT_PROVENANCE.json` — नौ फ़ॉन्टों का प्रति-फ़ाइल SHA-256, आकार, संस्करण और सीमित सत्यापन स्थिति।
3. `.github` तथा `.gitignore` जैसी hidden स्रोत फ़ाइलें बरकरार, जबकि `.env`, निजी keys, `node_modules`, `dist`, build outputs और अन्य स्थानीय/संवेदनशील फ़ाइलें excluded हैं। Symbolic links, duplicate/unsafe ZIP paths पर fail-closed व्यवहार।
4. `PREPARE_PHASE393_LOCAL_FONT_READY_WINDOWS.cmd` — ऑनलाइन फ़ॉन्ट प्रावधान, नौ फ़ॉन्ट जाँच और स्थानीय ZIP निर्माण की सीधी प्रक्रिया; `--offline` mode में पहले से उपलब्ध फ़ॉन्ट चाहिए।
5. `npm run package:font-ready` नाम से पैकेजिंग कमांड और छह नए regression tests।

**महत्त्वपूर्ण सीमा:** इस ChatGPT से दिया जा रहा Phase393 Full Source ZIP अभी भी **SOURCE-ONLY** है, क्योंकि फ़ॉन्ट बाइनरी उसमें प्रदान नहीं की जा रही हैं। इसका अर्थ यह **नहीं** कि सारी फ़ॉन्ट कमी पूर्णतः बंद है। उपयोगकर्ता के अपने कंप्यूटर पर फ़ॉन्ट डाउनलोड/प्रावधान और वास्तविक 9/9 प्रमाणन अभी आवश्यक हैं। ये कमांड सही फ़ॉन्ट उपलब्ध होने पर ZIP बनाना सक्षम करती हैं। केवल फ़ॉन्ट-सहित स्रोत होने से Node/Gradle/Android SDK की offline cache नहीं बन जाती।

## 2. उपयोगकर्ता के अपने Windows कंप्यूटर पर काम करने का क्रम

**आवश्यक:** Node.js `24.12.0+`; इंटरनेट या पहले से स्थानीय नौ प्रामाणिक फ़ॉन्ट।

ऑनलाइन कंप्यूटर पर source ZIP extract करने के बाद:

```cmd
PREPARE_PHASE393_LOCAL_FONT_READY_WINDOWS.cmd
```

यदि नौ फ़ॉन्ट `public/` में पहले से स्वीकृत और स्थापित हैं, बिना इंटरनेट के:

```cmd
PREPARE_PHASE393_LOCAL_FONT_READY_WINDOWS.cmd --offline
```

यदि आपके पास स्थानीय Vesper Libre और Sumana ZIP तथा Noto फ़ॉन्टों का फ़ोल्डर है, तो पहले यह चलाएँ:

```cmd
npm run prepare:fonts -- --offline --vesper "C:\fonts\vesper-libre.zip" --sumana "C:\fonts\sumana.zip" --noto-dir "C:\fonts\noto"
PREPARE_PHASE393_LOCAL_FONT_READY_WINDOWS.cmd --offline
```

उपयोगकर्ता के कंप्यूटर पर `FONT_READY_OUTPUT/JGB_Font_Ready_Source_1.46.71_LOCAL_ONLY.zip` बनाया जाएगा। इसी फ़ोल्डर में अलग integrity report बनती है। गलत या अनुपस्थित फ़ॉन्ट पर ZIP नहीं बनाया जाएगा। **इस चैट में कोई फ़ॉन्ट-बाइनरी या फ़ॉन्ट-सहित ZIP वितरित नहीं की गई है।**

## 3. इस वातावरण में परीक्षण और प्रमाण

- मौजूदा स्रोत में **0/9** फ़ॉन्ट-बाइनरी। फ़ॉन्ट-सहित स्थानीय ZIP बनाना अपेक्षित रूप से fail-closed रहा।
- `node --test src/tests/phase393LocalFontReadyPackaging.test.mjs`: **6/6 पास**।
- `node --experimental-strip-types --test src/tests/*.test.mjs`: **1,798/1,798 पास; 0 असफल** (Phase392 के 1,792 में छह नए परीक्षण)।
- ZIP writer के DEFLATE, UTF-8 path, hidden files, traversal/duplicate rejection, secrets exclusion तथा स्रोत में 0/9 पर अस्वीकृति के परीक्षण पास।
- **शेष:** 9/9 असली फ़ॉन्ट की उपयोगकर्ता-स्थानीय provisioning, Node 24.12+ पर full `npm ci`, TypeScript, build, Android APK/device, actual offline runtime। इस वातावरण में Node 22.16.0 और node_modules नहीं हैं।

## 4. शेष 44 बिंदुओं का सुझाया गया सुधार क्रम

| चरण | कार्यक्षेत्र | मूल ऑडिट बिंदु | सत्यापन का लक्ष्य |
|---|---|---|---|
| **392 — पूरा** | Android versionName/versionCode | 5–7 | 10 पुरानी test failures दूर |
| **393 — tooling तैयार, local fonts लंबित** | 9 offline font assets | 1 | मालिक के कंप्यूटर पर 9/9 font provenance + local package |
| **394** | Node 24.12+, npm, full TypeScript | 2–3 | clean npm ci, tsc --noEmit, build logs |
| **395** | Android APK + device install, fonts/WebView | 4, 30–31 | वास्तविक APK, physical device/browser QA |
| **396** | अरुण–वरुण–यम independent Swiss comparison | 8 | 12 fixture numeric comparison |
| **397** | गुलिक/मांदी एवं सूर्योदय/लग्न | 9 | independent real epoch/day/night sample sets |
| **398** | षड्बल चेष्टा, अयन, अहर्गण | 10–12 | स्रोत-आधारित inputs, no silent fallback |
| **399** | ग्रह युद्ध एवं दृष्टिबल सीमा | 13–14 | सीमांत कोणों के reference tests |
| **400** | भावबल शुभ/पाप वर्ग एवं दृष्टि | 15–16 | contextual inputs + source editions |
| **401** | अष्टकवर्ग 4 पाठांतर पंक्तियाँ | 17 | परंपरा/ग्रंथ के स्पष्ट चयन सहित तुलना |
| **402** | वर्गकुंडली D60 और दशा वर्ष-आधार | 18–19 | सेकंड/मिलीसेकंड सीमाएँ; चुना वर्ष आधार |
| **403** | BTR अधूरी घटना तारीख, ऐतिहासिक TZ | 20–21 | no fabricated event date; DST/IANA |
| **404** | BTR सूर्योदय, seconds, candidate grid | 22–24 | no invented sunrise, inclusive grid tests |
| **405** | विशेष लग्न सूर्योदय + GPS historical TZ | 25–26 | fail-closed astronomical event + correct zone |
| **406** | अतिरिक्त ग्रह errors + PDF + per-kundli setting | 27–29 | स्पष्ट कारण, PDF parity, isolation |
| **407** | PDF/स्क्रीन दृश्य-जाँच | 30–31 | Hindi fonts and chart crowding visual QA |
| **408** | वश्य, योनि और ग्रहमैत्री आदि | 32–34 | मूल अंकतालिकाओं का edition lock |
| **409** | विवाह/मुंडन मुहूर्त | 35 | शास्त्रीय अपवाद और boundary cases |
| **410** | नामकरण, गृहप्रवेश आदि | 36 | edition-specific source audit |
| **411+** | 3,503 फलित सूत्र और 79 संयुक्त शर्तें | 37–39 | विशेषज्ञ-सत्यापन को बैच में पूरा करना; लंबित को अप्रकाशित रखना |
| **412+** | D5/D6/D8/D11 पूरक वर्ग | 40 | source provenance + exact constraints |
| **413+** | IndexedDB, cloud sync/backup, ZIP manifest | 41–43 | device/integration + corruption regression |
| **अंतिम रिलीज़** | clean CI and Android release gates | 44 | सभी उच्च जोखिम gates पास |

**स्थिति नियम:** एक चरण के सफल होने का अर्थ अन्य चरणों के परीक्षण सफल होना नहीं है। मानव विशेषज्ञ द्वारा चुनी जाने वाली शास्त्रीय पद्धति के लिए गणना स्वतः प्रमाणित घोषित नहीं की जाएगी। जाँची हुई अगली Phase393 ZIP से ही अगला चरण शुरू किया जाना चाहिए।
