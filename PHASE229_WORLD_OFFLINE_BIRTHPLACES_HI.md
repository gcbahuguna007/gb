# Phase229 — विश्व के अन्य प्रमुख शहरों का ऑफलाइन जन्मस्थान पैक

## स्थिति
- पुराना भारत डेटाबेस: **558,033** रिकॉर्ड (बिना बदलाव)।
- पहले से मौजूद 8 विदेशी GeoNames देश: **395,551** रिकॉर्ड (बिना बदलाव)।
- नया सीमित curated offline पैक: **85 नए देश/क्षेत्र, 186 शहर-केंद्र रिकॉर्ड**। इनमें **115 प्रविष्टियाँ ऐप के मौजूदा curated world list से देशवार पैक में लाई गईं**, और **71 नए पूरक शहर-केंद्र रिकॉर्ड** हैं।
- कुल पैक रिकॉर्ड (पुराने + नया): **953,770**। यह अलग-अलग नामों की संख्या नहीं है; पहले मौजूद 115 curated स्थल इस गणना के बाहर भी सामान्य खोज में दिखाई दे सकते थे।
- ऑफलाइन देश/क्षेत्र फ़िल्टर: **93 अंतर्राष्ट्रीय कोड + भारत = 94**। यह पूरे विश्व का पूर्ण नगर डेटाबेस नहीं है।

## डेटा के साथ सावधानी
नए देशवार curated पैक के शहरों के निर्देशांक शहर-केंद्र के **अनुमानित संदर्भ-बिंदु** हैं। सटीक जन्मस्थान का पता नहीं। जियोनेम्स का आधिकारिक स्थान-डेटाबेस यह नया curated पैक नहीं है; पुराने आठ देश और भारत के GeoNames एसेट पहले जैसे हैं। टाइमज़ोन IANA नाम रूप में हैं, किंतु जन्मकाल के नियम और वास्तविक जन्म-पता जाँचना जरूरी है। नये records में काल्पनिक GeoNames ID नहीं बनाए गए।

## कोड परिवर्तन
- `src/engine/internationalBundledBirthplaces.ts`: एक वैश्विक अक्षर-आधारित gzip shard से तेज offline search, पुराने 8 देश/डेटा बरकरार।
- `src/engine/worldMajorCountryLabels.ts`: 85 देश/क्षेत्रों के हिंदी-अंग्रेज़ी नाम।
- `src/engine/birthplaceHierarchyEngine.ts`: नए देश/प्रान्त फिल्टर, curated ID और पुरानी GeoNames ID अलग।
- `src/components/SmartBirthplaceSearch.tsx` और `LocationSelectorModal.tsx`: नया देश चयन/गणना, स्रोत सूचना एवं पुष्टि।
- `public/world-major-places/`: 27 gzip शार्ड, मैनिफेस्ट और स्रोत-सूचना।
- `scripts/build-birthplace-hierarchy.mjs`: नया देशवार hierarchy बनाना।
- `scripts/import-world-geonames-major.mjs` और `IMPORT_OFFICIAL_WORLD_CITIES_WINDOWS.cmd`: आगे **GeoNames के cities15000.txt** से आधिकारिक बड़े पैक को जोड़ने का वैकल्पिक तरीका। इस सत्र में आधिकारिक डाउनलोड उपलब्ध नहीं था, इसलिए उसे अभी चलाकर आयात नहीं किया गया।

## परीक्षण
- इस पैक के 4 लक्षित Node.js टेस्ट सफल।
- हिंदी, अंग्रेज़ी, IANA टाइमज़ोन, पुराने देशों का संरक्षण, 85 नई देश-चयन सूची, और देश/प्रान्त फेल्टर जाँचे गए।
- TypeScript/TSX सिंटैक्स जाँच सफल।
- पूर्ण npm बिल्ड, पूरे Regression Test Suite, Android APK और वास्तविक Android खोज अभी शेष हैं (इस सत्र में node_modules अनुपलब्ध)।

## Windows पर Android APK बनाना
`npm ci` → `npm run build` → `npm run android:sync` → Android Studio में Build। ZIP स्रोत-पैकेज है, तैयार APK नहीं।

## आधिकारिक GeoNames से बहुत अधिक शहरों के लिए
GeoNames `cities15000.zip` https://download.geonames.org/export/dump/cities15000.zip को डाउनलोड करके प्रोजेक्ट के पास रखकर `IMPORT_OFFICIAL_WORLD_CITIES_WINDOWS.cmd` चलाएँ। यह भारत और पुराने 8 देशों के बड़े बंडल हटाए बिना अन्य देशों की राजधानियों/बड़े शहरों की सूची विस्तृत करेगा। स्रोत: GeoNames CC BY 4.0 https://www.geonames.org/ । आयात के बाद ऐप का नया बिल्ड और वास्तविक ऑफलाइन खोज टेस्ट जरूरी है।
