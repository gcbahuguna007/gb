# चरण 130–133 : Windows से Android APK (1.8.0)

**नवीनतम चरण 185 के लिए:** ZIP में `node_modules/` और पुनर्निर्माण योग्य `dist/` नहीं है। Android Studio के Gradle Sync से **पहले `npm ci`** चलाएँ, या सीधे `CHECK_ANDROID_WINDOWS.cmd` और `BUILD_ANDROID_APK_WINDOWS.cmd` उपयोग करें। विस्तृत निर्देश `docs/PHASE185_ANDROID_ONE_CLICK_APK_WINDOWS_2026-11-11_HI.md` में हैं। नीचे के चरण पुराने संस्करण के लिए रखे गए हैं।

1. ZIP को **पुराने प्रोजेक्ट के ऊपर Extract न करें**; नए फ़ोल्डर में Extract All करें।
2. Android Studio खोलें → Open → ZIP से निकला **android** फ़ोल्डर चुनें।
3. Gradle Sync होने दें; Android SDK/Gradle डाउनलोड माँगे तो Android Studio की सूचना देखें।
4. Build → Build Bundle(s) / APK(s) → Build APK(s) चुनें।
5. Debug APK प्रायः `android/app/build/outputs/apk/debug/app-debug.apk` में मिलेगा।
6. स्थायी वितरण हेतु Build → Generate Signed App Bundle / APK करें।

**Android versionCode: 9, versionName: 1.8.0.**

Application ID: `in.jyotishacharyaganeshbahuguna.app`। यदि पुराने ऐप में कुंडली डेटा है तो उसी signing key से अपडेट बनाना जरूरी है। अलग key से हस्ताक्षर होने पर ऐप पुरानी इंस्टॉल पर अपडेट न हो सके; अपना डेटा बचाए बिना पुराने संस्करण को uninstall न करें।

स्रोत बदलकर पुनः बनाना हो तो प्रोजेक्ट के मुख्य फ़ोल्डर में Windows CMD से:

```cmd
npm ci
npm run lint
npm run build
npm run android:sync
npx cap open android
```

`npm run build` चरण 133 के 12 लग्नों के उदाहरण और 42,036 स्रोत-जाँच भी दोबारा बनाता है। नई हल्की ZIP में स्रोत और `android/app/src/main/assets/public` मौजूद हैं; `dist` आदेश चलाने पर फिर बनता है। **यह स्रोत ZIP है, Android APK नहीं।**
