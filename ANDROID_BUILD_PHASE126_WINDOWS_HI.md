# चरण 126 ZIP से Android APK — Windows (अपडेट संस्करण 1.4.0)

1. नई ZIP किसी **नए फ़ोल्डर** में निकालें। पहले की 124/125 फ़ाइलों के ऊपर फ़ाइलें न मिलाएँ।
2. Android Studio खोलें → **Open** → निकाले गए फ़ोल्डर के भीतर **android** फ़ोल्डर चुनें।
3. **Gradle Sync** पूरा होने पर **Build → Build Bundle(s) / APK(s) → Build APK(s)** चुनें।
4. Debug परीक्षण के लिए आउटपुट android/app/build/outputs/apk/debug/app-debug.apk में मिलेगा।
5. व्यक्तिगत/व्यावसायिक उपयोग के रिलीज़ संस्करण के लिए **Build → Generate Signed App Bundle / APK** खोलें।

यदि ZIP में किसी React/TypeScript फ़ाइल को बाद में बदलें, प्रोजेक्ट के मुख्य फ़ोल्डर में Windows CMD से क्रमशः चलाएँ:

    npm ci
    npm run lint
    npm run build
    npm run android:sync
    npx cap open android

**महत्त्वपूर्ण:** नई Android versionCode **5** है। पुराने ऐप को उसी पैकेज in.jyotishacharyaganeshbahuguna.app पर अपडेट करने के लिए पिछले इंस्टॉल वाली **सही signing key** ही उपयोग करें; Debug APK से अलग Release हस्ताक्षर के ऊपर अपडेट नहीं होता। पुराने ऐप को अनइंस्टॉल या उसका डेटा डिलीट करने की आवश्यकता अपने-आप न मानें।

नए उन्नयन का विवरण: docs/PHASE126_SOURCE_LOCKED_DECISION_ENGINE_HI.md। इस ZIP में तैयार APK शामिल नहीं है; इसे अपने Windows कंप्यूटर पर Android Studio से बनाना होगा।
