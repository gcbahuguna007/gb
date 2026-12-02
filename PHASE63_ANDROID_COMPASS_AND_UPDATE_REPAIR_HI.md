# चरण 63 — Android दिशा-यंत्र और अपडेट व्यवहार सुधार

**ऐप:** ज्योतिषाचार्य गणेश बहुगुणा  
**तारीख:** 8 नवम्बर 2026

## जाँच का परिणाम

- वर्तमान ZIP एक वास्तविक React/TypeScript + Capacitor Android स्रोत-प्रोजेक्ट है; APK नहीं।
- पहले से चरण 56 में APK के अंदर वेबसाइट वाला “अपडेट करें” बैनर बंद किया जा चुका था।
- चरण 62 में फ़ॉन्ट, हेडर, लोगो, नीचे की नेविगेशन पट्टी और गुण-मिलान तालिका सुधारी गई थी।
- वर्तमान संपूर्ण TypeScript बिल्ड तथा पुरानी 840 जाँचें प्रारंभिक स्थिति में सफल मिलीं।
- नया दोष मिला: JavaScript में `VastuCompassSensor` का उपयोग था, लेकिन Android प्रोजेक्ट में संबंधित मूल Java प्लगइन नहीं था; इसलिए नेटिव कंपास सेंसर नहीं मिल सकता था और वेब सेंसर पर निर्भरता रहती थी।
- दूसरा जोखिम: वेबसाइट के अपडेट के दौरान service worker की सक्रियता अटकने पर बटन की प्रतीक्षा अनिश्चित थी।

## इस चरण में लागू सुधार

1. `VastuCompassSensorPlugin.java` नया Android प्लगइन:
   - Android **rotation vector** से चुंबकीय उत्तर का heading; नहीं मिलने पर **accelerometer + magnetometer** से वैकल्पिक गणना।
   - प्रति सेकंड लगभग 12 सैंपल की सीमा, चुंबकीय क्षेत्र की जाँच, बैकग्राउंड में सेंसर बंद और वापसी पर पुनः सक्रिय।
   - नामित Capacitor प्लगइन को `MainActivity` में रजिस्टर किया।
   - सेंसर Android फ़ोन में वास्तव में होना चाहिए; बिना सेंसर/अनुमति-सहयोग वाले वातावरण में पुराने वेब/मैनुअल विकल्प बने रहते हैं।
2. दिक्पात (magnetic declination): Android पर उपलब्ध होने पर सिस्टम का ऑफ़लाइन geomagnetic model लिया जाता है। बाकी उपकरणों पर मौजूदा अनुमान चलता है लेकिन अब **“अनुमानित”** लिखा जाता है। स्थान के निर्देशांक न हों तो “दिक्पात नगण्य” का गलत दावा हटाया गया।
3. वेबसाइट अपडेट: बिना APK के सेवा-कर्मी (PWA) अपडेट की स्थिति में 12 सेकंड की सीमा, विफलता सूचना और “बाद में” विकल्प। सक्रिय worker का नियंत्रण बदले बिना स्वतः reload नहीं होता। बार-बार ऑनलाइन होने पर अनावश्यक डुप्लिकेट listeners से बचाव।
4. अगली Android रिलीज़ के लिए `versionCode 2`, `versionName 1.1.0`। **वही signing key** न होने पर पुरानी APK पर नया APK स्थापित नहीं होगा; अनइंस्टॉल से पहले जन्मकुंडली/डाटा का एन्क्रिप्टेड बैकअप बनाएँ।

## सत्यापन सीमा

- **सफल:** TypeScript (`npm run lint`), Vite उत्पादन बिल्ड (`npm run build`), **845/845 स्वचालित परीक्षण (0 विफल)**, और Android web assets सिंक (`npx cap copy android`)।
- Vite ने लगभग 997 kB मुख्य JavaScript chunk और अन्य बड़े chunks की performance warning दी है। लोड-समय व code-splitting की अगली जाँच आवश्यक है; यह बिल्ड असफलता नहीं है।
- Android SDK/Java compiler इस कार्यस्थल में उपलब्ध नहीं है। इसलिए **वास्तविक Android APK निर्माण, Java प्लगइन का डिवाइस परीक्षण, सेंसर की शुद्धता और स्क्रीनशॉट/लेआउट का फ़ोन पर सत्यापन अभी बाकी है।** केवल स्रोत-जाँच को डिवाइस सफलता न समझें।
- खगोलीय गणनाओं में बदलाव नहीं किया गया; अलग शास्त्रीय व स्वतंत्र ग्रह-गणना प्रमाणन की सीमाएँ चरण 55 की रिपोर्ट में दर्ज हैं।

## Windows पर अगला चरण

1. नई ZIP को अलग फ़ोल्डर में Extract करें।
2. Node.js और Android Studio वाले Windows कंप्यूटर पर प्रोजेक्ट फ़ोल्डर में `npm ci`, `npm run build`, `npx cap sync android` चलाएँ।
3. Android Studio में इसी फ़ोल्डर का `android` प्रोजेक्ट खोलकर Gradle Sync करें; फिर फोन/एमुलेटर पर दिशा-यंत्र की जाँच करें।
4. पुरानी इंस्टॉलेशन अपडेट करने के लिए **उसी signing identity** से नया APK बनाएँ। केवल ZIP बदलने या ऐप के भीतर वेबसाइट वाला अपडेट दबाने से APK नहीं बदलती।
5. अनइंस्टॉल या “Clear Data” से पहले बैकअप ज़रूर लें।

## प्रमुख बदली गई फ़ाइलें

- `android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/MainActivity.java`
- `android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/VastuCompassSensorPlugin.java`
- `android/app/build.gradle`
- `src/engine/capacitorBridge.ts`
- `src/components/DishaYantraView.tsx`
- `src/components/OfflineUpdateNotice.tsx`
- `src/tests/phase63NativeCompassAndUpdateResilience.test.ts`
