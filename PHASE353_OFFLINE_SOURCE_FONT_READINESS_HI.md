# Phase353 — Offline source/font readiness: वास्तविक स्थिति

## प्रमाणित तथ्य

- `JGB_Phase353_CI_CleanCheckout_Fixed_Full_Source.zip` में **0/9** अपेक्षित TTF/WOFF2 font binaries शामिल हैं। ZIP में दो Vesper/Sumana लाइसेंस और Noto notices की टेक्स्ट फ़ाइलें हैं।
- ZIP में `node_modules/`, `dist/` या offline npm cache भी शामिल नहीं है। इसलिए इस ZIP को **self-contained offline build package** नहीं कहा जा सकता।
- `npm run prepare:fonts` इंटरनेट वाले host पर मूल फ़ॉन्टों को लाकर 9/9 की व्यवस्था कर सकता है। यह *online provisioned build* है, font-complete offline source ZIP नहीं।
- फ़ॉन्ट उपलब्ध हों तब भी **पूरा offline Android build** चलाने के लिए Android SDK, Gradle distributions/dependencies, JDK और npm cache की local availability ज़रूरी है। यह चरण यहाँ सत्यापित नहीं किया गया।

## आवश्यक 9 फाइलें

Noto (3):

1. `public/fonts/NotoSansDevanagari-Regular.ttf`
2. `public/assets/fonts/NotoSansDevanagari-Variable.woff2`
3. `public/assets/fonts/NotoSansDevanagari-Latin-Variable.woff2`

Vesper Libre (4):

4. `public/assets/fonts/VesperLibre-Regular.ttf`
5. `public/assets/fonts/VesperLibre-Medium.ttf`
6. `public/assets/fonts/VesperLibre-Bold.ttf`
7. `public/assets/fonts/VesperLibre-Heavy.ttf`

Sumana (2):

8. `public/assets/fonts/Sumana-Regular.ttf`
9. `public/assets/fonts/Sumana-Bold.ttf`

## source-only ZIP audit

```cmd
npm run audit:offline-font-package
```

यह कमांड किसी डाउनलोड के बिना **PRESENT/MISSING** सहित स्थिति दिखाती है; 0/9 पर source ZIP को गलती से offline-ready नहीं कहती। कठोर gate:

```cmd
npm run verify:offline-font-package
```

9/9 valid न होने पर exit code 1, अर्थात build बंद। दोनों कमांड के लिए केवल Node.js चाहिए; npm dependencies स्थापित होना आवश्यक नहीं। JSON output के लिए `node scripts/check-phase353-offline-font-package.mjs --json`।

## वास्तविक offline WEB build (फ़ॉन्ट उपयोगकर्ता की ओर से)

1. किसी अधिकृत स्रोत से स्थानीय `vesper-libre.zip`, `sumana.zip` और तीन Noto files वाला फ़ोल्डर प्राप्त करें। Vesper/Sumana ZIP में `OFL.txt` आवश्यक है। फ़ॉन्ट validation या लाइसेंस जाँच bypass न करें।
2. पहले से online मशीन पर Node 24.12.0+ के लिए `npm ci` चलाकर आवश्यक npm tarballs cache में उपलब्ध कराएँ। Air-gapped मशीन पर वही compatible npm cache होना आवश्यक है; source ZIP अकेला पर्याप्त नहीं है।
3. Windows पर project root में यह चलाएँ:

```cmd
BUILD_JGB_WEB_PHASE353_OFFLINE_WINDOWS.cmd "C:\fonts\vesper-libre.zip" "C:\fonts\sumana.zip" "C:\fonts\noto"
```

यह `--offline` के साथ local fonts स्थापित करता है, सख्त 9/9 font gate चलाता है, `npm ci --offline --include=dev`, TypeScript check, web production build, Android asset sync, generated asset tests और पूरा TS/TSX/MJS test suite चलाता है। `npm_config_offline=true` रहने से nested npm/npx network access नहीं करते। Cache अधूरा हो तो स्पष्ट fail होगा।

यदि नौ validated fonts पहले से root में सही जगह पर हैं, तो इसी `.cmd` को **बिना arguments** चला सकते हैं। Noto, Vesper या Sumana को fabricated/placeholder फ़ाइलों से पूरा नहीं माना जाता।

## Online host पर सामान्य build

इंटरनेट के साथ मूल `BUILD_JGB_WEB_PHASE353_WINDOWS.cmd` उपयोग करें; उसकी font bootstrap प्रक्रिया 9/9 assets पहले तैयार करती है। यह स्वतंत्र offline archive होने का प्रमाण नहीं है।

## Release status और सीमा

यह वितरण **SOURCE-ONLY** है। इस package में font binaries नहीं जोड़ी गई हैं। Binary-free patch में offline readiness diagnostic, fail-closed Windows offline build launcher, tests और प्रलेखन शामिल हैं। यहां Node 22.16.0 है और npm dependencies/पूर्ण font files उपलब्ध नहीं हैं; इसलिए `npm ci --offline`, `npm run build`, Android APK या पूरे TS/TSX/MJS suite के passing होने का दावा **नहीं** है।
