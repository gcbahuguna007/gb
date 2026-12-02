# v1.46.33 — वास्तविक बिल्ड और 18-मद अंतिम स्वीकृति निर्देश

**अभी ZIP केवल Source है।** परीक्षण के लिए Windows/Linux में Node.js >=24.12, npm की नेटवर्क निर्भरताएँ, Android Studio, संगत JDK और Android SDK API36 चाहिए।

```powershell
npm ci
npm run verify:stage2-final
npm run lint
npm run build
npm run android:sync
npm run android:apk:check
npm run android:apk:debug
```

वैकल्पिक स्वतंत्र संदर्भ (अलग लाइसेंस/इंस्टॉलेशन): `python validation/verifyStage2SwissIndependent.py --verify`। इसका पास होना केवल संग्रहीत Swiss numerical reference की पुष्टि है; ऐप के परिणामों की तुलना अलग करनी होगी।

## फ़ोन पर जाँच
1. Delhi/London/New York/Sydney सहित अलग जन्म-UTC तथा IANA स्थान परीक्षण-कुंडलियाँ।
2. DST की gap/fold जन्म-घड़ी चुनने पर त्रुटि/स्पष्ट चयन; अज्ञात timezone, ±91 अक्षांश/±181 देशांतर BLOCKED।
3. Mean/True node तथा house-system बदलें: पुराना chart/फलित पुनः उपयोग न हो।
4. ग्रहवेग वक्री संकेत और अस्त-दूरी में विरोध injection से फलित BLOCKED।
5. 12 भाव, D1, D9, D10, 16 वर्ग, षड्बल, अष्टकवर्ग, दशा-अन्तर्दशा सत्यापित गणना के साथ स्थिति बदलें।
6. महादशा के भविष्य के overlapping periods, अनुपयुक्त उपदशा और चुनी तारीख से बाहर periods में अनुमानित फलादेश न दिखे।
7. हर एक-क्लिक पर 3,503 मूल अंशों की स्थिति-दृष्टि, न कि 3,503 fabricated predictions।
8. PDF/AI Copy केवल Kundli और Milan के ऊपरी ⋮ menu में; फलित टैब में कोई export button न जोड़ा जाए।
9. क्लाउड/ग्राहक/मिलान regression और एक ही जन्म विवरण पर पुनः चलाने पर deterministic outputs।

**Release रोक:** ऊपर के वास्तविक एप्लिकेशन परीक्षण, खगोलीय स्वतंत्र मिलान तथा विशेषज्ञ प्रमाण अनुपलब्ध हैं, इसलिए 18/18 मुद्दे अभी प्रगति में हैं, पूर्ण-सत्यापित 0 हैं।
