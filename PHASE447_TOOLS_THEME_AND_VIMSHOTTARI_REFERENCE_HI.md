# Phase 447 — टूल सूची की लाइव थीम और विंशोत्तरी अवधि-सारणी

## उद्देश्य और सीमा (महत्वपूर्ण)

**टूल सूची → विंशोत्तरी दशा केवल स्वतंत्र अध्ययन-सारणी है।** इसका उद्देश्य ग्रहों की **महादशा, अन्तर्दशा और प्रत्यन्तर्दशा की सैद्धान्तिक अवधि** जानना है। यह स्क्रीन **किसी भी जन्मकुंडली, जन्मसमय, नक्षत्र, dashaEngine या जन्मानुसार दशा-तारीख से नहीं जुड़ी है और भविष्य में नहीं जोड़नी है।**

इसी कारण यहाँ "वर्तमान/सक्रिय दशा" की जगह **"चयनित दशा"** प्रदर्शित की गई है। जन्म विवरण के बिना किसी दशा का आरम्भ या समाप्ति दिनांक ज्ञात नहीं किया जा सकता, अतः काल्पनिक तारीखें नहीं जोड़ी गईं। उप-सारणी की अवधि 360 दिन के वर्ष और 30 दिन के मास पर बताई गई है। किसी अन्य कुंडली-दशा इंजन का वर्षमान इस साधारण संदर्भ सारणी पर लागू नहीं किया गया है।

## बदलाव

1. `ToolsView.tsx`: शीर्षक, पाँच टूलों की सूची, कार्ड, आइकन, border, hover, active और keyboard focus से सारे hard-coded hex रंग हटाए।
2. `index.css`: टूल सूची, खाली टूल स्क्रीन और विंशोत्तरी चयन के लिए `--appearance-*` रंग/बॉर्डर टोकन; छोटे स्क्रीन में एक कॉलम, 640px से ऊपर दो कॉलम। दृश्य चयन क्रम: महादशा **ठोस** बॉर्डर, अन्तर्दशा **दोहरा** बॉर्डर, प्रत्यन्तर्दशा **टूटा हुआ** बॉर्डर। हर चयन की अवधि अलग सारांश कार्ड में दिखाई जाती है।
3. `VimshottariToolView.tsx`: चयनित तीन स्तरों की अलग-अलग अवधियाँ, सुस्पष्ट शीर्षक और सूचना कि यह जन्म-कुंडली की गणना नहीं है। तीनों स्तरों की नौ-नौ ग्रह टैब, Android Back और कीबोर्ड व्यवहार पहले की तरह सुरक्षित।
4. `vimshottariReference.mjs`: **गुरु → बृहस्पति** नाम को सभी तीन स्तरों में समान किया, ग्रह वर्ष/गणना-सूत्र नहीं बदले। स्पष्टीकरण के लिए फुटनोट में "बृहस्पति को गुरु भी कहते हैं"।
5. `ToolsView.tsx` और `App.tsx`: शीर्षक **"विंशोत्तरी दशा"** किया; पुरानी `tools-vimshottar-dasha` आंतरिक route ID को न बदलें, क्योंकि इससे सेव किए हुए deep links टूट सकते हैं।
6. प्रोजेक्ट संस्करण `1.47.104`, Android `versionCode 151`। विंडोज पर `BUILD_PHASE447_ANDROID_DEBUG_WINDOWS.cmd` से APK बनाने की स्क्रिप्ट जोड़ी गई (APK इस वातावरण में नहीं बनाया गया)।

## परीक्षण

स्रोत/रेफरेंस जांच:

```bash
node --experimental-strip-types --test src/tests/phase443FiveToolsScreens.test.mjs src/tests/phase444RashiNamaksharTable.test.mjs src/tests/phase445VimshottariReference.test.mjs src/tests/phase446VimshottariTabsThemeBack.test.mjs src/tests/phase447ToolsThemeReferenceLabels.test.mjs
```

UI परीक्षण के लिए Node >=24.12.0 और npm packages चाहिए। `npm ci` के बाद एक टर्मिनल में `npm run dev`, दूसरे में:

```bash
python -m pip install playwright
python -m playwright install chromium
python validation/phase446/e2e_vimshottari_ui.py
python validation/phase447/e2e_tools_vimshottari_reference.py
```

इस वातावरण में Node 22.16.0 है, npm dependencies उपलब्ध नहीं हैं। इसलिए **पूरा TypeScript typecheck, Vite production build, Chromium पर वास्तविक component UI परीक्षण, Android APK build और वास्तविक Android Back-device परीक्षण सत्यापित नहीं** हैं। स्रोत-आधारित Node परीक्षण और TSX syntax-transpile जांच पूरी हुई। Android पर स्क्रीन, व्यक्तिगत palette और hardware/system Back की स्वयं जाँच आवश्यक है।
