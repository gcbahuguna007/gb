# Phase 455 — पंचांग तिथि खोजक: परिणामों का समूह, स्थानीय समय और स्पष्ट असंगति

## उद्देश्य और आधार
Phase 454 के पूर्ण स्रोत को आधार बनाकर केवल Panchang Date Finder की परिणाम-प्रस्तुति और अनुपस्थित परिणामों की व्याख्या सुधारी गई। यह मौजूदा खगोलीय गणना या स्वतंत्र Swiss Ephemeris का नया प्रमाणन **नहीं** है। ऐप संस्करण `1.48.105` यथावत है।

## मुख्य बदलाव
1. **एक अंग्रेज़ी तारीख के अनेक परिणाम:** `groupPanchangSearchResults()` वास्तविक परिणामों को `isoDate` से समूहबद्ध करता है; गणना-प्रोफाइल, तिथि का क्षण और प्रत्येक मिलान की अपनी `id` व पुष्टि बनी रहती है। एक वास्तविक तारीख से कई परंपरा-मिलान मिलने पर उन्हें एक शीर्षक के नीचे खोला जा सकता है। कोई नया काल्पनिक परिणाम नहीं जोड़ा जाता। समान `id` की पुनः प्राप्त प्रति ही हटती है।
2. **स्थानीय तिथि का समय:** `formatPanchangLocalInstant()` परिणाम के `calendarProfile.timezoneId` में IANA-आधारित तिथि प्रारम्भ, समाप्ति और चुने हुए निश्चित समय का स्थानीय DD/MM/YYYY HH:mm दिखाता है। दृश्य अंकों को हिंदी में बदलता है; UTC में सटीक मूल टाइमस्टैम्प विस्तृत प्रमाण में है। Android के पुराने `Intl` में `shortOffset` न चलने पर नाम सहित स्थानीय समय फिर भी गणना होता है। अवैध UTC/zone पर 'स्थानीय समय उपलब्ध नहीं' लिखा जाता है।
3. **कारणों की सही गिनती:** Worker में असंगति-विषय को प्रत्येक जाँची गई अंग्रेज़ी तारीख पर केवल एक बार गिना जाता है, चाहे उस तारीख पर कई क्षेत्रीय प्रोफाइल स्कैन हुए हों। इससे 'वार/तिथि/सौर मास' की विफलता की संख्या को दोहराए गए प्रोफाइलों से बढ़ाकर नहीं दिखाया जाएगा। `summarizeSearchAbsence()` की संख्या अब 'दिन' के रूप में लिखी जाती है, न कि अस्पष्ट 'बार'। उपलब्ध न हुए खगोलीय प्रमाण को निश्चित 'कोई परिणाम नहीं' नहीं कहा जाता।
4. **उदया से वैकल्पिक खोज:** खाली परिणामों में केवल चन्द्र/संयुक्त खोज के ज्ञात चन्द्र-शर्तों पर 'सूर्योदय-दिवस में व्याप्त तिथि' का विकल्प दिखता है। अगला विकल्प निश्चित स्थानीय समय की खोज है। दोनों विकल्प केवल उपयोगकर्ता के क्लिक से बदलते हैं; किसी दूसरी पद्धति में अपने-आप खोज नहीं चलती।
5. **दृश्य एवं पहुंचयोग्यता:** थीम के `--finder-*` और `--dp-*` रंग, परिणाम समूह में `<details>`/`<summary>`, 44 px क्लिक क्षेत्र और 320px स्क्रीन पर wrap शामिल हैं।

## बदली/नई फाइलें

**संशोधित (4):**
- `src/components/PanchangDateFinder.tsx`
- `src/engine/panchangDateSearchEngine.ts`
- `src/engine/panchangDateFinder.worker.ts`
- `src/index.css`

**नई (5, इस रिपोर्ट सहित):**
- `src/engine/panchangDateResultPresentation.ts`
- `src/tests/phase455FinderGroupedLocalTime.test.mjs`
- `validation/phase455/verify_grouped_results_layout.py`
- `VERIFY_PHASE455_WINDOWS.cmd`
- `PHASE455_PANCHANG_FINDER_RESULTS_LOCALTIME_HI.md`

## परीक्षण (इस वातावरण में चलाए गए)

- Node targeted tests: **93/93 pass** (Phase 293, 439, 449–455)। Phase 455 के 8 नए परीक्षण में समूह, अलग प्रोफाइल, खाली परिणाम, Kolkata/New York स्थानीय समय, DST परिवर्तन, अवैध समयक्षेत्र, वैकल्पिक खोज और असंगति-पाठ शामिल हैं।
- Python Playwright Chromium static DOM/CSS smoke: **5/5 व्यूपोर्ट पास** (320, 360, 375, 412, 768 px); यह मूल React एप्लीकेशन का E2E परीक्षण नहीं है।
- Global TypeScript `transpileModule` syntax checks: 4/4 बदली TS/TSX फाइलें पास; PostCSS parse पास। यह पूर्ण TypeScript typecheck का विकल्प नहीं।
- `npm run lint`: **BLOCKED**; वर्तमान Node v22.16.0 जबकि परियोजना >=24.12.0 माँगती है; `node_modules` और आवश्यक dependencies नहीं हैं।
- `npm run build`: **BLOCKED**; परियोजना के आवश्यक 9 लाइसेंसधारी फॉन्ट assets उपलब्ध नहीं।
- वास्तविक ऐप runtime, WebView, Android hardware Back / Airplane Mode और वास्तविक astronomy-versus-Swiss तुलना: इस चरण में **नहीं चली**।

## अलग रखे गए मॉड्यूल
`src/engine/astronomy.ts`, Solar/Lunar/Samvat/CalendarProfile गणना, `src/App.tsx`, `DailyPanchangView.tsx`, जन्मकुंडली, वास्तविक दशा, विंशोत्तरी संदर्भ सारणी, फलित, PDF, अन्य टूल, package.json और package-lock.json नहीं बदले।

## शेष जोखिम / आगे के कदम
- अधिक परिणामों पर progressive rendering, worker streaming/caching और cancellation की व्यापक QA अगले प्रदर्शन चरण के लिए उचित है।
- वास्तविक उपयोगकर्ता के Android डिवाइस पर परिणाम समूह का टच व्यवहार, स्क्रीन रीडर, locale/DST और पूरा दैनिक पंचांग Back प्रवाह जाँचना बाकी है।
- Node 24.12+, `npm ci`, तथा प्रोजेक्ट के लिए अधिकार-प्राप्त नौ फॉन्ट assets मिलने पर `VERIFY_PHASE455_WINDOWS.cmd` चलाएँ। पूर्ण build तथा Android APK सफल हुए बिना रिलीज प्रमाणन न करें।
