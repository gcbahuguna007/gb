# Phase 466 — रिलीज़ नोट्स

- संस्करण `1.48.115`, Android `versionCode 162` (Phase465 `1.48.114`/161 से एक increment)।
- Main Settings के Guest/प्रमाणित खाते के दो समूह-स्तरीय ग्रह दृश्यता स्विच तथा सूर्योदय-मांदी विकल्प supported browser Web Locks से per-owner serialized saves करते हैं।
- बिना Web Locks वाले वातावरण में latest-read fallback रहता है; यह पूर्ण concurrent isolation का प्रमाण नहीं है।
- पुराने दो-key compatibility save के लिए owner-scoped crash-recovery journal जोड़ा; यह localStorage की native atomic multi-key transaction नहीं है।
- खराब scoped सेटिंग, inaccessible storage या असफल recovery पर चेतावनी; स्पष्ट अनुमति से default reset।
- 15 नए source/unit tests पास; व्यापक चुने हुए 1171/1171 regression पास।
- अतिरिक्त 9 पुराने fail Phase465 में स्वतंत्र रूप से भी मौजूद मिले, संबंधित छह test files को व्यापक stable regression से अलग किया गया।
- 4/4 TypeScript syntax पास; पूरा TypeScript/build और Android PDF वास्तविक परीक्षा पर्यावरण से अवरुद्ध।
- नवग्रह, शड्बल, दशा, पंचांग, स्वतंत्र विंशोत्तरी संदर्भ तथा मूल खगोलीय गणना अपरिवर्तित।
