# Phase369 — विंशोत्तरी एवं योगिनी दशा में जन्म लग्न/दशा लग्न चार्ट केवल क्लिक पर

## अनुरोध और जाँच
दशा टैब में विंशोत्तरी तथा योगिनी दशा खोलते ही जन्म/दशानाथ लग्न चार्ट स्वतः दिखाई दे रहा था। `src/components/KundliManagerView.tsx` में `dashaChartMode` की प्रारंभिक value `'dashanath'` थी और Chart JSX बिना user choice के render होता था।

## किए गए परिवर्तन
1. `dashaChartMode` अब `'dashanath' | 'lagna' | null` है। डिफ़ॉल्ट `null` का अर्थ **कोई चार्ट खुला नहीं** है। दोनों दशा प्रणालियों में यही default लागू है।
2. दशा स्क्रीन पर **दशा लग्न** तथा **जन्म लग्न** बटन दिखाई देते रहेंगे। केवल दबाए गए विकल्प पर उसका chart render किया जाता है। उसी बटन को दोबारा दबाने पर chart बंद हो जाता है; दूसरा बटन दबाने पर उसी chart section में वह view बदलता है।
3. चार्ट बंद रहने पर दशा सूची पूरे उपलब्ध desktop width पर रहती है; चार्ट खुलने पर पुराना 5:7 ग्रिड तथा 1:1 SVG aspect ratio बरकरार है।
4. विंशोत्तरी ↔ योगिनी दशा बदलते ही chart बंद होता है। किसी दूसरे मुख्य tab में जाकर दशा में वापस आने पर भी chart बंद दिखेगा। महादशा/अंतर्दशा के विवरण, गणना, navigation और अन्य tabs को नहीं बदला गया।
5. दिखाई जाने वाली योगिनी दशा के दशानाथ chart का ग्रह अब Yogini period के `planetLord` से लिया जाता है; पहले खाली चयन पर हमेशा विंशोत्तरी महादशा का स्वामी लिया जा सकता था। ग्रह मिलने के बाद मौजूदा `recenterChartToSign` उपयोग होता है, जिससे chart की मूल rendering शैली अपरिवर्तित है।
6. बटनों में `aria-pressed` जोड़ा, ताकि स्क्रीन रीडर चयन स्थिति बता सके।

## बदली फाइलें
- `src/components/KundliManagerView.tsx` — Dashas के chart visibility और layout।
- `src/tests/phase369DashaChartClickToOpen.test.mjs` — 10 नई source/interaction-guard checks।
- `PHASE369_DASHA_CHART_CLICK_TO_OPEN_HI.md` — यह रिपोर्ट।

## स्वतः चलाए गए परीक्षण
- **10/10 नए** Phase369 checks PASS (default hidden, दोनों modes, दोबारा click पर बंद, conditional rendering, full-width list, दोनों Dasha tabs पर reset, अन्य main-tab reset, Yogini lord, पुराने दाशा UI invariants)।
- **1,566/1,566** सभी उपलब्ध `.mjs` regression tests PASS; 0 fail, 0 skip।
- TypeScript/TSX/MTS/CTS parser-level जाँच: **759 फाइलें**, **0 syntax errors** (यह semantic TypeScript type-check नहीं है)।
- Backup encryption/decryption runtime: PASS; ZIP archive/restore runtime: PASS।
- Phase367 source के साथ Full Source और Updates Only ZIP का CRC/byte-content तथा अपरिवर्तित फाइलों का SHA-256 मिलान।

## जाँच की सीमाएँ
- प्रोजेक्ट के `node_modules` तथा नौ font binaries इस वातावरण में नहीं हैं; full `npm run build` / `npm test`, browser UI, Firebase, Android APK या actual mobile tap परीक्षण का दावा नहीं है।
- नई chart visibility `React useState` पर आधारित है; हर chart render पर user click required होने के नियम की static/source checks हैं, वास्तविक Android device UI test बाद में आवश्यक है।
- इस phase में Firebase rules, ग्रह गणना, कुंडली storage और backup logic नहीं बदले गए हैं। Phase368 का release-readiness preflight अभी भी लागू है।
