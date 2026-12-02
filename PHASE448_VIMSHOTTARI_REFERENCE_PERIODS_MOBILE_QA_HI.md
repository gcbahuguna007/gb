# Phase 448 — स्वतंत्र विंशोत्तरी संदर्भ-सारणी: अवधि, क्रम, चयन एवं ऑफलाइन UI

## सीमा (अपरिवर्तनीय)

**टूल सूची → विंशोत्तरी दशा केवल सैद्धान्तिक अवधि जानने की सारणी है।** इसमें जन्मतिथि, जन्मसमय, जन्मस्थान, जन्म नक्षत्र, कुंडली, वास्तविक वर्तमान/सक्रिय दशा, कैलेंडर प्रारम्भ/समाप्ति दिनांक, अथवा जन्म-कुंडली के `dashaEngine.ts` से कोई कनेक्शन नहीं किया गया है। यह प्रतिबंध भविष्य के संशोधनों में भी कायम रखा जाए।

## सात स्वीकृत सुधार

1. **क्रम:** सूर्य → चन्द्र → मंगल → राहु → बृहस्पति → शनि → बुध → केतु → शुक्र; किसी भी स्तर की अगली नौ दशाएँ उसी स्तर में चयनित ग्रह से प्रारम्भ। `cycle(start)` सभी 0–8 पर सत्यापित।
2. **वर्ष–मास–दिन–घटिका–पल:** 360 दिन का वर्ष, 30 दिन का मास, 60 घटिका प्रति दिन, 60 पल प्रति घटिका। आंतरिक अवधि की इकाई **पूर्णांक पल** है। 1 घटिका = 24 मिनट; 1 पल = 24 सेकंड। गैर-शून्य घटक दिखते हैं।
3. **पूर्णांक योग-सत्यापन:** `verifyReferenceConservation()` सभी 9 महादशाओं के 81 अन्तर्दशा और 729 प्रत्यन्तर्दशा संयोजनों का बिना rounding tolerance के योग देखता है। `scripts/verify-phase448-reference.mjs` को `prebuild` में जोड़ा है। त्रुटि मिलने पर बिल्ड रोकेगा।
4. **चयनित शब्दावली:** जन्मानुसार `सक्रिय/वर्तमान` का दावा नहीं। तीनों स्तरों में `चयनित महादशा/अन्तर्दशा/प्रत्यन्तर्दशा`।
5. **क्लिक करने योग्य दशा-पथ:** ऊपर चयनित महादशा / अन्तर्दशा / प्रत्यन्तर्दशा का क्रम। पहले स्तर पर लौटने से उससे नीचे के चयन साफ; दूसरे स्तर पर लौटने से प्रत्यन्तर्दशा चयन साफ।
8. **चयनित ग्रह का अलग दृश्य:** थीम-आधारित रंग; महादशा ठोस, अन्तर्दशा दोहरा, प्रत्यन्तर्दशा डैश बॉर्डर; फोकस का अलग संकेत; 44px स्पर्श-लक्ष्य; मोबाइल पर 380px से कम में दो कार्ड और तीसरा पूरी चौड़ाई पर।
12. **ऑफलाइन और मोबाइल परीक्षण:** जन्म-कुंडली/नेटवर्क निर्भरता से अलग स्थानीय reference मॉड्यूल। गणितीय Node टेस्ट, वास्तविक production-component Playwright UI टेस्ट स्क्रिप्ट और CSS-only Chromium viewport smoke टेस्ट शामिल। Android-device Back, ऑफलाइन रीस्टार्ट और APK परीक्षण के निर्देश नीचे हैं।

## गणना-उदाहरण

- सूर्य महादशा: **6 वर्ष**।
- सूर्य–सूर्य अन्तर्दशा: **3 मास 18 दिन**।
- सूर्य–सूर्य–सूर्य प्रत्यन्तर्दशा: **5 दिन 24 घटिका**।
- मंगल–मंगल–मंगल प्रत्यन्तर्दशा: **8 दिन 34 घटिका 30 पल**।

मूल सूत्र: महादशा = M × 360 दिन; अन्तर्दशा = M × A × 360 / 120 दिन; प्रत्यन्तर्दशा = M × A × P × 360 / (120 × 120) दिन। यहाँ M, A, P ग्रहों की 120 वर्षीय संदर्भ-अवधियाँ हैं। सभी चरणों को पूर्णांक पल में सुरक्षित रखा गया है।

## संशोधित या जोड़ी गई फ़ाइलें

