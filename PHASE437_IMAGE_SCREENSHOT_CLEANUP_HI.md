# Phase 437 — सिर्फ आधिकारिक लोगो और प्रथम पृष्ठ के गणेश जी की तस्वीर

आधार: Phase 436 | ऐप संस्करण `1.46.94` | Android versionCode `141`

## सुरक्षित रखी गई तस्वीरें
- ऐप का आधिकारिक लोगो: `public/assets/official_logo.png`, `.svg`, `official_logo_header.svg`, `public/assets/aistudio/IMG_20261019_200609_b2560f1b.png`, `resources/logo.png`। ये सभी एक ही अधिकृत लोगो की अलग प्रतियाँ/प्रदर्शन प्रारूप हैं।
- Android launcher icon और splash screen की अनेक density/orientation प्रतियाँ भी **उसी लोगो** की तकनीकी प्रतियाँ हैं। ऐप खोलने और इंस्टॉल करते समय जरूरी होने के कारण रखी गई हैं।
- कुंडली PDF के प्रथम पृष्ठ के गणेश जी: `public/assets/pdf/ganesh-kundali-cover.png`। उनकी तस्वीर और PDF cover usage नहीं बदली है।

## हटाया गया
- `public/sources/bhakoot-other/` से शास्त्र की चार स्कैन की हुई JPG फ़ोटो। उनका इमेज-गैलरी UI हटाया, लेकिन भकूट की गणना, नियम, पाठ्य-स्रोत और परिहार नहीं हटाए।
- `output/pdf/` से तीन PNG नमूना स्क्रीनशॉट और एक जनरेटेड PDF नमूना। उनके JSON गणना डेटा सुरक्षित रखे।
- `qa_previews/` से दो पुराने preview PDF (सिर्फ विज़ुअल QA नमूने)।
- टेस्ट में इस्तेमाल छोटा JPG अलग फ़ाइल के रूप में हटाया, वही 1x1 synthetic fixture टेस्ट-स्क्रिप्ट में inline डेटा के रूप में रखा।
- दैनिक पंचांग के त्योहार-बैनर में पहले से अनुपस्थित JPG screenshot का टूटा लिंक तथा उसकी खाली artwork जगह हटाई; तीनों टेक्स्ट बैंड और क्लिक कार्य सुरक्षित हैं।
- हटा दी गई JPG फ़ाइलों की SHA256 manifest entries भी हटा दीं।

## क्या नहीं हटाया
- एप्लीकेशन का लोगो, splash/launcher लोगो, गणेश PDF cover फोटो।
- गणना इंजन, ज्योतिष के डेटा, कुंडली चार्ट, फ़ॉन्ट, APK निर्माण फाइलें और अष्टकूट गुण।
- ऐप में उपयोगकर्ता भविष्य में अपनी फोटो या लोगो अपलोड कर सकता है; यह अपडेट केवल ZIP में **पहले से बंडल किए गए** फोटो/स्क्रीनशॉट हटाता है।

## जाँच और Android बिल्ड
- `node --experimental-strip-types --test src/tests/phase437OnlyLogoGaneshImages.test.mjs` से सभी बंडल static images की जाँच करें।
- Windows पर `BUILD_PHASE437_ANDROID_DEBUG_WINDOWS.cmd` चलाएँ; सफल होने पर `APK_READY/JGB_Phase437_Debug.apk` बनेगी।
- यहाँ Android SDK और npm निर्भरताएँ न होने पर वास्तविक APK बिल्ड और device UI परीक्षण अलग से करना होगा।
