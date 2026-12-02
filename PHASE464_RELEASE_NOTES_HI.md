# Phase 464 — रिलीज़ नोट्स
- एप्लीकेशन `1.48.112 → 1.48.113`; Android `versionCode 159 → 160`।
- Guest और प्रत्येक प्रमाणित खाते के गुलिक/मांदी हेतु सूर्योदय एवं मांदी गणना-विधि का सुरक्षित अलग localStorage रिकॉर्ड।
- पुराने साझा v1 data की owner-safe, explicit-consent recovery; मूल shared record नहीं हटाया।
- वर्तमान owner के calculation methods की encrypted backup अनुमति, foreign owner restore निषेध और legacy v1-only REPLACE migration।
- मूल खगोल, कुंडली, दशा, पंचांग और स्वतंत्र विंशोत्तरी संदर्भ सारणी अपरिवर्तित।
- चुने हुए 558/558 परीक्षण पास; 3/3 syntax पास। Full build/TypeScript/Android runtime अवरुद्ध।