- `src/engine/vimshottariReference.mjs`: durationPalas, durationParts, duration, cycle तथा conservation verification।
- `src/components/VimshottariToolView.tsx`: क्लिक करने योग्य दशा-पथ; पुरानी चयन/Back व्यवस्था सुरक्षित।
- `src/index.css`: थीम-आधारित breadcrumb टैब, touch-size और responsive summary।
- `src/tests/phase448VimshottariReference.test.mjs`: गणित, सभी स्तर, UI-मार्कअप तथा स्वतंत्रता के परीक्षण।
- `scripts/verify-phase448-reference.mjs`: बिल्ड रोकने वाला गणना सत्यापन।
- `validation/phase448/e2e_vimshottari_reference.py`: उत्पादन React स्क्रीन के क्लिक, 4 palettes, 5 widths, load के बाद offline और simulated Android Back के scripted UI tests।
- `validation/phase448/static_css_layout_smoke.py`: असली stylesheet से Chromium CSS-only viewport smoke (synthetic DOM)।
- `package.json`, `package-lock.json`, `android/app/build.gradle`: 1.48.105, versionCode 152 तथा prebuild gate।
- `src/tests/phase447ToolsThemeReferenceLabels.test.mjs`: पुराने Phase447 संस्करण-समानता टेस्ट को बढ़ती release version के साथ संगत बनाया; मूल रंग/शब्दावली अपेक्षाएँ अपरिवर्तित।
- `BUILD_PHASE448_ANDROID_DEBUG_WINDOWS.cmd`: Windows पर Android debug APK build करने हेतु नया प्रवेश-बिंदु।

## इसी वातावरण में जाँचा गया

**PASS:**

```bash
node scripts/verify-phase448-reference.mjs
node --experimental-strip-types --test src/tests/phase443FiveToolsScreens.test.mjs src/tests/phase444RashiNamaksharTable.test.mjs src/tests/phase445VimshottariReference.test.mjs src/tests/phase446VimshottariTabsThemeBack.test.mjs src/tests/phase447ToolsThemeReferenceLabels.test.mjs src/tests/phase448VimshottariReference.test.mjs
python validation/phase448/static_css_layout_smoke.py
```

परिणाम: **21/21 Node स्रोत एवं गणना टेस्ट पास**, **5/5 Chromium CSS-only viewport टेस्ट पास** (320/360/375/412/768 px); TSX transpile syntax diagnostics = 0।

**अभी वास्तविक रूप से सत्यापित नहीं:**

- React production-component Playwright UI टेस्ट (`validation/phase448/e2e_vimshottari_reference.py`) नहीं चल सके: npm dependencies उपलब्ध नहीं थीं; offline npm cache में पैकेज नहीं हैं, नेटवर्क से npm install समय सीमा में पूरा नहीं हुआ। Chromium उपलब्ध होने के बावजूद production React UI bundle सर्व करना संभव नहीं हुआ।
- सम्पूर्ण `npm run lint`, `npm run build`, Android Gradle build/APK, Android हार्डवेयर Back, एयरप्लेन-मोड में ऐप cold-start एवं पुनः खोलने का परीक्षण नहीं हुआ। **यहाँ कोई APK तैयार नहीं किया गया।**
- CSS-only smoke कृत्रिम DOM का स्क्रीन-लेआउट जाँचता है, React click handlers या native Android behavior को नहीं। इसे वास्तविक UI पास कहना गलत होगा।

## Windows / Android पर पूरा परीक्षण

1. पूरी source ZIP किसी सामान्य अंग्रेज़ी-नाम वाले Windows फ़ोल्डर में extract करें। Node >=24.12, JDK 21, Android SDK API 36 तथा Android Studio तैयार रखें।
2. कमांड विंडो में `npm ci` और फिर `npm run verify:phase448:reference` चलाएँ।
3. `npm run lint`, `npm run dev` चलाएँ। दूसरे कमांड विंडो में `python -m pip install playwright` और `python -m playwright install chromium`, फिर `python validation/phase448/e2e_vimshottari_reference.py` चलाएँ।
4. APK बनाने के लिए `BUILD_PHASE448_ANDROID_DEBUG_WINDOWS.cmd` चलाएँ (बिल्ड में भी prebuild conservation सत्यापन है)।
5. Android पर: टूल → विंशोत्तरी दशा → बृहस्पति → शनि → बुध चुनें। वापसी क्रम प्रत्यन्तर्दशा → अन्तर्दशा → महादशा → टूल देखें। महादशा बदलने पर नीचे के चयन हटें। जन्म विवरण के बिना सभी अवधियाँ दिखाई दें।
6. फोन पर एयरप्लेन मोड चालू करके ऐप बंद/रीओपन करें; सारणी को बिना इंटरनेट फिर से खोलें; थीम, पाठ-कंट्रास्ट, टैब स्क्रॉलिंग और 320px जैसे छोटे व्यूपोर्ट देखें।

## शेष जोखिम

- 360-दिवसीय संदर्भ वर्ष और जन्म-कुंडली इंजन की अलग वर्ष-पद्धति को नहीं मिलाना।
- ऐतिहासिक ज्योतिषीय पंचांग में घटिका/पल की व्याख्या स्पष्ट रहे: यहाँ गणितीय संदर्भ के लिए स्थिर 24 मिनट / 24 सेकंड मान लिया गया है, सूर्योदय से चलने वाली समय-सारणी नहीं।
- चुने हुए शब्द 'सक्रिय' बनाम 'चयनित' को भविष्य में इस स्क्रीन में न बदलना।
- चूँकि npm dependencies न होने से पूर्ण React UI टेस्ट नहीं चल पाए, APK सार्वजनिक वितरण से पहले वास्तविक UI/Android परीक्षण अनिवार्य हैं।
