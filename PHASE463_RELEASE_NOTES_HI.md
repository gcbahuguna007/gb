# Phase 463 — रिलीज़ नोट्स

- संस्करण `1.48.111` → **`1.48.112`**, Android `versionCode 158` → **`159`**।
- मुख्य सेटिंग की ग्रह/उपग्रह दृश्यता अब Guest और प्रत्येक प्रमाणित स्थानीय यूज़र के लिए अलग सहेजी जाती है।
- पुरानी साझा v1/v2 दृश्यता स्वतः किसी खाते में नहीं जाती; Main Settings में एक बार सहमति आधारित कॉपी संभव।
- नए owner-scoped PDF snapshot और backup export/restore isolation लागू; किसी दूसरे खाते की visibility backup restore से बदली नहीं जा सकती।
- 537/537 चुने गए regression परीक्षण, जिनमें वास्तविक स्थानीय auth register/login/logout के दो end-to-end unit-runtime परीक्षण शामिल हैं।
- Android PDF 4-state परीक्षण हेतु ADB वास्तविक डिवाइस साक्ष्य-संग्रह स्क्रिप्ट उपलब्ध, लेकिन इस environment में `adb` और Android डिवाइस अनुपलब्ध होने के कारण परीक्षण NOT RUN।
- पूर्ण TypeScript semantic check और release build Node 24.12+/dependencies तथा 9 फॉन्ट अनुपलब्ध होने से रुके; SDK API36 भी नहीं। APK प्रमाणित नहीं।
