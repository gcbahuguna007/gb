# Phase362 — खराब वास्तु संग्रह का Fail-Closed सुरक्षा सुधार

**तिथि:** 16 नवम्बर 2026  
**मूल स्रोत:** JGB Phase361 Full Source ZIP  
**दायरा:** स्थानीय वास्तु सर्वेक्षण संग्रह, उससे जुड़े encrypted portable backup validation और UI में सुरक्षित त्रुटि प्रबंधन।

## समस्या

`readSurveyList()` में JSON parse विफल होने, गलत संस्करण मिलने, बहुत बड़े संग्रह या कुछ अमान्य रिकॉर्ड होने पर `[]` अथवा केवल वैध रिकॉर्ड लौट रहे थे। अगली create/edit/delete/import क्रिया उस घटाई गई सूची को मूल `localStorage` key में लिख सकती थी। इससे पहले के सर्वेक्षण स्थायी रूप से मिटने का खतरा था।

## Phase362 बदलाव

1. **Absent और corrupt में अंतर:** केवल storage key अनुपस्थित होने पर खाली सूची। मौजूद लेकिन अमान्य JSON, गलत version, अनुचित schema, 30 से ज्यादा घर, invalid rows, duplicate IDs तथा oversized data पर स्पष्ट exception।
2. **बिना चुपचाप रिकॉर्ड हटाए:** एक रिकॉर्ड गलत होने पर अन्य सही रिकॉर्डों की *आंशिक* सूची वापस नहीं की जाती। मूल stored bytes यथावत बने रहते हैं।
3. **Write-before-overwrite gate:** `writeSurveyList()` पुराना डेटा read/validate करके ही नया संग्रह लिखता है। नया JSON भी पूर्ण round-trip validation से गुजरता है; invalid/unsafe photo अथवा नक्शे को बिना सूचना हटाकर नया संग्रह नहीं लिखा जाता।
4. **UI fail-closed:** प्रारंभिक पढ़ने और account-switch पर error पकड़कर स्पष्ट red warning। असंगत संग्रह पर कोई create/edit/delete/import save नहीं। Commit से पहले saved state और disk state की तुलना से सामान्य stale-view overwrite भी रोका गया है।
5. **Backup validation के साथ एकरूपता:** `parseVastuSurveyBackupPayload()` भी strict reader का उपयोग करता है। फोटो/नक्शे का अमान्य डेटा होने पर अपूर्ण app backup को सफल घोषित नहीं किया जाएगा।
6. **Storage mocks ठीक किए:** पुराने तीन tests में अनुपस्थित key को वास्तविक Web Storage API की तरह `null` लौटाने वाला mock लागू किया; एक पुराने duplicate-record परीक्षण में direct malformed JSON बनाया। सुरक्षा जाँच ढीली नहीं की।

## सत्यापन

| जाँच | परिणाम |
|---|---|
| Phase362 नए regression tests | 32 PASS, 0 FAIL |
| संपूर्ण उपलब्ध `.mjs` suite | **1,452 PASS, 0 FAIL, 0 SKIP** |
| Backup runtime script | PASS |
| ZIP runtime script | PASS |
| बदली गई तीन TS/TSX फाइलों का TypeScript 5.8.3 syntax parse | 0 diagnostics |
| Full ZIP CRC / patch-to-full equality / unchanged source file byte comparison | PASS |
| पूरा `npm test`, production build और वास्तविक Android device | उपलब्ध environment में सत्यापित नहीं |

### सीमाएँ और रिकवरी

- यह patch **पहले से खराब रिकॉर्ड को स्वयं ठीक नहीं करता**। वह डेटा बिना overwrite के सुरक्षित रहेगा। सही encrypted backup से explicit, review/confirmation वाली restore क्रिया द्वारा recovery करनी होगी; पहले raw storage और मौजूदा backup की सुरक्षित प्रति रखना उचित है।
- खराब मौजूदा survey को merge restore जानबूझकर replace नहीं करता। Explicit replace restore केवल user confirmation और scope checks के अंतर्गत करें।
- `localStorage` के पास native atomic compare-and-swap नहीं है; बिल्कुल एक ही क्षण में अलग टैब से writes के लिए पूर्ण transactional guarantee नहीं दी गई है। UI stale-state check आम स्थितियों को रोकता है।
- इस सुधार में Firestore rules नहीं बदले गए। पुराने Phase358 Gender field के rules यदि deploy नहीं हुए हैं तो उनका deployment अलग आवश्यक है।
- Phase361 की तरह आवश्यक नौ offline font binaries ZIP में शामिल नहीं हैं; पूर्ण production build सत्यापित नहीं है।
