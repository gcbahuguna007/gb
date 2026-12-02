# Phase297 — Android build से पहले पूरे किए जा सकने वाले कार्यों का वास्तविक सत्यापन

दिनांक: 14 नवंबर 2026 · आधार: Phase296 का अपरिवर्तित सोर्स ZIP

## उद्देश्य
वास्तविक Android build से पहले source/UI स्तर पर शेष समस्याएँ ठीक करना और ऐसी किसी भी जाँच को सफल न कहना जिसे बिना Node 24, dependencies, APK या फोन के सत्यापित करना असंभव है।

## इस चरण में वास्तविक संशोधन

1. `src/components/DailyPanchangView.tsx` — पर्व-विशेष स्क्रीन के मुख्य मुहूर्त कार्ड और शीर्ष विवरण को चुनी हुई ऐप थीम से जोड़ने के लिए अलग CSS class; समय-प्रारूप के विकल्पों का नामित group; पूरे पर्व-नाम के लिए tooltip; लम्बे स्मार्त/वैष्णव विवरण को छोटे मोबाइल पर wrap करने की व्यवस्था। **मुहूर्त गणना, समय या तिथि नहीं बदले।**
2. `src/index.css` — पर्व-विशेष कार्डों पर scoped color tokens, समय-प्रारूप तथा कॉपी के 44px touch targets, दैनिक विवरण के time-format control का 40px से 44px सुधार। शुभ/अशुभ अथवा एकादशी के अर्थसूचक रंग नहीं बदले।
3. `src/tests/phase297PreBuildUi.test.mjs` — उपर्युक्त बातों पर सात स्रोत-contract टेस्ट।

## वास्तविक परीक्षण

| जाँच | परिणाम | सीमा |
|---|---|---|
| पूरी `.mjs` suite | **738/738 पास** | यह `npm test` की सभी `.ts/.tsx` tests नहीं है |
| Phase297 नए टेस्ट | **7/7 पास** | React mounted runtime नहीं |
| TypeScript source parser | **789 TS/TSX/MTS/CTS फ़ाइलें; 0 syntax errors** | पूर्ण typecheck नहीं |
| CSS parser | **0 syntax errors** | production CSS bundler नहीं |
| Chromium visual fixture | **16/16 पास** (320, 360, 390, 412, 768px; 100%, 150%; 4 थीम) | यह isolated HTML fixture है, वास्तविक React screen नहीं |
| सूत्र/गणना संरक्षित | Phase296 के मुकाबले **453 फ़ाइलें byte-for-byte समान** | ज्योतिषीय परिणामों की स्वतंत्र पुष्टि नहीं |
| Phase296 ZIP के मूल स्रोत | **2104 entries में कोई font binary नहीं थी** | Phase297 में भी शेयर की जाने वाली ZIP में font binaries नहीं हैं |

## शेष गेट — इन्हें पूरा मानना गलत होगा

| श्रेणी | अभी सत्यापन स्थिति | पूरा करने के लिए आवश्यक |
|---|---|---|
| 1. वास्तविक ऐप की सभी स्क्रीन | सिर्फ partial source और browser fixture जाँच | पूरा React ऐप चलाकर Home, पंचांग, कुंडली, मिलान, मुहूर्त, Settings का end-to-end visual QA |
| 2. फ़ॉन्ट एवं Sanskrit shaping | 9/9 स्थानीय फ़ॉन्ट निरीक्षण Phase295/296 में पास; वितरण ZIP में बाइनरी नहीं | लाइसेंसयुक्त binaries target build machine में तैयार कर वास्तविक Android WebView में render QA |
| 3. PDF print / AI Copy | सोर्स स्तर पर exclusive export menu एवं regression tests | असली जन्म-डेटा से PDF निकालकर 18/46-पृष्ठ, मिलान और Unicode text की जाँच |
| 4. वास्तविक पंचांग गणना | सूत्र-इंजन अपरिवर्तित | DST/स्थान, अलग dates और अन्य विश्वसनीय reference से sample comparison |
| 5. TypeScript types तथा सभी `.ts/.tsx` tests | **BLOCKED** — Node 24.12+ और npm dependencies उपलब्ध नहीं | `npm ci`, `npm run lint`, `npm test` |
| 6. production build व offline assets | **BLOCKED** | `npm run build` और sync के बाद asset manifest/byte verification |
| 7. Android SDK/API36 और APK | **BLOCKED** — स्थानीय SDK 36 नहीं | Android SDK/Gradle पर वास्तविक APK बनाना |
| 8. वास्तविक device usability/security | **नहीं परीक्षण किया** | Install/update, offline, backup/restore, permission, screen-reader और crash testing |

## Phase296 से अभी भी लागू release gate

`npm run audit:release-phase296` 11 परिस्थितियों की स्थितियाँ दिखाता है। पिछली स्थानीय जाँच में 4 पास और 7 blocked थे। यह रोक महत्वपूर्ण है; full APK के बिना इसे हरा नहीं बनाना चाहिए।

## निष्कर्ष
इस चरण के *स्रोत-स्तरीय* पर्व-मुहूर्त UI सुधार पूरे हैं और उपलब्ध tests पास हैं। लेकिन **पूरे ऐप के सभी काम पूरे होने का दावा अभी संभव नहीं है**। ऊपर दिए आठ गेट शेष हैं; इनमें से कई का वास्तविक सत्यापन एक सही बिल्ड वातावरण और Android डिवाइस के बिना नहीं हो सकता। इस ZIP को release-ready APK न समझें।
