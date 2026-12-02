# Phase370 — षोडशवर्ग चार्ट: प्रत्येक पंक्ति में चार टैब, केवल क्लिक पर कुंडली

## उपयोगकर्ता का अनुरोध
कुंडली के **षोडशवर्ग (Shodashavarga)** अनुभाग में एक पंक्ति में चार टैब हों; जिस वर्ग पर क्लिक किया जाए, उसी वर्ग की कुंडली खुले। दूसरे वर्ग के चार्ट अपने-आप न खुलें।

## पहले क्या होता था
`src/components/KundliManagerView.tsx` के `Shodashavarga` अनुभाग में 16 वर्गों के बटन `grid-cols-3` में थे। `selectedDivision` का आरंभिक मान D1 (या पुरानी saved setting) होने के कारण उपयोगकर्ता बिना किसी वर्ग-बटन पर क्लिक किए D1/चयनित चार्ट और ग्रह-भाव की पूरी सूची देख लेता था।

## किया गया सुधार
1. **चार टैब प्रति पंक्ति:** selector अब हर स्क्रीन चौड़ाई पर `grid grid-cols-4` है—**16 verified वर्ग → 4 पंक्तियाँ × 4 कॉलम**। पुराने `sm` breakpoint पर कॉलम संख्या नहीं बदलेगी। छोटे Android डिस्प्ले के लिए `min-w-0`, wrapping और `h-auto` से हिंदी लेबल की कटाई/overflow का जोखिम कम किया गया है।
2. **बिना क्लिक कोई चार्ट नहीं:** नए अलग `visibleShodashavargaDivision: number | null` state का प्रारंभिक मान `null` है। यह saved `selectedDivision` से अलग है, जिससे पुराना default D1/किसी अन्य D-वर्ग का chart अपने-आप नहीं खुलता।
3. **केवल चुना वर्ग:** D1, D2, ... D60 के किसी भी verified टैब पर क्लिक करने से उसी division की `selectedDivision` गणना के आधार पर एकमात्र `<KundliChart>` और उसी की ग्रह/भाव-सूची दिखाई जाती है। दूसरे चार्ट साथ नहीं खुलते।
4. **पुनः क्लिक पर बंद:** खुले हुए वर्ग के टैब पर दोबारा क्लिक करने से preview बंद हो जाएगा। किसी अन्य वर्ग पर क्लिक करने से पुराना बंद होकर उसी स्थान पर नया दिखेगा।
5. **अन्य Kundli टैब में जाकर लौटना:** षोडशवर्ग से बाहर निकलने पर visible selection reset होता है; वापस आने पर चार्ट फिर क्लिक का इंतजार करता है।
6. **Accessibility:** selector में `role="tablist"`, चुने हुए बटन में `aria-selected`, खुले चार्ट में `role="tabpanel"` तथा उपयुक्त `aria-controls` है।
7. **पुराने डेटा/गणना अछूते:** 16 canonical verified Shodashavarga definitions, गणना इंजन, saved defaultDivision, दशा chart click-to-open (Phase369), अन्य कुण्डली टैब और PDF/export logic में बदलाव नहीं किया गया।

## बदली एवं नई फाइलें
- `src/components/KundliManagerView.tsx` — selector grid, visible selection state और chart conditional rendering।
- `src/tests/phase370ShodashavargaFourTabsClickToOpen.test.mjs` — 11 नए source-level behavior/structure regression tests।
- `PHASE370_SHODASHAVARGA_FOUR_TABS_CLICK_TO_OPEN_HI.md` — यह रिपोर्ट।

## परीक्षण
- **Phase370:** 11/11 नए tests PASS: mobile 4-column layout, 16 verified divisions, default-closed, accessibility, active styling, click selection, click-to-close, single chart, same selected division detail, leave/return reset और पुराने calculation/saving behavior की जाँच।
- **सम्पूर्ण उपलब्ध `.mjs` regression suite:** **1,577 PASS, 0 FAIL, 0 SKIP**। इसमें Phase369 के विंशोत्तरी/योगिनी दशा परीक्षण शामिल हैं।
- **TypeScript/TSX/MTS/CTS parser-level syntax audit:** **759 फाइलें, 0 syntax errors**। यह semantic TypeScript type check नहीं है।
- Backup encryption/decryption runtime: PASS। ZIP backup archive/restore runtime: PASS।
- Phase369 पूर्ण source को base मानकर ZIP entry CRC, बदली फाइलों का byte equality, सभी अपरिवर्तित फाइलों का SHA-256 मिलान अलग से सत्यापित किया गया।

## शेष रिलीज़ सीमाएँ
- इस रनटाइम में प्रोजेक्ट के npm `node_modules`, 9 आवश्यक font binaries तथा Android SDK API36 अनुपलब्ध हैं। Node 24.12+ भी इस वातावरण में नहीं है। इसलिए `npm run build`, वास्तविक Chrome/WebView UI screenshot/touch test और Android APK generation **सफल घोषित नहीं** किए गए।
- यह visible chart behavior React state पर आधारित है और AST/parser तथा source-level tests से जाँचा गया; वास्तविक छोटे Android फोन पर layout और accessibility के अंतिम परीक्षण शेष हैं।
- वर्तमान चरण में Firebase, cloud storage, राशि/ग्रह गणना, फ़ॉन्ट, तथा बैकअप इम्पोर्ट logic को नहीं बदला गया।
