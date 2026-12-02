# Phase353 — TypeScript compiler API सुधार और उसके बाद की build रोकथाम

`verify-phase286-exclusive-export-ui.cjs` का compiler API crash `typescript-compiler-api` (`typescript@5.9.3` का pinned npm alias) से ठीक किया गया है। मुख्य TypeScript 7.0.2 और `npm run lint` अपरिवर्तित TypeScript 7 compiler का उपयोग करते हैं।

पहली API त्रुटि ठीक होने के बाद स्पष्ट हुए दो विशेषज्ञ रिपोर्ट controls अब अपने verified रिपोर्ट-विकल्प मेनू में हैं। Release gate केवल इन दोनों विशिष्ट वैध workflows को अनुमति देता है; अन्य inline PDF/AI controls प्रतिबंधित हैं। पूरी audit और सही build commands के लिए **`PHASE353_PRODUCTION_BUILD_REPAIR_HI.md`** देखें।

इस वातावरण में Node 22 और offline dependency/font स्थिति के कारण full `npm run build` दोबारा चलना संभव नहीं था। Compiler gate तथा संबंधित regression tests पास हैं; इसे full APK/web-build प्रमाणपत्र न माना जाए।
