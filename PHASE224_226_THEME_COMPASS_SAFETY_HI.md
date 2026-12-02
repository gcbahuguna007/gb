# Phase 224–226 — दिशायंत्र एवं थीम सुधार (v1.38.0)

## आधार
Phase223 (v1.37.0) स्रोत से आगे। मूल लोगो, ज्योतिषीय सूत्र, सेव्ड कुंडलियाँ, संकल्प और PDF इंजन नहीं बदले।

## 224 — दिशायंत्र
- सेंसर नमूना 6 सेकंड तक न आने या ऐप पृष्ठभूमि में जाने पर उसे LIVE नहीं दिखाया जाता। पिछली दिशा केवल स्पष्ट मैनुअल मोड में जाती है। नई वास्तविक रीडिंग मिलने पर LIVE बटन फिर उपलब्ध होता है।
- सेंसर की कोणीय सटीकता अनुपलब्ध होने पर उसे 'उच्च सटीकता' बताने के बजाय 'सटीकता अज्ञात' दिखाने का संदेश। चुंबकीय बाधा/कैलिब्रेशन संबंधी चेतावनी दृश्य।
- डिफॉल्ट स्थान बदलते ही नए स्थान का चुंबकीय दिक्पात पुनः पढ़ा जाता है; पिछले स्थान के दिक्पात को वर्तमान नहीं माना जाता।
- 2-उँगली pinch zoom, zoom के बाद drag-pan और सीमा पर pan clamp; pointer-cancel सफाई।
- मौजूदा 8 दिशा/16 ज़ोन/32 द्वार-पद और True N/Magnetic N गणना अपरिवर्तित।

## 225 — साझा थीम
- चार मौजूदा रंग योजनाओं की एक साझा कलर-टोकन तालिका, `applyAppearance` से वास्तविक CSS variables (`--appearance-*`) और `data-appearance-palette` अपडेट।
- होम पृष्ठ, मुख्य हेडर, प्राथमिक कार्ड, सेटिंग्स पैनल, नीचे की नेविगेशन पट्टी एवं सामान्य primary buttons/tabs (PDF व Compass को छोड़कर) अब palette tokens लेते हैं।
- उच्च कॉन्ट्रास्ट के लिए अधिक स्पष्ट बॉर्डर और टेक्स्ट; कस्टमाइज़ स्क्रीन में वास्तविक रंग पूर्वावलोकन।
- मौजूदा सेटिंग key `jyotish_appearance_v2`, पुराने विकल्प और डिफॉल्ट रखे गए। नया डेटा-माइग्रेशन नहीं।
- पूरे ऐप की सभी आंतरिक स्क्रीन की हार्ड-कोडेड रंग स्कीम अब भी पूरी तरह परिवर्तित नहीं हुई हैं; आगे वास्तविक मोबाइल दृश्य-जाँच आवश्यक है। SVG कुंडली, PDF और पूर्ण-स्क्रीन दिशायंत्र को अलग नियंत्रित रखा गया है।

## 226 — परीक्षण, सीमा और Android
- 6 नए लक्षित परीक्षण सफल (समयसीमा, pause, pan clamp, वास्तविक रूप-रंग, कोड-वायरिंग, Android version)।
- दोनों शुद्ध TypeScript इंजन फ़ाइलें `tsc` strict में सफल; 4 संशोधित TS/TSX फ़ाइलों का transpile-सिंटैक्स सत्यापन और CSS parse सफल।
- **इस सत्र में पूरा `npm ci`, `npm run lint`, `npm test`, `npm run build`, `npm run android:sync` पूरा नहीं हो सका**: npm dependency download टाइमआउट और उपलब्ध कैश अधूरा है। पुराने 1,864 परीक्षणों की सफलता को नए Phase224–226 की सफलता नहीं माना गया है।
- Android Gradle source `versionName 1.38.0`, `versionCode 39`; पहचान `in.jyotishacharyaganeshbahuguna.app` पहले जैसी।
- **ZIP के अंदर Android `assets/public` पूर्व-बिल्ड (v1.37.0) हो सकते हैं। APK बनाने से पहले `BUILD_PHASE224_226_WINDOWS.cmd` से npm/install, पूर्ण टेस्ट, वेब-बिल्ड और Android sync अनिवार्य हैं।** पुराने assets से बिना build किए APK न बनाएँ।
- Android SDK API36, वास्तविक compass sensor, magnetic interference, 4 palettes on real screens, portrait/landscape और GPS/location-change परीक्षण अभी बाकी।

## संशोधित स्रोत
- `src/components/DishaYantraView.tsx`
- `src/engine/vastuCompassSensorSafety.ts` (नया)
- `src/engine/appearancePreferences.ts`
- `src/components/AppCustomizationStudio.tsx`
- `src/index.css`
- `android/app/build.gradle`
- `src/tests/phase224to226CompassThemeSafety.test.mjs` (नया)
- `BUILD_PHASE224_226_WINDOWS.cmd` (नया)

**सावधानी:** वास्तविक उत्तर-दिशा की प्रमाणिकता सेंसर, चुंबकीय वातावरण, डिवाइस कैलिब्रेशन और स्थान पर निर्भर करती है। मैनुअल मोड को सेंसर माप न मानें।
