# Phase 267 — प्रोजेक्ट चलाना एवं जांचना (Windows)

1. **Full Source ZIP** को नए फ़ोल्डर में निकालें। केवल Changes ZIP **उसी Phase266 v1.46.30 Full Source** पर लगाएँ। पुरानी customer backup फ़ाइलें सुरक्षित रखें।
2. इंटरनेट युक्त Windows कंप्यूटर पर Node.js **24.12.0+**, npm और Android Studio + SDK API36 स्थापित करें। `node -v`, `npm -v`, `java -version` और `ANDROID_HOME` की जाँच करें।
3. प्रोजेक्ट root में PowerShell या CMD खोलकर ये कमांड चलाएँ:

```powershell
npm ci
npm run verify:phase267
node --experimental-strip-types --test src/tests/*.test.mjs
npm run lint
npm run build
npm run android:sync
npm run android:apk:check
npm run android:apk:debug
```

4. टेस्ट पास होना APK बनने का प्रमाण नहीं। `npm run build` और `android:apk:debug` के वास्तविक सफल आउटपुट तथा APK path देखें।
5. Android मोबाइल पर लॉगिन → कुंडली बनाएँ → सूत्र फलादेश → **सम्पूर्ण सूत्र-जाँच शुरू करें**। सूत्र संख्या कुल 3,503 हो; 4 मसौदे और 75 लंबित स्रोत-समीक्षा अलग दिखें।
6. स्रोत integrity नकारात्मक जाँच: अस्थायी टेस्ट कॉपी में `SUTRA_PHASE259_79_COMPOUND_REVIEW.json` या अन्य दो JSON स्रोतों का एक अक्षर बदलें। रन असफल हो और फलादेश प्रकाशित न हो। फिर मूल फाइल वापस रखें।
7. D1 में जन्मग्रह के साथ उसी ग्रह की `isTransitOverlay:true` परत आने पर झूठा डुप्लिकेट न बने; दो वास्तविक जन्मग्रह होने पर परिणाम रुके। अधूरा D9/षड्बल/दशा DATA MISSING दिखाए।
8. केवल **कुंडली** और **कुंडली मिलान** के ऊपरी ⋮ मेनू में PDF डाउनलोड / AI Copy हों। 18/46 पृष्ठ की सही संख्या, बिना Print Dialog PDF सेव, हिंदी फॉन्ट और नाम की परीक्षा वास्तविक डिवाइस पर आवश्यक है।
9. ग्राहक डेटा की क्लाउड/बैकअप बहु-डिवाइस जाँच और Firebase नियमों का परीक्षण अलग करें।

### शास्त्रीय समीक्षा रजिस्टर

`validation/PHASE267_75_HUMAN_REVIEW_TEMPLATE.json` में 75 सूत्रों के लिए छह-छह प्रमाण स्लॉट हैं। विशेषज्ञ प्रत्येक स्लॉट में `state: SUBMITTED`, विस्तृत `evidenceNote`, `reviewer`, `date` भर सकता है। फाइल के `id`, `page`, `sourceHash` और बाकी शीर्षक नहीं बदलें। `SUBMITTED` का अर्थ **स्वीकृति नहीं** है। इस संस्करण में किसी जमा प्रमाण से स्वयं कोई निष्पादन योग्य सूत्र नहीं बनता।

**इस चैट के वातावरण में npm कैश अधूरा और Android SDK अनुपलब्ध है; वास्तविक APK/मोबाइल परीक्षण सत्यापित नहीं।**
