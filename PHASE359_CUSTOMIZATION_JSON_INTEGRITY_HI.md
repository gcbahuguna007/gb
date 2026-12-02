# Phase359 — Cloud customization JSON integrity सुधार

तारीख: 2026-11-16
स्रोत: Phase358 Cloud Gender RoundTrip Full Source

## मूल समस्या

`src/engine/cloudSyncEngine.ts` के `buildValidatedUserProfilePublicPayload()` में JSON को साधारण टेक्स्ट की तरह `clampString(customizationRaw, 20000)` से काटा जा रहा था। वैध JSON के बीच में कटने पर अमान्य JSON Firestore में पहुँच सकती थी। यह bug JSON semantics और उपयोगकर्ता की customization को नुकसान पहुँचा सकता था।

## लागू सुधार

- `customizationJson` पर साधारण `slice(0, 20000)` हटाया।
- Cloud में भेजने से पहले `JSON.parse` द्वारा वैधता और settings-object संरचना जाँची जाती है।
- `JSON.stringify` से सुरक्षित/minified रूप बनता है। अतिरिक्त whitespace के कारण बड़ी बनी JSON यदि 20,000 UTF-8 bytes में समा जाती है, तो पूरी संरचना सुरक्षित रहती है।
- JSON के UTF-8 byte आकार की जाँच होती है (हिन्दी, अन्य Unicode, emoji सहित)।
- 20,000 bytes से बड़ी वास्तविक JSON, invalid JSON, अनुचित root type या non-finite number पर स्पष्ट `CloudCustomizationValidationError` आता है। **डेटा को न काटा जाता है, न `{}` से बदला जाता है।**
- Validation, parent user profile के Firestore `setDoc/updateDoc` से पहले चलती है। इसलिए विफल होने पर existing Cloud profile, private profile या Kundli में कोई write नहीं होता। मूल स्थानीय customization अपरिवर्तित रहती है और sync state पर वजह दिखाई जाती है।
- `MAX_CUSTOMIZATION_JSON_LENGTH=20000` और existing Firestore schema अपरिवर्तित हैं। इस Phase359 सुधार के लिए नियम बदलने की ज़रूरत नहीं।

## परीक्षण

- `phase359CloudCustomizationJsonIntegrity.test.mjs`: 10/10 targeted PASS — valid JSON, 20,000 बनाम 20,001 सीमा, whitespace, overflow, malformed JSON, arrays/scalars/non-finite numbers, UTF-8 Hindi/emoji, existing/new Cloud profile writes और error reporting।
- सम्पूर्ण उपलब्ध `.mjs` test suite: अंतिम command/result अलग verification report में दर्ज।
- मूल Phase358 के अन्य source paths नहीं बदले।

## सीमाएँ / production release

- **यह oversized customization की cloud storage क्षमता नहीं बढ़ाता**। जो JSON minify होने के बाद भी 20,000 bytes से बड़ी है, उसका cloud sync स्पष्ट error के साथ रोक दिया जाता है; स्थानीय settings सुरक्षित रहेंगी। बढ़ी हुई storage क्षमता के लिए अलग schema/rules एवं migration design चाहिए।
- पुरानी Cloud पर पहले से लिखी truncated/invalid JSON को इस सुधार से स्वचालित रूप से reconstruct नहीं किया जा सकता; किसी सुरक्षित स्थानीय backup से recovery आवश्यक है।
- Firebase पर Phase358 `gender` वाले updated `firestore.rules` का deployment **अब भी आवश्यक है**। Phase359 ने `firestore.rules` में कोई नया बदलाव नहीं किया है।
- Full `npm test`, TS type-check, production web/Android build, वास्तविक Firebase staging और फोन पर परीक्षण इस स्थानीय वातावरण में पूर्ण रूप से सत्यापित नहीं हैं।
- नौ required font binaries स्रोत ZIP में अब भी शामिल नहीं हैं; इसे self-contained offline build package नहीं कहना चाहिए।
