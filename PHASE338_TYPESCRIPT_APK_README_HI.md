# JGB Phase338 — Phase337 PDF + TypeScript सुधार

## बदलाव

- Phase337 का गणेश जी PNG कवर और पृष्ठ 2+ के watermark का व्यवहार सुरक्षित।
- उपयोगकर्ता द्वारा प्रदान `JGB_PHASE336_TypeScript_Errors.txt` में दर्ज 38 त्रुटियों को लक्षित सुधार: KP315, KP317, विवाह मिलान, OWNER323 और 3503 सूत्र-पैनल।
- KP एवं Owner323 JavaScript मॉड्यूल में सिर्फ JSDoc TypeScript input type स्पष्ट किए गए हैं। किसी गणना-नियम/स्रोत-फलित को बदला नहीं गया है।
- `undefined`/`null` और विषम evidence shapes का सुरक्षित JSX rendering, बिना अनुमानित फलित बनाए।

## Windows पर चलाएँ

1. **पूरा Phase338 ZIP** नए खाली फोल्डर में Extract करें। पहले वाले Phase337 में मिलाकर extract न करें।
2. `package.json` वाले फोल्डर की Explorer address bar में `cmd` लिखकर Enter दबाएँ।
3. उसी CMD में `npm ci --include=dev` चलाएँ (इंटरनेट आवश्यक)।
4. `CHECK_JGB_PHASE338_WINDOWS.cmd` चलाएँ। इसकी विंडो बंद नहीं होगी और रिपोर्ट `JGB_PHASE338_TypeScript_Errors.txt` में मिलेगी।
5. PASS होने पर `BUILD_JGB_ANDROID_PHASE338_WINDOWS.cmd` चलाएँ।
6. सफल होने पर `APK_READY\Jyotishacharya_Ganesh_Bahuguna_Debug.apk` प्राप्त होगी।

## सत्यापन सीमा

अलग वातावरण में संपूर्ण `npm run lint`, React आधारित टेस्ट/वेब बिल्ड और Gradle APK बनना यहाँ स्वतंत्र रूप से सत्यापित नहीं है, क्योंकि npm registry तक DNS अनुरोध `EAI_AGAIN` से असफल रहे और यहाँ Node.js 22 है, जबकि प्रोजेक्ट को Node.js 24.12+ चाहिए। इन चरणों का वास्तविक PASS/FAIL उपयोगकर्ता की Windows जाँच बताएगी।
