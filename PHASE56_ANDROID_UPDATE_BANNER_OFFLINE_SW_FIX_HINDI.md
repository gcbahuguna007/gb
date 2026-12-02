# चरण 56 — Android अपडेट बैनर और पुराने Service Worker की सुरक्षित सफाई

**एप्लीकेशन:** ज्योतिषाचार्य गणेश बहुगुणा (React, TypeScript, Capacitor Android)  
**तारीख:** 8 नवम्बर 2026

## वास्तविक समस्या

`OfflineUpdateNotice.tsx` पहले सभी production environments में `/sw.js` पंजीकृत करता था।
Capacitor Android का पैक किया गया ऐप भी इसे वेबसाइट का PWA update समझकर
“अपडेट करें” संदेश दिखा सकता था। Android APK का नया संस्करण PWA Service Worker
के `skipWaiting()` से स्थापित नहीं होता; इसलिए इस बटन से ऐप APK अपडेट नहीं होता।

## लागू किए गए सुधार

1. **Android में अपडेट बैनर बंद:** Capacitor की native-platform पहचान के बाद
   PWA Service Worker रजिस्ट्रेशन तथा update notice दोनों निष्क्रिय। iOS जैसे
   दूसरे native Capacitor containers पर भी यही अनावश्यक वेब-अपडेट संदेश रुकेगा।
2. **सिर्फ ऐप-विशेष पुराना SW हटेगा:** native runtime पुराने root-scope `/sw.js`
   पंजीकरण को पहचानकर `unregister()` करता है। दूसरे path, script या origin के
   Service Worker को नहीं हटाता।
3. **सीमित कैश सफाई:** केवल `jyotish-offline-` से शुरू होने वाले CacheStorage
   नाम हटाए जाते हैं। जन्मकुंडली, IndexedDB, localStorage, Preferences,
   उपयोगकर्ता दस्तावेज़ तथा अन्य साइटों का कैश नहीं हटाया जाता।
4. **वेबसाइट के PWA अपडेट और ऑफलाइन क्षमता सुरक्षित:** production वेबसाइट
   `/sw.js` पहले की तरह register करती है; `ACTIVATE_UPDATE`, precache,
   cached navigation shell और version-cleanup सुरक्षित हैं।
5. **Safe Area और उपयोगिता:** वेबसाइट update banner का `top`, `left`, `right`
   क्रमशः `env(safe-area-inset-*, 0px)` के अनुसार; न्यूनतम बटन-ऊँचाई 44px,
   और accessible `aria-live`।
6. **प्रारंभिक वेबसाइट install पर गलत update संदेश नहीं:** नया waiting worker
   मिलने पर भी पहले से existing SW controller हो तभी update prompt दिखेगा।

## परीक्षण और निर्माण

- 4 नए परीक्षण: native वेबसाइट-भेद, selective unregistration/cache deletion,
  त्रुटि के बाद सुरक्षित partial cleanup, web PWA/सुरक्षित banner की स्थिरता।
- पहले के 4 Service Worker offline-stability परीक्षण भी सफल।
- **कुल 803 स्वचालित परीक्षण सफल, 0 विफल** (इस वास्तविक वर्तमान संस्करण में;
  पिछली चरण-संख्या 571 नहीं है)।
- TypeScript type-check, `npm run build`, `npx cap copy android` सफल।

## इंस्टॉलेशन संबंधी आवश्यक सूचना

यह ZIP **Android प्रोजेक्ट/स्रोत** है; Android APK नहीं। नया व्यवहार देखने के लिए
इस अपडेट किए गए प्रोजेक्ट से **नई APK बनाकर इंस्टॉल** करनी होगी।
`unregister()` पहले से खुले पृष्ठ पर Service Worker का नियंत्रण तत्काल समाप्त
करना आवश्यक नहीं है; नई APK चलने के बाद ऐप पूरी तरह बंद करके दोबारा खोलना
उपयोगी हो सकता है। यदि पुरानी cached HTML/JS नई कोड तक पहुँचने से पहले
चल रही है, तो पहले उसका नियंत्रण समाप्त होना आवश्यक है।

**सावधानी:** केवल अपडेट-बैनर हटाने के लिए Android settings से **Clear Storage/
Clear Data** न करें—इससे स्थानीय जन्मकुंडली/अन्य डेटा मिट सकता है। अलग signing
key होने पर सीधे APK update भी विफल हो सकता है; पुराने ऐप के डेटा का बैकअप
रखे बिना uninstall न करें।

## बदली गई फाइलें

- `src/components/OfflineUpdateNotice.tsx`
- `src/engine/nativeOfflineCleanup.ts` (नया)
- `src/tests/phase56AndroidUpdateNotice.test.ts` (नया)

`public/sw.js` की वेबसाइट-आधारित ऑफलाइन कार्यक्षमता में परिवर्तन नहीं किया गया।
