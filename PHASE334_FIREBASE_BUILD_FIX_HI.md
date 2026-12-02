# JGB Phase334 — Firebase की झूठी npm जाँच का सुधार

## उपयोगकर्ता के स्क्रीनशॉट में समस्या

`npm ci` सफल हुआ (458 packages installed), लेकिन `npm run verify:toolchain` पर `npm dependency उपलब्ध नहीं: firebase` आया। JGB के वास्तविक स्रोत में Firebase के आयात `firebase/app`, `firebase/auth`, `firebase/firestore` हैं। पुराने Node जाँच-कोड में `require.resolve('firebase')` का प्रयोग Firebase के मॉड्यूलर package exports पर गलत विफलता पैदा कर सकता है।

## क्या बदला?

- `scripts/check-phase287-toolchain.mjs`: केवल `firebase` root जाँचने के बदले `firebase/app`, `firebase/auth`, `firebase/firestore` तीनों वास्तविक प्रवेश-बिंदु जाँचें।
- `scripts/audit-phase296-release-readiness.mjs`: पूर्ण रिलीज़-जाँच में भी वही सुधार।
- `src/tests/phase287ToolchainPreflight.test.mjs`: सामान्य मॉड्यूलर-प्रवेश सफल और सचमुच अनुपलब्ध `firebase/auth` के नकारात्मक परीक्षण।
- `BUILD_JGB_ANDROID_PHASE334_WINDOWS.cmd` और `CHECK_JGB_ANDROID_PHASE334_WINDOWS.cmd`: पहले की Phase333 प्रक्रिया के अनुकूल नए शॉर्टकट।

**ध्यान दें:** Firebase सेटिंग, Cloud डेटा, ग्रह/भाव/सूत्र गणना, UI, Android Native Java अथवा APK signing को नहीं बदला गया है। `package.json` और `package-lock.json` भी नहीं बदले हैं।

## सबसे सरल तरीका — नया पूरा ZIP

1. मौजूदा JGB प्रोजेक्ट का बैकअप रखें।
2. पूरा Phase334 ZIP किसी नए फोल्डर में Extract करें।
3. `CHECK_JGB_ANDROID_PHASE334_WINDOWS.cmd` चलाएँ।
4. `BUILD_JGB_ANDROID_PHASE334_WINDOWS.cmd` चलाएँ।
5. पूरी प्रक्रिया सफल होने पर `APK_READY` में Debug APK मिलेगी।

## पुराने Phase333 में ही सुधार लगाना हो

`JGB_Phase334_Firebase_Only_Fix.zip` Extract करें और ZIP के अंदर की फाइलें **उसी relative folder structure के साथ** अपने `JGB_Phase333_Android` फोल्डर में Copy करें; Windows Replace/Overwrite पूछे तो स्वीकृति दें। उसके बाद उसी प्रोजेक्ट फोल्डर में CMD खोलकर:

```bat
npm run verify:toolchain
```

यदि सफल हो, तो `BUILD_JGB_ANDROID_PHASE334_WINDOWS.cmd` चलाएँ। पुरानी `node_modules` को हटाना आवश्यक नहीं; फिर भी बिल्ड स्क्रिप्ट का `npm ci` lockfile के अनुसार पैकेज दोबारा स्थापित करेगा।

यदि `verify:toolchain` अब भी किसी मॉड्यूल की कमी बताए, तो `npm ls firebase` और `npm ls @firebase/app` चलाकर परिणाम देखें। `npm install firebase` या package-lock को अनावश्यक रूप से न बदलें।

**सत्यापन सीमा:** इस कार्यस्थल पर npm dependencies और Android SDK उपलब्ध नहीं हैं; इसलिए वास्तविक Android APK बनाकर सत्यापित नहीं किया गया। Windows पर नया बिल्ड अगली वास्तविक जाँच देगा।
