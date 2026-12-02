# Phase 461 — सोर्स रिलीज़ नोट्स

- नया `versionName`: **1.48.110**; Android `versionCode`: **157** (पिछला `1.48.109` / `156`)।
- A4/प्रिंट चार्ट में अरुण, वरुण, यम, गुलिक और मांदी के सही सत्यापित हिंदी संक्षेप।
- भीड़ वाले छोटे भाव में दो छोटी पंक्तियाँ और आवश्यक `+N` संकेत; पूर्ण SVG विवरण सुरक्षित।
- D9 और समर्थित Dn A4 चार्ट में प्रिंट होने वाली अलग अतिरिक्त-बिंदु राशि-लीजेंड। Dn अंश का अनुमान नहीं लगाया जाता।
- मूल नवग्रह, दशा, पंचांग, फलित और मूल खगोलीय इंजन अपरिवर्तित।
- **505/505 संबंधित source/unit टेस्ट**, **20/20 synthetic Chromium viewport/state smoke**, synthetic 18/46 A4 page-count और नौ varga-card fixture एक पृष्ठ पर — पास।
- **सीमा:** वास्तविक ऐप की 18/46 पृष्ठ या Unicode PDF, पूर्ण TypeScript/build, Android APK और उपकरण परीक्षण प्रमाणित नहीं। npm dependencies, Node >=24.12, नौ मूल फॉन्ट और SDK API36 की आवश्यकता है।
- आगे Windows पर `VERIFY_PHASE461_WINDOWS.cmd` और वास्तविक Android/PDF acceptance matrix पूरी करें।
