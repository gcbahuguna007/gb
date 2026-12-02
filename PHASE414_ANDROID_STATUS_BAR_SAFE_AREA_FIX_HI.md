# Phase 414 — Android Status Bar Safe Area सुधार

## समस्या और कारण

Android 15/16 में edge-to-edge व्यवहार लागू होता है। एप्लीकेशन का `targetSdkVersion=36` है। पुराने `StatusBar.overlaysWebView=false` और Android status-bar background रंग के भरोसे कंटेंट को समय, बैटरी और नेटवर्क आइकन से अलग नहीं रखा जा सकता। समस्या विशेषकर स्क्रॉल करते समय sticky header और कुंडली पाठ के साथ दिखाई देती थी।

## बदलाव

- `capacitor.config.ts`: Capacitor 8 के `SystemBars.insetsHandling='native'` और `initialViewportFitValueHint='contain'` स्पष्ट रूप से सेट।
- `index.html`: `viewport-fit=contain` ताकि WebView वास्तविक सिस्टम सुरक्षित क्षेत्र के अंदर रहे और स्क्रॉल करता कंटेंट सिस्टम स्टेटस बार के नीचे रहे।
- `MainActivity.java`: `EdgeToEdge.enable(this)` जोड़कर आधुनिक Android इनसेट व्यवहार सक्रिय किया।
- `index.css`: पहले से सुरक्षित WebView में sticky header के ऊपर दोहरा safe area margin हटाया।
- Android status bar का बैकग्राउंड हल्का (#F6FBF9), आइकन गहरे; नाइट मोड में गहरा बैकग्राउंड और हल्के आइकन।
- Android app versionCode `119` / versionName `1.46.72` ताकि अगला APK पुराने संस्करण पर अपडेट हो सके।

इस फिक्स से मुख्य कुंडली गणना, ग्रह, राशि, PDF और Phase 410–413 के बदलाव प्रभावित नहीं होने चाहिए। `DishaYantraView` की विशेष फुल-स्क्रीन स्क्रीन अब भी अपने Safe Area नियम इस्तेमाल करती है।

## जाँच

`node --test src/tests/phase414AndroidSafeAreaStatusBar.test.mjs ...` और JavaScript/TypeScript सिंटैक्स जाँच।

**नोट:** यह Android Source ZIP है, इंस्टॉल होने वाला APK नहीं। वास्तविक Android 15/16 डिवाइस पर स्थिति और स्क्रॉल-जाँच आवश्यक है; स्थानीय वातावरण में Gradle/APK बिल्ड नहीं किया गया।
