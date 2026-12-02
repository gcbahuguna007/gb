# Stage2 v1.46.32 — Windows/Android चलाने और सत्यापित करने का निर्देश

**यह स्रोत ZIP है, APK नहीं।** Node.js >=24.12, npm, JDK और Android SDK API36 वाला Windows/Linux कंप्यूटर चाहिए।

```powershell
npm ci
npm run verify:stage2
node --experimental-strip-types --test src/tests/*.test.mjs
npm run lint
npm run build
npm run android:sync
npm run android:apk:check
npm run android:apk:debug
```

वास्तविक Android फोन पर जन्म-कुंडली के सात ग्रह, राहु/केतु, D9/D10, 16 वर्ग, षड्बल/भावबल, अष्टकवर्ग और जन्म समय/DST की जाँच करें। कुंडली > सूत्र फलादेश > `सम्पूर्ण सूत्र-जाँच शुरू करें` दबाने पर Master की स्थिति दिखाई देनी चाहिए।

1. सही जन्मकुंडली: Master में सही गणना परिवार; 3,503 मूल सूत्र-स्थिति; प्रकाशित होने पर केवल स्रोत-स्वीकृत नियम।
2. जन्मग्रह की डुप्लिकेट प्रविष्टि, राशिचक्र के विरुद्ध ग्रह-राशि, गलत लग्न/भाव: Master BLOCKED, नया फलादेश नहीं।
3. गलत D9/D10: INVALID family तथा संबंधित नियमों के लिए UNKNOWN; गलत वर्ग को चुपचाप दोबारा गणित करके ऊपर न लिखें।
4. बिना जन्म UTC/स्थान के missing strength: MISSING; मनगढ़ंत बल न दिखाएँ।
5. दशा समय-सीमा से बाहर: UNKNOWN / MISSING; कोई पहली दशा fallback नहीं।
6. जन्म विवरण, अयनांश, house system, node model, asOf बदलने पर पुरानी रिपोर्ट अदृश्य, दोबारा क्लिक आवश्यक।
7. PDF/AI Copy सिर्फ कुंडली व कुंडली मिलान ऊपरी ⋮ मेनू में हों; इस फलित पैनल में नहीं।

इस वातावरण में npm निर्भरताएँ व Android SDK न मिलने से पूर्ण `tsc`, React production build, APK और वास्तविक फोन का सत्यापन **लंबित** है।
