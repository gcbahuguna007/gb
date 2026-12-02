# Phase 460 — रिलीज़ नोट्स (स्रोत)

- नया app versionName: **1.48.109**; Android `versionCode`: **156** (Phase459: 1.48.108 / 155)।
- PDF में अरुण, वरुण, यम, गुलिक और मांदी के लिए एक मान्य ID और गणना-प्रमाण फ़िल्टर जोड़ा गया।
- Unicode PDF के D1 चार्ट में केवल Main Settings द्वारा चुने गए वास्तविक बिंदुओं के लेबल; D9/अन्य वर्ग और मूल नौ ग्रहों की गणना अपरिवर्तित।
- Shadbala/BhavaBala के पहले से ज्ञात दृष्टिबल स्रोत-अनिश्चितता बिंदु PDF में स्पष्ट चेतावनी के रूप में प्रदर्शित; गणना नहीं बदली।
- Phase398/401/402 और Phase423/424/426 पुराने static assertions को वर्तमान स्रोत एवं संस्करण नीति के अनुसार सुधारा।
- **496/496 चुने गए dependency-free regression टेस्ट पास**; पूर्ण TypeScript/production/Android gates पर्यावरण के कारण अवरुद्ध।
- वास्तविक APK या प्रमाणित PDF निष्पादन का दावा नहीं है।

विस्तृत कारण, जोखिम और Windows परीक्षण: `PHASE460_SOURCE_INTEGRATION_BUILD_GATES_HI.md`, `VERIFY_PHASE460_WINDOWS.cmd`।
