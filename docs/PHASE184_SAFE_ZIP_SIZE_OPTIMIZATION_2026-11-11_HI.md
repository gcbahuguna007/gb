# चरण 184 · स्रोत-ZIP का सुरक्षित आकार-कमीकरण

**ऐप:** ज्योतिषाचार्य गणेश बहुगुणा  
**दिनांक:** 11 नवम्बर 2026

## उद्देश्य

बिना किसी मूल सूत्र, स्वामित्व, ऑफलाइन सामग्री, मूल चित्र, Android Studio प्रोजेक्ट या PDF फ़ॉन्ट को हटाए डाउनलोड ZIP को छोटा करना। पिछली पूर्ण ZIP अलग से सुरक्षित रखी गई है।

## नई हल्की ZIP से क्या हटाया गया

1. **`dist/` पूरा फ़ोल्डर:** यह Vite का फिर से बनाया जा सकने वाला web build है। उसकी ज़रूरी उत्पादन-फ़ाइलें वर्तमान `android/app/src/main/assets/public/` में पहले से मौजूद हैं। इसलिए यह तीसरी कॉपी केवल स्रोत ZIP में अनावश्यक थी।
2. **`node_modules/`:** कोई dependency पैकेज ZIP में शामिल नहीं; `npm ci` या `npm install` से दोबारा स्थापित होता है।
3. **`.gradle/`, Android के `build/`, `.vite/`, `coverage/` और `.env*`:** कैश, पुराने intermediate build और निजी environment फ़ाइलें ZIP में शामिल नहीं।

किसी मूल फ़ाइल को स्थानीय पूरे प्रोजेक्ट से या पहले बने चरण 183 के संग्रह से नहीं मिटाया गया। सिर्फ़ नए ZIP के अंदर अनावश्यक प्रतियाँ छोड़ी गई हैं। पुराने चरणों के स्रोत-नियम नहीं बदले गए।

## क्या सुरक्षित रखा गया

- `public/` में 200 पृष्ठों के 3,503 उपसूत्रों का मूल डेटा तथा संबंधित PDF और Unicode फ़ॉन्ट।
- `src/`, `scripts/`, `docs/`, `package.json`, `package-lock.json` और अन्य build विन्यास।
- संपूर्ण `android/` प्रोजेक्ट और ऐप चलाने के लिए ज़रूरी `android/app/src/main/assets/public/` की सभी 406 वेब फ़ाइलें, साथ में Capacitor की दो अतिरिक्त bootstrap फ़ाइलें।
- Launcher icon, splash screen, native plugin सेटिंग और Android manifest।
- चरण 183 की संयुक्त स्रोत-संगतता और ऑफलाइन byte-level मिलान वाली रिपोर्ट व परीक्षण।

## Windows पर इसे कैसे चलाएँ

**सिर्फ Android Studio से APK बनाना हो:** हल्की ZIP में `node_modules/` नहीं होता। पहले `app_work` में `npm ci` चलाएँ, फिर `app_work/android` फ़ोल्डर Android Studio में खोलें; Gradle Sync पूरा होने पर `Build > Build APK(s)` चलाएँ। Android की तैयार ऑफलाइन assets पहले से मौजूद हैं। चरण 185 में इसके लिए `CHECK_ANDROID_WINDOWS.cmd` और `BUILD_ANDROID_APK_WINDOWS.cmd` भी जोड़े गए हैं।

**React/TypeScript स्रोत में बदलाव करके नई Android assets बनानी हों:** ZIP से निकाले गए `app_work` फ़ोल्डर में CMD खोलकर क्रम से चलाएँ:

```cmd
npm ci
npm run build
npm run android:sync
npm run verify:release-phase183
```

इससे `dist/` दोबारा बन जाएगा और Android assets नए web build से मेल खाएँगे। Node.js और npm तथा Android Studio/SDK स्थापित होने चाहिए।

**सावधानी:** `public/`, `android/app/src/main/assets/public/`, `android/app/src/main/res/` या bundled PDF फ़ॉन्ट को cache या अनावश्यक duplicate समझकर न हटाएँ; वे अलग-अलग प्रक्रियाओं में आवश्यक हैं।
