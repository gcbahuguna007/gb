# चरण 187 — यूनिवर्सल लोगो वाटरमार्क : कार्यान्वयन रिपोर्ट

परियोजना: **ज्योतिषाचार्य गणेश बहुगुणा**  
आधार: Phase186 Android Splash Logo Fix स्रोत, 11 नवंबर 2026।

## परिणाम

- मौजूदा आधिकारिक PNG `/assets/aistudio/IMG_20261019_200609_b2560f1b.png` को सुरक्षित रखा है। नया लोगो नहीं बनाया गया।
- स्क्रीन के लिए एक ही `GlobalAppWatermark` ऐप-शेल में 4% डिफॉल्ट पर लागू है। यह सामग्री के पीछे है और टच/क्लिक नहीं रोकता।
- मुख्य D1 तथा छोटे D-वर्ग कुंडली SVG चार्ट में लोगो का अलग 6% वॉटरमार्क है। सुदर्शन चक्र का केंद्रीय चिह्न भी सुरक्षित रहता है।
- `Kundli46PageRenderer` के प्रिंट प्रिव्यू के पृष्ठों में हल्का मूल लोगो पृष्ठ-बैकग्राउंड में है; कवर पेज पर मौजूद प्रमुख मूल चित्र के कारण अलग वॉटरमार्क दोहराया नहीं गया।
- सामान्य ब्राउज़र Print/Save PDF स्क्रीन पर 5% प्रिंट वॉटरमार्क है। मुख्य पृष्ठ वॉटरमार्क को प्रिंट में छिपाया गया है।
- सभी `renderPersonalityCanvasPdf` आधारित डाउनलोड PDF में हर पृष्ठ पर मूल लोगो (5%) सीधे पेज JPEG में शामिल होता है। कुंडली चार्ट के सफेद क्षेत्र में केवल 6% चार्ट लोगो रखा जाता है, इसलिए दोहरा लोगो नहीं बनता।
- पुराने synchronous vector PDF इंजन में मौजूदा मूल PNG से निर्मित हल्के, स्थानीय JPEG की एक प्रति XObject के रूप में PDF में एम्बेड होती है; हर पृष्ठ तथा कुंडली चार्ट उसी एक एसेट को संदर्भित करते हैं। ऑनलाइन अनुरोध आवश्यक नहीं है।

## केंद्रीय कॉन्फ़िगरेशन

फ़ाइल: `src/engine/brandWatermark.ts`

| विकल्प | डिफॉल्ट |
|---|---|
| Global / Kundli / PDF | On / On / On |
| Page / Kundli / PDF opacity | 0.04 / 0.06 / 0.05 |
| Position | center |
| Ratio | मूल आकार-अनुपात |
| Responsive | सक्रिय |

`getBrandWatermarkSettings()` से सेटिंग पढ़ें और `updateBrandWatermarkSettings({ pageOpacity: 0.03 })` से अंदरूनी सेटिंग बदलें। यह अलग localStorage कुंजी उपयोग करता है, पुराने उपयोगकर्ता डेटा/सेटिंग में बदलाव नहीं करता। अपारदर्शिता 0–0.12 पर सीमित है। मौजूदा UI में नया सेटिंग पैनल नहीं जोड़ा गया।

## बदली/नई फाइलें

1. `src/App.tsx`
2. `src/index.css`
3. `src/components/GlobalAppWatermark.tsx`
4. `src/components/SvgBrandWatermark.tsx` (नई)
5. `src/components/KundliChart.tsx`
6. `src/components/Kundli46SvgCharts.tsx`
7. `src/components/Kundli46PageDocument.tsx`
8. `src/engine/brandWatermark.ts` (नई)
9. `src/engine/personalityCanvasPdf.ts`
10. `src/engine/pdfGeneratorEngine.ts`
11. `src/engine/embeddedWatermarkLogo.ts` (मूल लोगो से निर्मित, नई)
12. `scripts/build-brand-watermark-pdf-asset.mjs` (नई)
13. `src/tests/brandWatermarkSystem.test.ts` (नई)
14. `android/app/src/main/assets/public` (Capacitor कॉपी से अपडेटेड बंडल)

## जाँच

- `npm run lint`: सफल।
- `npm test`: 1,718 परीक्षण सफल, 0 असफल (नया Canvas परीक्षण जोड़ने से पहले पूरे सूट की गिनती)।
- `src/tests/brandWatermarkSystem.test.ts`: चारों परीक्षण सफल, जिनमें Canvas/Vector PDF तथा मूल लोकल लोगो शामिल हैं।
- `npm run build`: सफल; मूल सूत्रों की Phase143/156/159 पुष्टि भी सफल।
- `npm run android:sync`: सफल।
- पाँच-पेज PDF पर `pdfinfo` और `pdfimages -list`: पेज-संख्या एवं एक एम्बेडेड इमेज ऑब्जेक्ट, जिसका सभी पेज पुनः उपयोग करते हैं।

## सीमाएँ

- इस परीक्षण परिवेश में **Android SDK API 36 उपलब्ध नहीं था**। इसलिए वास्तविक APK संकलन/फोन पर WebView जाँच लंबित है। Windows पर SDK 36 स्थापित करके `npm run android:apk:debug` चलाएँ।
- पुराने synchronous PDF इंजन का पूर्व-मौजूद synthetic देवनागरी फ़ॉन्ट कुछ PDF दर्शकों में सही नहीं दिखता। उपयोगकर्ता PDF Studio अभी भी अलग Canvas-आधारित देवनागरी रेंडरर इस्तेमाल करता है; उसे नहीं बदला गया। यह फ़ॉन्ट सीमा वॉटरमार्क से संबंधित नहीं है।
- वास्तविक Android/Web UI दृश्य और टच परीक्षण डिवाइस पर सत्यापित करना शेष है; स्थिर और कोड-पथ परीक्षण सफल हैं।
- कुछ अत्यधिक सफेद/अपारदर्शी कार्डों के पीछे स्क्रीन-बैकग्राउंड वाटरमार्क जानबूझकर कम दिखाई देगा ताकि सामग्री स्पष्ट रहे।

## सुरक्षा

कोई नया पैकेज नहीं जोड़ा गया, कोई ज्योतिषीय गणना बदली नहीं गई, मूल PNG, कुंडली रिकॉर्ड, पुराने स्टोरेज विकल्प, नेविगेशन तथा PDF लेआउट/पेजिनेशन को अपरिवर्तित रखा गया है।
