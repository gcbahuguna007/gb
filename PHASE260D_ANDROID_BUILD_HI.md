# Phase260-D — Windows में चलाएँ

1. Phase260-D Full Source ZIP किसी नई directory में निकालें; पहले की v1.46.23 directory में बदलाव-मात्र ZIP तभी लगाएँ जब वही मूल फाइलें मौजूद हों।
2. परियोजना के root में `npm ci` चलाएँ; इसके लिए सभी npm dependencies और संगत Node/npm की आवश्यकता है।
3. `npm run lint` और `node --experimental-strip-types --test src/tests/phase260DExportPolicy.test.mjs` चलाकर पहले जाँचें।
4. `npm run build` तथा `npm run android:sync` के बाद Android Studio में `android` प्रोजेक्ट खोलकर build करें।
5. Android 10+ डिवाइस पर कुंडली के ⋮ मेनू से 18 और 46 पृष्ठ अलग-अलग सेव करें। Downloads/Jyotishacharya_Ganesh_Bahuguna में फाइल खोलकर वास्तविक page count/फॉन्ट/क्रम जाँचें। 46 पृष्ठों का दशा-परिशिष्ट उपलब्ध होना आवश्यक है।
6. मिलान परिणाम खोलें, ⋮ मेनू से PDF डाउनलोड करें; Download location, opening और content जाँचें। फिर AI Copy को paste करके दोनों वास्तविक व्यक्तियों और 36 गुणों का योग जाँचें।
7. पंचांग, अंक ज्योतिष, अन्य टूल्स, होम/Settings और पुराने `#pdf` hash पर जाँचें कि PDF Download/AI Copy के स्वतंत्र विकल्प दिखाई नहीं देते।

**ध्यान दें:** यहाँ पैकेज Source ZIP है, सत्यापित या हस्ताक्षरित APK नहीं। Android 9 या पुराने पर सार्वजनिक Downloads स्वचालित सेव का दावा नहीं किया गया है। Web में बिना print-dialog समान-पृष्ठ PDF संभव होने का दावा नहीं किया गया है।
