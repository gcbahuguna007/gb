# चरण 128 ZIP — Windows से Android APK (1.6.0)

1. नई ZIP को पुराने संस्करण से अलग किसी **नए फ़ोल्डर** में Extract All करें।
2. Android Studio खोलें → Open → उसी निकाले गए प्रोजेक्ट का **android** फ़ोल्डर चुनें।
3. Gradle Sync पूर्ण होने के बाद Build → Build Bundle(s) / APK(s) → Build APK(s) दबाएँ।
4. परीक्षण का APK सामान्यतः android/app/build/outputs/apk/debug/app-debug.apk में मिलता है।
5. वितरण हेतु Build → Generate Signed App Bundle / APK से रिलीज़ APK बनाएँ।

यदि आप आगे स्रोत कोड बदलेंगे, प्रोजेक्ट के मुख्य फ़ोल्डर में Windows CMD से क्रमशः चलाएँ:

    npm ci
    npm run lint
    npm run build
    npm run android:sync
    npx cap open android

Android versionCode **7**, versionName **1.6.0** और package id **in.jyotishacharyaganeshbahuguna.app** है। पुराने इंस्टॉल को सुरक्षित अपडेट करने के लिए **पहले वाली समान signing key** प्रयोग करें। अलग debug/release कुंजी पर इंस्टॉल अस्वीकार हो सकता है; कुंडली डेटा मिटाने के लिए पुराने ऐप को स्वयं अनइंस्टॉल न करें।

ZIP में React/TypeScript स्रोत, पहले से तैयार dist वेब-बिल्ड और android/app/src/main/assets/public ऑफलाइन सामग्री शामिल है। यह तैयार APK नहीं है।
