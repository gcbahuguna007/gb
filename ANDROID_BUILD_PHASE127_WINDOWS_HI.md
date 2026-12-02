# चरण 127 — Windows में Android APK बनाएँ (v1.5.0)

1. पूरी ZIP को पुराने संस्करण से अलग **नए फ़ोल्डर** में Extract All करें।
2. Android Studio → Open → निकाले गए प्रोजेक्ट के भीतर **android** फ़ोल्डर चुनें।
3. Gradle Sync पूरा होने पर Build → Build Bundle(s) / APK(s) → Build APK(s) दबाएँ।
4. जाँच के लिए Debug APK का सामान्य स्थान: android/app/build/outputs/apk/debug/app-debug.apk।
5. रिलीज़ के लिए Build → Generate Signed App Bundle / APK चुनें।

यदि ऐप के React/TypeScript कोड में बदलाव करें, प्रोजेक्ट की मूल डायरेक्टरी में Windows CMD पर क्रम से चलाएँ:

    npm ci
    npm run lint
    npm run build
    npm run android:sync
    npx cap open android

Android versionCode **6**, versionName **1.5.0**; package id **in.jyotishacharyaganeshbahuguna.app** पहले जैसा है। पुराने इंस्टॉल के ऊपर सुरक्षित अपडेट में पुरानी **समान signing key** अनिवार्य है। Debug व Release हस्ताक्षर आपस में अलग हों तो इंस्टॉल अस्वीकार हो सकता है; पुराने ऐप को अनइंस्टॉल करके उसका डेटा मिटाना स्वतः न चुनें।

पुराने स्रोत-पाठ, सूत्र, कुंडली और ऑफलाइन एसेट ZIP में सुरक्षित हैं। इस ZIP में तैयार Android APK शामिल नहीं है।
