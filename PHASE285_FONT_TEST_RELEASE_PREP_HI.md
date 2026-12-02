# Phase 285 — सोर्स, फ़ॉन्ट, टेस्ट एवं रिलीज़ प्रीफ्लाइट

तिथि: 2026-11-14 | आधार: Phase284 v1.46.52 (Without Fonts)

## क्या बदला

1. `npm test` अब `src/tests/*.test.tsx` भी चलाता है; पहले वह एक TSX टेस्ट छूट रहा था।
2. `npm run verify:fonts` तीन ऑफ़लाइन फ़ॉन्ट फ़ाइलों की मौजूदगी, न्यूनतम आकार तथा TTF/WOFF2 हेडर जाँचता है।
3. `npm run install:fonts -- /path/to/fonts-folder` यूज़र द्वारा अधिकृत और उपलब्ध कराए गए सही नाम के तीन फ़ॉन्ट सुरक्षित तरीके से प्रोजेक्ट में कॉपी करता है। यह इंस्टॉलर अपने आप कोई अज्ञात फ़ॉन्ट इंटरनेट से डाउनलोड नहीं करता।
4. `npm run build` अब सबसे पहले फ़ॉन्ट प्रीफ्लाइट चलाता है; `npm run verify:release-preflight` क्रम से फ़ॉन्ट, टाइपचेक, पूरे टेस्ट, प्रोडक्शन बिल्ड और Android SDK जाँच चलाता है। APK का वास्तविक निर्माण इसके बाद भी अलग से करना होता है।
5. `.github` CI में अब पूरा `npm test` और फ़ॉन्ट प्रीफ्लाइट शामिल है।
6. `exportMenuPolicy.ts` में बदलते हुए बटन टेक्स्ट की समीक्षा की व्यवस्था सुधारी गई है; पुरानी module-level export controls की source cleanup अभी शेष है।

## आवश्यक फ़ॉन्ट (इस सोर्स ZIP में शामिल नहीं)

- `public/fonts/NotoSansDevanagari-Regular.ttf`
- `public/assets/fonts/NotoSansDevanagari-Variable.woff2`
- `public/assets/fonts/NotoSansDevanagari-Latin-Variable.woff2`

फ़ॉन्ट की अधिकृत प्रतियाँ उपरोक्त नामों से एक अलग फ़ोल्डर में रखें। लाइसेंस सूचना `public/fonts/NOTO_LICENSE_AND_NOTICES.txt` में है। केवल नाम बदल देने से वैध Noto Unicode फ़ॉन्ट नहीं बनता; वास्तविक glyph coverage और PDF परीक्षण ज़रूरी हैं।

## सत्यापन आदेश

```sh
npm ci
npm run install:fonts -- /path/to/fonts-folder
npm run verify:fonts
npm test
npm run lint
npm run build
npm run android:apk:check
npm run android:sync
cd android && ./gradlew :app:assembleDebug
```

## इस वातावरण में वास्तविक जाँच

- सभी 80 `.mjs` फ़ाइलों से कुल **656 टेस्ट पास** (`node --experimental-strip-types --test --test-concurrency=4 src/tests/*.test.mjs`)।
- 275 `.ts` और 1 `.tsx` टेस्ट अभी नहीं चले; `npm test` में अब तीनों प्रकार शामिल हैं।
- `npm run verify:fonts` अपेक्षित रूप से तीन ग़ायब assets रिपोर्ट करता है।
- `npm run lint` Vite typings नहीं मिलने से रुकता है।
- `npm ci --offline` npm cache में dependencies न मिलने से रुकता है; Node 22.16.0 पर कुछ package engines 24.12.0+ माँगते हैं। CI में Node 24.12.0 दिया गया है।

## अभी क्या अधूरा है

- इस फ़ॉन्ट-विहीन ZIP के आधार पर PDF rendering को पूर्णतः चालू घोषित नहीं किया जा सकता।
- स्थानीय वातावरण में `tsx`, TypeScript और Vite dependencies न होने से `.ts/.tsx` टेस्ट, typecheck, production build और APK की पुष्टि नहीं हुई।
- मूल 3,503 सूत्रों में पूर्ण गणनात्मक कवरेज स्थापित करने, शेष व्याख्या/मसौदे/स्रोत-विरोध का विशेषज्ञ सत्यापन अभी बाकी है। इस चरण में स्रोत सूत्रों को नहीं बदला गया।
- legacy PDF/AI बटन अनेक components में मौजूद हैं। ऐप का साझा UI policy उन्हें छिपाता है; स्रोत से सभी पुराने control हटाने और संबंधित component tests अपडेट करने का अलग चरण आवश्यक है।

**रिलीज़ स्थिति: NOT VERIFIED / परीक्षण APK बनना व वास्तविक Android पर जाँचना बाकी।**
