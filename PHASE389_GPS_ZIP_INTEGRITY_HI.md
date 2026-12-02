# Phase389 — वास्तविक GPS निर्देशांक एवं ZIP अखंडता सुरक्षा

**स्रोत आधार:** Phase388 (1.46.68) → Phase389 (1.46.69)  
**दिनांक:** 17 नवंबर 2026

## 1. GPS वास्तविक निर्देशांक
- पहले `getCurrentDeviceLocation()` GPS से मिले बिंदु से 35 किमी के भीतर ऑफलाइन सूची का निकटतम नगर लौटा देता था; इससे गणना का स्थान बदल सकता था।
- अब यह वास्तविक `GeolocationCoordinates.latitude/longitude` उपयोग करता है। कोई `toFixed(4)` या nearest-city substitution नहीं होता।
- `locationId`/नाम में वास्तविक निर्देशांक रहते हैं; देश/नगर का अनुमान नहीं लगाया जाता।
- GPS के लिए IANA टाइमज़ोन **डिवाइस सेटिंग** से आता है, GPS से नहीं। ऐतिहासिक जन्म-समय की सटीक गणना हेतु टाइमज़ोन की स्वतंत्र पुष्टि आवश्यक है। अनुपलब्ध/अवैध टाइमज़ोन पर अनुरोध अस्वीकार होता है।
- दोनों GPS चयन UI में टाइमज़ोन जाँचने का संकेत जोड़ा गया।

## 2. अधूरे/खराब ZIP आयात रोकना
- EOCD और पूरी Central Directory आवश्यक; Local File Header fallback पर अधूरा ZIP स्वीकार करना हटाया।
- घोषित फ़ाइल संख्या, central/local header मिलान, offset/size boundaries, overlap, फ़ाइल पथ duplication/traversal, और unsupported encryption/compression जाँचे जाते हैं।
- ZIP को स्वस्थ घोषित करने से **पहले हर फ़ाइल** का पूरा DEFLATE/STORE डेटा खोलकर CRC-32 तथा original size की पुष्टि होती है।
- ZIP-bomb रोकने के लिए प्रति एंट्री 256 MB, कुल 512 MB और 20,000 एंट्री की ऊपरी सीमा जोड़ी गई। इससे बहुत बड़े वैध ZIP को भी स्पष्ट त्रुटि मिलेगी।
- एप्लिकेशन द्वारा बनाए गए `jyotish-portable-zip-v1` बैकअप की manifest सूची/आवश्यक फ़ाइलें, encrypted/plain mode जाँचे जाते हैं।
- Full_Source नाम वाले ऐप स्रोत में `package.json`, `tsconfig.json`, `src/App.tsx` अपेक्षित हैं।
- ZIP से CSV/TXT आयात के समय README या असंबद्ध टेक्स्ट को डेटासेट मानने वाला fallback हटाया।
- बैकअप की आवश्यक JSON फ़ाइल खराब होने पर चुपचाप छोड़कर आंशिक restore नहीं होगा।

## 3. परीक्षण
- नवीन GPS/ZIP परीक्षण: **12/12 पास** (`phase389GpsZipIntegrity.test.mjs`).
- पूर्ववर्ती backup/account separation/portable Vastu survey के **39/39 पास**.
- कुल संबंधित पुनः परीक्षण: **51/51 पास**.
- Phase388 का वास्तविक 52.9MB Full Source ZIP नए इंजन से पढ़ा और उसकी **2,555** फ़ाइलों का पूर्ण CRC/size सत्यापन **पास**।
- संशोधित 4 TypeScript/TSX फ़ाइलों की syntax parse diagnostics: **0**.
- Phase78 सुरक्षा suite निर्भरता `@capacitor/core` उपलब्ध न होने से शुरू नहीं हो सका; इसे पास नहीं माना गया।

## 4. सीमाएँ/शेष कार्य
- पूरे एप्लिकेशन का TypeScript type-check, Web build, Android APK और मोबाइल UI परीक्षण यहाँ नहीं किए गए: प्रोजेक्ट Node.js 24 और आवश्यक `node_modules` निर्भरताएँ अनुपलब्ध हैं।
- किसी अज्ञात/legacy ZIP में manifest ही नहीं है तो CRC और संरचना उसकी आंतरिक अखंडता सिद्ध करते हैं, **मूल निर्माणकर्ता द्वारा अपेक्षित सभी फ़ाइलों की पूर्णता नहीं**।
- ZIP64, multi-disk और एन्क्रिप्टेड ZIP-entry समर्थित नहीं हैं; एप्लिकेशन बैकअप के लिए AES-GCM वाला समर्थित विकल्प उपयोग करें।
- डिवाइस का टाइमज़ोन GPS लोकेशन के देश के अनुसार स्वचालित प्रमाणित नहीं होता; दूसरे टाइमज़ोन में यात्रा या गलत डिवाइस सेटिंग पर उपयोगकर्ता को सही IANA टाइमज़ोन तय करना होगा।

## 5. बदली फ़ाइलें
- `src/engine/timezoneEngine.ts`
- `src/engine/zipArchiveEngine.ts`
- `src/components/LocationSelectorModal.tsx`
- `src/components/SmartBirthplaceSearch.tsx`
- `src/tests/phase389GpsZipIntegrity.test.mjs`
- `package.json`
