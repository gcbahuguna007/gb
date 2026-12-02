# Phase290 — Vesper Libre और Sumana फ़ॉन्ट चयन

**बेस:** Phase289 Professional UI Responsive Cards Source.

## क्या जोड़ा गया
- ऐप की Settings → थीम और दिखावट → हिंदी / English फ़ॉन्ट में **Vesper Libre** और **Sumana** के विकल्प।
- Advanced Customization में भी दोनों विकल्प; लाइव प्रीव्यू, Save/Cancel, स्थानीय preference और Noto डिफ़ॉल्ट सुरक्षित।
- स्थानीय CSS `@font-face`: Vesper Libre Regular (400), Medium (500–600), Bold (700–800), Heavy (900), Sumana Regular (400–600), Bold (700–900)।
- UI फ़ॉन्ट चुनने से ज्योतिषीय गणना या Canvas PDF font embedding नहीं बदली। `.kundli-document-page` का Noto-बेस्ड लेआउट अलग सुरक्षित।
- उपलब्ध न होने पर app Noto/सिस्टम फ़ॉन्ट पर वापस आएगा। नेटवर्क पर निर्भर नहीं है।
- मूल user ZIPs में मौजूद **SIL Open Font License 1.1** का पाठ `docs/third-party-font-licenses/` में सुरक्षित है।

## फ़ॉन्ट को अपने Android/Web build में वास्तव में स्थापित करें

1. आपके पास मूल `vesper-libre.zip` और `sumana.zip` होने चाहिए। दोनों को सोर्स फ़ोल्डर में कॉपी करना आवश्यक नहीं; अपनी पसंद के स्थान पर रख सकते हैं।
2. सोर्स फ़ोल्डर में टर्मिनल खोलें। Node.js 24.12+ अनुशंसित है।
3. कमांड चलाएँ:

```sh
npm run install:user-fonts -- "/path/to/vesper-libre.zip" "/path/to/sumana.zip"
```

Windows पर `INSTALL_PHASE290_VESPER_SUMANA_WINDOWS.cmd "C:\path\vesper-libre.zip" "C:\path\sumana.zip"` भी उपयोग कर सकते हैं।

4. यह केवल अपेक्षित छह फ़ॉन्ट फ़ाइलें चुनकर, archive length/CRC/SFNT संरचना, आंतरिक family नाम और OFL की जाँच करके उन्हें `public/assets/fonts/` में स्थापित करेगा।
5. `npm run verify:user-fonts` से छः स्थानीय फ़ाइलों की पुष्टि करें। मौजूदा Noto assets अलग हैं: `npm run setup:fonts`, फिर `npm run verify:fonts`। उसके बाद `npm ci`, `npm test` और `npm run build` चलाएँ; प्रोजेक्ट की Node version requirement देखें। वास्तविक Android APK के लिए `npm run android:sync` के बाद मोबाइल पर जाँच करें।

**स्रोत ZIP में फ़ॉन्ट बाइनरी शामिल नहीं हैं**। फ़ॉन्ट इंस्टॉल करने के बाद ही नए विकल्प offline दिखाई देंगे। इन दो परिवारों की फ़ाइलें Noto का विकल्प हैं, Noto PDF निर्भरता का प्रतिस्थापन नहीं।

## QA
- दोनों परिवारों के font metadata तथा Devanagari/Latin glyph coverage मूल uploads के माध्यम से जाँचे गए।
- स्थानीय installer टेस्ट तथा `.mjs` regression suite चलें।
- Browser/Android में वास्तविक visual rendering, सभी TS/TSX suites और production build को अलग सत्यापित करना होगा।
