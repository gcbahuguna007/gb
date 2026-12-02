# Phase 228 — दिशायंत्र सेंसर-प्राथमिकता और Android सत्यापन रिपोर्ट

## आधार

Phase 227 के संशोधित स्रोत (`1.38.0`, `versionCode 39`) से आगे का सीमित सुधार। यह **स्रोत पैच** है, APK या पूरी तरह परीक्षण की गई Android रिलीज़ नहीं।

## पुष्टि हुई समस्या और लागू समाधान

- Android पर Capacitor Native दिशा-सेंसर और WebView के `deviceorientationabsolute`, `deviceorientation` तथा वैकल्पिक sensor fusion इवेंट एक साथ आ सकते थे। स्रोत में Native रीडिंग के बाद भी Browser की अलग heading स्वीकार हो सकती थी, जिससे सूई का रुख अनावश्यक रूप से बदलने का जोखिम था।
- Native दिशा-रीडिंग मिलने के अगले **2 सेकंड तक** WebView की दूसरी रीडिंग को प्राथमिकता नहीं दी जाएगी। Native रीडिंग बंद होने पर WebView सेंसर स्वचालित रूप से fallback होगा।
- हाल में पूर्ण/absolute रीडिंग मिलने पर साधारण relative orientation रीडिंग को अस्थायी रूप से रोका जाएगा; absolute बंद हो तो fallback फिर संभव होगा। पुराने `hasAbsoluteEvent` के हमेशा-के-लिए लॉक को हटाया गया है।
- यदि सेंसर और मैनुअल दोनों में कोई सक्रिय दिशा नहीं है, तो ‘मैनुअल सक्रिय’ की गलत स्थिति की जगह **‘सेंसर उपलब्ध नहीं’** दिखेगा।
- सेंसर सटीकता, दिशाओं का ज्यामिति-इंजन, 8/16/32 विभाजन और compass कैलिब्रेशन गणना नहीं बदली गई।

## बदलने वाली फाइलें

1. `src/engine/vastuCompassSensorSafety.ts`: 2-सेकंड preferred sensor freshness function।
2. `src/components/DishaYantraView.tsx`: native/browser priority और अनुपलब्ध-सेंसर संदेश।
3. `src/tests/phase228CompassSourcePriority.test.mjs`: तीन नए परीक्षण।
4. `VERIFY_PHASE228_WINDOWS.cmd`: Windows पर लॉक्ड डिपेंडेंसी, पूर्ण टेस्ट, बिल्ड, Capacitor कॉपी, API 36 चेक और debug APK के लिए क्रमबद्ध स्क्रिप्ट।

## इस वातावरण में किए गए वास्तविक परीक्षण

- 14/14 लक्षित टेस्ट सफल: Phase224–226 के 6, Phase227 के 5 और Phase228 के 3।
- दोनों pure TypeScript इंजन `vastuCompassSensorSafety.ts` व `appearancePreferences.ts` का global `tsc --strict --noEmit` सफल।
- बदले हुए Compass TSX, थीम, App.tsx आदि 5 स्रोतों की transpile/syntax जाँच सफल।
- Phase227 स्रोत ZIP के विरुद्ध बाकी पुराने स्रोतों की SHA-256 अखंडता-जाँच; मूल ज्योतिषीय गणना, रिपोर्ट/PDF, लोगो और यूज़र-डेटा मॉड्यूल में कोई बदलाव नहीं।

## अवरोध और शेष जाँच

- `npm ci --offline` उपलब्ध नहीं हुआ: `yauzl-2.10.0.tgz` cache में नहीं था। नेटवर्क पर npm registry भी उपलब्ध नहीं। इसलिए **पूरी `npm test`, `npm run lint`, `npm run build` और `npm run android:sync` इस वातावरण में सत्यापित नहीं हुए हैं**।
- Android तैयारी-जाँच में Node 22 तथा JDK 21 उपलब्ध थे, पर SDK API 36 नहीं मिला और नया `dist` न बन पाने के कारण `android/app/src/main/assets/public/index.html` अनुपस्थित था।
- वास्तविक Android फोन के सेंसर, 8/16/32 दिशा-विभाजन, चुंबकीय और भौगोलिक उत्तर, टच, ज़ूम तथा चारों थीम की मैनुअल जाँच **शेष** है।
- किसी भी वास्तविक रिलीज़ APK से पहले Windows पर `VERIFY_PHASE228_WINDOWS.cmd` चलाएँ। `app-debug.apk` पुरानी signed release के ऊपर इंस्टॉल न करें; डेटा-सुरक्षित अपडेट के लिए original signing key रखें।

## Android फोन पर अनिवार्य चेकलिस्ट

- Native रीडिंग के दौरान दिशा में अनावश्यक उछाल न हो; native सेंसर बंद होने पर WebView fallback सक्रिय हो सके।
- सेंसर स्थिर 6 सेकंड रीडिंग न दे तो LIVE स्थिति समाप्त हो और स्पष्ट चेतावनी दिखे।
- अनुमति न मिलने पर लाइव दिशा का झूठा दावा न हो; मैनुअल मोड स्पष्ट रहे।
- चारों थीम, टेक्स्ट, बटन, Safe Area, पोर्ट्रेट/लैंडस्केप, पिंच-ज़ूम और पैन सही रहें।
- ऐप के पुराने रिकॉर्ड और सेटिंग्स, मूल लोगो, गणना तथा PDF अपरिवर्तित रहें।
