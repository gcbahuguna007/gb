# Phase294 — Android/Offline फ़ॉन्ट तैयार करने की व्यवस्था

## उद्देश्य
Phase293 के UI, पंचांग और ज्योतिष गणना में बदलाव किए बिना, Noto Sans Devanagari, Vesper Libre तथा Sumana के फ़ॉन्ट को Android/Web build में वास्तविक assets के रूप में स्थापित करने और उनकी कमी पर बिल्ड रोकने की व्यवस्था।

## सोर्स में किए गए बदलाव
- `npm run prepare:fonts` — एकीकृत तैयारी। पहले प्रोजेक्ट के फ़ोल्डर या एक स्तर ऊपर रखे गए `vesper-libre.zip` तथा `sumana.zip` ढूँढ़ता है। उपलब्ध हों तो उपयोगकर्ता के मूल लाइसेंसयुक्त ZIP से छह TTF स्थापित करता है। अन्यथा, इंटरनेट वाले build host पर Google Fonts के आधिकारिक source से डाउनलोड करने का प्रयास करता है। Noto की तीन फ़ाइलें आधिकारिक स्रोत से पहले की स्क्रिप्ट द्वारा स्थापित होती हैं।
- `npm run verify:fonts:all` — सभी **9 वास्तविक font assets** की जाँच। छह वैकल्पिक फ़ॉन्ट के नाम, family, weight, आकार और दोनों के OFL लाइसेंस की जाँच; Noto TTF/WOFF2 की मौजूदा संरचनात्मक जाँच। कोई फ़ॉन्ट अनुपस्थित हो तो nonzero exit।
- `prebuild` — फ़ॉन्ट तैयारी तथा 9/9 verification अब build से पहले अनिवार्य हैं।
- `npm run android:sync` — sync से पहले font gate और उसके बाद Android assets की **byte-for-byte SHA-256** समानता जाँच।
- `npm run verify:android-fonts` — sync के बाद Android के `android/app/src/main/assets/public/` में सभी नौ फ़ॉन्ट ठीक कॉपी हुए हैं या नहीं।
- GitHub workflow दोनों कामों (Web/Android) में यह प्रक्रिया चलाता है। वास्तविक CI execution अभी सत्यापित नहीं हुआ।
- `PREPARE_PHASE294_FONTS_WINDOWS.cmd` — Windows के लिए आसान तैयारी।

## Windows पर सामान्य विधि (इंटरनेट उपलब्ध हो)
प्रोजेक्ट फ़ोल्डर में `vesper-libre.zip` और `sumana.zip` रखें, या मूल ZIP के पूर्ण path दें:

```cmd
PREPARE_PHASE294_FONTS_WINDOWS.cmd "C:\fonts\vesper-libre.zip" "C:\fonts\sumana.zip"
```

या किसी भी सिस्टम पर:

```bash
npm run prepare:fonts -- --vesper "/path/to/vesper-libre.zip" --sumana "/path/to/sumana.zip"
npm run verify:fonts:all
```

इसके बाद **Node 24.12+** के साथ `npm ci`, `npm run build`, `npm run android:sync`, और `npm run verify:android-fonts` चलाएँ। Android debug APK की अलग Gradle/device जाँच आवश्यक है।

### इंटरनेट न होने पर
पहले तीन वास्तविक लाइसेंसयुक्त Noto फ़ाइलें एक फ़ोल्डर में तैयार रखें, ठीक इन नामों से:

- `NotoSansDevanagari-Regular.ttf`
- `NotoSansDevanagari-Variable.woff2`
- `NotoSansDevanagari-Latin-Variable.woff2`

फिर:

```bash
npm run prepare:fonts -- --offline --vesper "/path/to/vesper-libre.zip" --sumana "/path/to/sumana.zip" --noto-dir "/path/to/noto-files"
npm run verify:fonts:all
```

## इस वातावरण के वास्तविक परिणाम
- उपयोगकर्ता से प्राप्त Vesper Libre और Sumana ZIP से **6/6 TTF** स्थानीय परीक्षण में सफलतापूर्वक स्थापित और family/weight की जाँच में सही मिले। दोनों के SIL OFL लाइसेंस पढ़े गए।
- बाहरी फ़ॉन्ट सर्वर यहाँ उपलब्ध नहीं था; Noto की 3/3 अपेक्षित फ़ाइलें स्थापित नहीं हो सकीं। इसलिए **9/9 release gate असफल होना सही व्यवहार है**।
- `.mjs` regression suite: **717/717 पास**। छह नए Phase294 परीक्षण और Android-copy failure-test सहित सात Phase294 टेस्ट पास।
- ये टेस्ट वास्तविक Android APK पर नहीं चले; पूरा npm typecheck/production build भी यहाँ सत्यापित नहीं है।

**वितरण सीमा:** इस सोर्स ZIP में फ़ॉन्ट की TTF/WOFF2 बाइनरी शामिल नहीं हैं। इन्हें बिल्ड मशीन पर मूल ZIP या विश्वसनीय अधिकृत स्रोत से स्थापित करना आवश्यक है। गलत तरीके से फ़ॉन्ट मौजूद होने का दावा करने के बजाय release gate बिल्ड को रोक देगा।
