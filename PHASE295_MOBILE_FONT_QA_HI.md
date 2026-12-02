# Phase295 — ऑफ़लाइन Noto फ़ॉन्ट व मोबाइल UI QA

## किए गए बदलाव
1. `src/App.tsx`: Back और Settings में 44×44px touch targets; Profile min-width/min-height 44px; Home/Backup/Customize shortcuts में desktop पर 44px। 640px से छोटी अंदर की स्क्रीन पर अतिरिक्त emblem और header का Home shortcut नहीं दिखाई देते, लेकिन Bottom Navigation का Home तथा Back उपलब्ध रहते हैं।
2. `scripts/build-phase295-noto-from-local-masters.py`: स्थानीय OFL Noto TTF masters से वास्तविक variable WOFF2 बनाने की **बिना नेटवर्क** प्रक्रिया। Devanagari में GSUB/GPOS/GDEF shaping संरक्षित, दोनों script families पर weight range 100–900; PDF के लिए Regular TTF रखा गया।
3. `scripts/verify-phase295-noto-deep.py`: वास्तविक glyph coverage, variable axes और shaping tables की जाँच।
4. `src/tests/phase295OfflineFontAndMobileHeader.test.mjs`: 5 नए परीक्षण।
5. Noto का Latin भाग स्थानीय NotoSans masters से बना है और CSS में 'Noto Sans Devanagari Latin' नाम से पंजीकृत है। यह आधिकारिक Google Fonts वाला WOFF2 डाउनलोड नहीं है।

## जाँचे गए परिणाम (इस कार्यस्थल पर)
- स्थानीय नौ वास्तविक फ़ॉन्ट: `npm run verify:fonts:all` → **9/9 पास**; इनमें 6 Vesper/Sumana और 3 Noto शामिल।
- Deep Noto parser → **3/3 पास** (कृपया `fonttools` और `brotli` स्थापित करें)।
- `.mjs` suite: `node --experimental-strip-types --test src/tests/*.test.mjs` → **722/722 पास**।
- TypeScript source syntax parse: **804 फ़ाइलें, शून्य syntax errors** (full type-check नहीं)।
- Chromium में वास्तविक स्थानीय फ़ॉन्ट लोड कर अलग HTML fixture पर पाँच चौड़ाई (320,360,390,412,768) × दो text scales (1,1.5) = **10/10 पास**; यह **पूरे React एप्लिकेशन का visual QA नहीं** है।
- मूल ज्योतिष गणना/Data/Services के source में कोई बदलाव नहीं।
- पूरा Vite production build, पूर्ण `.ts/.tsx` suite तथा Android APK/device परीक्षण **अप्रमाणित**।

## वितरण: स्रोत ZIP में फ़ॉन्ट बाइनरी नहीं
फ़ॉन्ट स्वयं उपयोगकर्ता को ZIP में नहीं दिए जा रहे हैं। टेस्ट के दौरान स्थानीय font files मौजूद थीं, **डाउनलोड किए जाने वाले source ZIP में TTF/WOFF2/OTF नहीं होंगे**। इन्हें उपयोगकर्ता की बिल्ड मशीन पर लाइसेंसयुक्त स्रोतों से स्थापित करना होगा। JavaScript प्रीफ्लाइट 9/9 मिले बिना build रोकती है।

### इंटरनेट सहित बिल्ड मशीन
`vesper-libre.zip` तथा `sumana.zip` मूल ZIP को प्रोजेक्ट में रखें, फिर:
```bash
npm run prepare:fonts -- --vesper ./vesper-libre.zip --sumana ./sumana.zip
npm run verify:fonts:all
```
Phase294 downloader Google Fonts से Noto लाने का प्रयास करेगा; नेटवर्क आवश्यक हो सकता है।

### बिना इंटरनेट वाला Noto विकल्प
दस OFL Noto static TTF (`NotoSansDevanagari` तथा `NotoSans` के Thin, Regular, Medium, Bold, Black weights) और उनका लाइसेंस अधिकृत स्रोत से स्थानीय फ़ोल्डर में उपलब्ध हों:
```bash
python -m pip install fonttools brotli
python scripts/build-phase295-noto-from-local-masters.py --font-dir "/path/to/masters" --license-file "/path/to/OFL-license.txt"
npm run install:user-fonts -- "./vesper-libre.zip" "./sumana.zip"
npm run verify:fonts:all
npm run verify:noto:deep
```
फिर Node 24.12+ और सभी npm dependencies के साथ `npm ci`, `npm run build`, `npm run android:sync`, तथा वास्तविक APK/device QA करें। ऐप का फ़ॉन्ट उपयोग offline चलता है; पहले उन्हें build assets में स्थापित करना ज़रूरी है।

## सीमाएँ
कुछ पुराने static Noto masters में interpolate करने लायक outline topology अलग थी; fontTools ने ऐसे glyph के interpolation को छोड़कर Regular outline सुरक्षित रखी। browser में प्रतिनिधि देवनागरी/Latin टेक्स्ट और 400/700 weights लोड हुए, पर हर संस्कृत संयुक्ताक्षर की दृश्य तुलना एवं Android पर सत्यापन अभी बाकी है। इसे Google Fonts के आधिकारिक downloadable variable builds के साथ समान घोषित नहीं किया गया है।
