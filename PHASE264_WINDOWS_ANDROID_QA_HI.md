# Phase 264 — Windows/Android और Firebase मल्टी-डिवाइस QA सूची

## आवश्यक वातावरण
- **Node.js 24.12+** (प्रोजेक्ट पैकेज की engine आवश्यकता)
- npm registry तक इंटरनेट, `npm ci` हेतु
- Java JDK 21
- Android Studio तथा Android SDK API 36, Platform Tools, Build Tools
- वास्तविक Android फोन या Emulator और 2 परीक्षण Google खाते/उपकरण, Firebase प्रोजेक्ट के अधिकृत tester

## Windows पर सत्यापन
```powershell
node --version
npm ci
npm run lint
node --experimental-strip-types --test src/tests/*.test.mjs
npm run build
npm run android:sync
npm run android:apk:check
npm run android:apk:debug
```

## अनिवार्य मैनुअल QA (बैकअप)
1. A खाते में दो कुंडली बनाएं, नोट संपादित करें; एन्क्रिप्टेड ग्राहक बैकअप बनाएं।
2. A खाते में merge से restore करके सुनिश्चित करें कि रिकॉर्ड-ID दोहराए नहीं जाते।
3. B खाते में A की JSON फाइल खोलें: पूर्वावलोकन चेतावनी आए और Restore disabled रहे।
4. कटी/गलत JSON और गलत पासफ़्रेज़ पर localStorage अपरिवर्तित रहे।
5. पुराने `jyotish_saved_kundlis` backup पर explicit ownership recovery का निर्देश दिखे।
6. `replace` से पहले अलग वर्तमान बैकअप लें; restore होने के बाद ऐप पुनः खोलकर कुंडली पढ़ें।

## अनिवार्य मैनुअल QA (क्लाउड)
1. दो उपकरणों में **एक ही Google खाते** से लॉगिन और एक जैसी कुंडली पर normal sync जाँचें।
2. डिवाइस 1 पर नोट बदलकर sync करें; डिवाइस 2 पर वही बदलाव डेटा-संगति के साथ दिखना चाहिए।
3. नेटवर्क से अलग होकर **दोनों** उपकरणों पर उसी रिकॉर्ड को अलग-अलग संपादित करें। पुनः ऑनलाइन होने पर overwrite की बजाय conflict warning आनी चाहिए।
4. Conflict रहते कोई cloud/local रिकॉर्ड स्वतः delete/merge न हो; दोनों उपकरणों के अलग एन्क्रिप्टेड बैकअप सुरक्षित रखें।
5. 2,001-अक्षर वाला नोट स्थानीय रूप से सुरक्षित रहे, पर cloud sync failure सच बताये; 2,000 अक्षर तक का नोट परीक्षण करें।
6. Google खाता बदलने पर पिछले UID के conflict/revision या ग्राहक डेटा दूसरे खाते में दिखाई न दें।
7. APK में 18/46 पेज PDF pagination, बिना print dialog Downloads, और कुंडली/मिलान के ⋮ मेनू की जाँच करें।

**टिप्पणी:** इस वातावरण में npm offline cache और Android SDK की कमी के कारण इन हार्डवेयर/इंटीग्रेशन चरणों को पूरा नहीं किया जा सका। केवल node `.mjs` परीक्षण सफल हुए हैं।
