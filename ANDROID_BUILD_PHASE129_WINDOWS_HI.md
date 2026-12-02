# चरण 129 ZIP से Windows पर Android APK बनाना (1.7.0)

1. नई ZIP को पुराने संस्करण से अलग किसी नए फ़ोल्डर में **Extract All** करें।
2. Android Studio → **Open** → निकाले हुए प्रोजेक्ट का **android** फ़ोल्डर चुनें।
3. Android Studio में Gradle Sync पूरा होने दें।
4. **Build → Build Bundle(s) / APK(s) → Build APK(s)** चुनें।
5. Debug APK सामान्यतः `android/app/build/outputs/apk/debug/app-debug.apk` में मिलेगा।
6. लोगों को देने हेतु **Build → Generate Signed App Bundle / APK** से अपने पुराने हस्ताक्षर वाली कुंजी से Release APK बनाएं।

Android **versionCode 8**, **versionName 1.7.0** और applicationId `in.jyotishacharyaganeshbahuguna.app` है। पुराने ऐप का डेटा बचाकर अपडेट करने के लिए वही signing key और वही package ID रखना आवश्यक है। हस्ताक्षर अलग हों तो डेटा मिटाने के लिए पुराना ऐप अपने-आप अनइंस्टॉल न करें।

मुख्य सोर्स कोड बदलने पर प्रोजेक्ट के मूल फ़ोल्डर में CMD से:

```cmd
npm ci
npm run lint
npm run build
npm run android:sync
npx cap open android
```

ZIP में स्रोत, `dist/` का तैयार वेब-बिल्ड तथा `android/app/src/main/assets/public/` के ऑफलाइन संसाधन हैं। **ZIP स्वयं इंस्टॉल होने वाली APK नहीं है।**
