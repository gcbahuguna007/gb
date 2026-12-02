# Phase 446 — विंशोत्तरी दशा: वास्तविक टैब, कस्टम थीम एवं Android Back

## स्रोत में किए गए परिवर्तन

- `src/components/VimshottariToolView.tsx`: महादशा, अन्तर्दशा, प्रत्यन्तर्दशा हेतु 9 ग्रहों की ARIA tablist और tabpanel; मोबाइल में 3-कॉलम, बड़े दृश्य में 5-कॉलम; सक्रिय टैब, ग्रह-पथ और अवधि। तीर-कुंजी/Home/End पर चयन; नए महादशा/अन्तर्दशा चयन पर पुराने निचले चयन रीसेट। ग्रह-क्रम और अवधि पुराने `vimshottariReference.mjs` इंजन से। जन्मकालीन गणना का दावा नहीं।
- `src/index.css`: सभी दशा टैब, टेक्स्ट, किनारे, सक्रिय/निष्क्रिय/hover स्थितियों को वर्तमान `--appearance-*` थीम टोकन से जोड़ना।
- `src/App.tsx`: Android system Back का रास्ता अब पहले दशा के भीतर: प्रत्यन्तर्दशा चयन → अन्तर्दशा चयन → महादशा चयन → टूल सूची। अतिरिक्त दृश्य Back बटन नहीं।
- `src/tests/phase446VimshottariTabsThemeBack.test.mjs`: फास्ट स्रोत/गणना/इंटीग्रेशन गेट।
- `test-pages/vimshottari.html`, `src/tests/fixtures/vimshottariUiHarness.tsx`, `validation/phase446/e2e_vimshottari_ui.py`: वास्तविक Chromium DOM पर क्लिक, कीबोर्ड, 320/360/375/412px मोबाइल, चार थीम, Android Back **routing simulation** के अलग टेस्ट।
- APK अपडेट के लिए संस्करण `1.46.103`, Android `versionCode 150`।

## परीक्षण आदेश (Node >=24.12.0)

पहले प्रोजेक्ट की मूल डायरेक्टरी में `npm ci` चलाएँ, फिर:

```bash
node --test src/tests/phase445VimshottariReference.test.mjs src/tests/phase446VimshottariTabsThemeBack.test.mjs
npm run lint
npm run build
npm run dev
```

अलग टर्मिनल में (Python + Playwright Chromium):

```bash
python -m pip install playwright
python -m playwright install chromium
python validation/phase446/e2e_vimshottari_ui.py
```

Android पर वास्तविक Back परीक्षण के लिए APK बनाकर फोन/एमुलेटर में चार Back चरण सत्यापित करें। Chromium में परीक्षण **Capacitor के वास्तविक routing function को कॉल करता है**, लेकिन वास्तविक फोन का hardware event परीक्षण नहीं करता।

## इस संशोधन के वातावरण में परीक्षण

- `node --test` में दोनों निर्दिष्ट फाइलों के सभी 4 टेस्ट पास।
- तीन TSX फाइलों का TypeScript parser/transpilation syntax check पास।
- Chromium E2E, संपूर्ण `npm run lint`, `npm run build` और Android APK निर्माण सत्यापित **नहीं**: आवश्यक npm पैकेज इस वातावरण में नेटवर्क/DNS अनुपलब्ध होने के कारण स्थापित नहीं हुए; स्थानीय Node 22.16.0 है जबकि परियोजना Node >=24.12.0 माँगती है।
