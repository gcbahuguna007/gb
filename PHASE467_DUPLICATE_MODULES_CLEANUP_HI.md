# Phase 467 — डुप्लिकेट एवं अप्रयुक्त UI मॉड्यूल की सुरक्षित सफाई

**आधार:** Phase 466 Full Source (`1.48.115`, Android versionCode `162`)।
**नया स्रोत संस्करण:** `1.48.116`, Android versionCode `163`।
**रिलीज़ स्थिति:** स्रोत-स्तर पर हटाने एवं regression जाँच पूरी; वास्तविक Production APK/Android प्रमाणित नहीं।

## 1. वास्तव में हटाए गए मॉड्यूल

| हटाई फाइल | कारण | अब कौन-सा सक्रिय कोड है? |
|---|---|---|
| `src/components/LocationSelectorModal.tsx` | पुराने जन्मस्थान चयन वाला 64 KB का UI, किसी production स्क्रीन द्वारा import/use नहीं किया जाता; Phase 436 के बाद छह से अधिक स्थानों पर unified picker प्रयुक्त होता है | `src/components/SmartBirthplaceSearch.tsx` — प्रमाणित स्थान, निर्देशांक, timezone, भारत/विश्व, GPS, एक-टैप चयन |
| `src/components/BirthFormProgress.tsx` | जन्म-विवरण progress card; Phase 433 में वास्तविक Kundli/Matchmaking/Offline Paste screens से हटा दिया गया था; कोई production import नहीं | वास्तविक birth-date/time/place validation यथावत रहता है; कोई redundant progress-card UI नहीं |

**संबंधित निष्क्रिय CSS:** `src/index.css` से केवल पुराने `jgb-birthplace-dialog-panel` selector की styling हटाई; वर्तमान पूर्ण-स्क्रीन `SmartBirthplaceSearch` की अपनी opaque background/accessibility styling सुरक्षित है।

**इतिहास सुरक्षित:** पुराने phase रिपोर्ट, historical tests, गणना के engines और assets नहीं हटाए। दस विरासत source-based टेस्ट फाइलों को *मौजूदा सक्रिय* picker/validation पर जाँचने के लिए अपडेट किया। Test coverage हटाई नहीं गई।

## 2. मॉड्यल ऑडिट का परिणाम

`node scripts/phase467-audit-duplicate-modules.mjs --json` स्वतंत्र रूप से यह जाँचता है:

- **241 production TS/TSX/MJS source files** (नए ऑडिट स्क्रिप्ट से पहले की production scan; 55 active components)।
- **55 सक्रिय UI components**; orphan component **0**।
- production files के बीच बिल्कुल समान SHA-256 वाले module group **0**।
- हटाए modules का कोई बचा production import **0**।
- आठ active screens `SmartBirthplaceSearch` उपयोग करती हैं।
- पाँचों Tools entries के IDs अलग हैं।

**किसे जानबूझकर नहीं हटाया:** Home cards और Bottom Navigation के कुछ नाम दो जगह हैं, लेकिन वे **एक ही module के लिए दो navigation shortcuts** हैं, अलग implementation नहीं। Android में दिन/रात तथा स्क्रीन-density के समान image bytes वाली `splash.png` files और launcher XML Android के जरूरी resource variants हैं, duplicate UI source modules नहीं। सभी सुरक्षित हैं।

## 3. परीक्षण एवं सीमाएँ

| प्रमाण | परिणाम |
|---|---|
| नए Phase 467 safety/audit tests | **6/6 PASS** |
| पुराने Phase 466 के 130 चयनित टेस्ट + प्रभावित source-based legacy tests + नए tests | **1187/1187 PASS** (एक संयुक्त रन; लॉग `validation/phase467/regression_with_affected.log`) |
| सात उपलब्ध-वातावरण वाले प्रभावित टेस्ट फाइलों का पृथक रन | **31/31 PASS** (`validation/phase467/affected_without_build_required.log`) |
| Version sync | **PASS** `1.48.116` / Android `163` |
| तीन इतिहास-आधारित international dataset tests | **dist/sw.js, generated dist assets अनुपस्थित**, इसलिए पूरे नहीं चले; उनको passed नहीं कहा गया |
| India cities historical test | `fake-indexeddb` npm package अनुपलब्ध; उस फाइल का पूरा रन नहीं हुआ |
| पूर्ण TypeScript semantic typecheck, production build, Android | Node 24.12+, `npm ci`, नौ मूल फॉन्ट, SDK API 36 और डिवाइस की कमी की वजह से लंबित |

**ध्यान दें:** 1187 पास होने वाले टेस्ट *चयनित* हैं; यह पूर्ण npm test/Android प्रमाणन नहीं है।

## 4. ZIP लागू करने के निर्देश

- **Full Source ZIP:** Phase467 पूरा स्रोत — दोनों अप्रयुक्त मॉड्यूल पहले ही हटा दिए गए हैं। पुराने पर सीधे unzip/overlay करने से हटाई गई फाइलें वापस रह सकती हैं; Full Source को नए साफ folder में निकालें।
- **Changed Files ZIP:** Phase466 प्रोजेक्ट की root पर extract करें, फिर `APPLY_PHASE467_DELETE_OLD_MODULES_WINDOWS.cmd` चलाएँ। वह पहले मौजूदा सक्रिय picker की जाँच करेगा, फिर **सिर्फ** सूचीबद्ध दो पुराने files हटाएगा। `PHASE467_REMOVED_FILES.txt` में नाम सुरक्षित हैं।
- सत्यापन: `VERIFY_PHASE467_WINDOWS.cmd` या `node scripts/phase467-audit-duplicate-modules.mjs --json` और `node scripts/sync-app-version.mjs --check`।

## 5. आगे क्या शेष है?

एक भी **production में अप्रयुक्त UI component** नहीं मिला, किंतु नाम मिलते-जुलते अलग गणना इंजनों को बिना वास्तविक equivalence/effect proof हटाना उचित नहीं होगा। Default पुराने UI के CSV upload paths पहले से unreachable थे; अब सक्रिय picker में उपलब्ध स्थान खोज, मैनुअल निर्देशांक, GPS बने हुए हैं। पृथक पुरानी bulk import सुविधा को सक्रिय रूप से फिर चाहिए तो अलग विकास कार्य होगा।

अगली वास्तविक release gate: Node >=24.12, मूल fonts/dependencies, full build और Android PDF/print/share परीक्षण।
