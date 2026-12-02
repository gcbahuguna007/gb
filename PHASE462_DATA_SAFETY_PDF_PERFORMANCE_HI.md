# Phase 462 — ग्रह/उपग्रह दृश्यता: डेटा सुरक्षा और PDF प्रदर्शन

**आधार:** Phase461 full source ZIP, `1.48.110` / Android `versionCode 157`।
**अद्यतन:** `1.48.111` / Android `versionCode 158`। **आवृत्ति:** 2026-11-24।

## किए गए सटीक परिवर्तन

1. `extraBodyVisibility.ts` में `updateExtraBodyVisibilityGroup(group, visible)` जोड़ा। Main Settings का प्रत्येक checkbox अब React render में कैद stale `visibility` के बजाय **उसी क्षण सहेजे हुए वर्तमान** दोनों Boolean पढ़कर केवल चुनी हुई कुंजी बदलता है। नाम/ID और OFF/OFF डिफॉल्ट अपरिवर्तित। `expectedVisibleExtraBodyCount()` वही पाँच-पहचानकर्ता केंद्रीय registry पढ़ता है।
2. `lagnaExtrasPreferences.ts` में `updateLagnaExtrasCalculationMethod(key, value)` जोड़ा। `sunriseMethod` तथा `mandiMethod` की तेज़ी से क्रमिक UI घटनाओं के बीच दूसरे चयन को वापस नहीं किया जाएगा। अमान्य विधियाँ लिखने से पहले reject। पुराना `jgb_lagna_extras_v1` सुरक्षित; इन विधियों से दृश्यता v2 नहीं बदलेगी।
3. `LagnaExtrasSettings.tsx` में दोनों समूह और गणना-विधि UI अब उपर्युक्त *single-field read-modify-write* functions बुलाते हैं। अतिरिक्त व्यक्तिगत visibility स्विच नहीं बने।
4. `pdfExtraPointMemo.ts` नया, सीमित एक-entry, **instance-local** PDF presentation cache। कैश-की `report` object identity और दोनों समूह+गुलिक/मांदी विधि वाला **पूर्ण** snapshot key है। केवल जब गणित किए गए बिंदुओं की संख्या केंद्रीय registry के अनुरूप हो, परिणाम कैश होगा; ON समूह के अधूरे अथवा शून्य परिणाम फिर गणित होंगे। गणना में exception आए तो कैश नहीं होगा। `clear()` उपलब्ध।
5. `AdminPDFStudio.tsx` के A4 preview तथा Unicode PDF render path उसी memo का उपयोग करते हैं। मौजूदा `generateWithStablePdfExtraVisibility()` की async consistency/retry सुरक्षा जारी है। कैश **मूल रिपोर्ट के `planets` में कुछ नहीं जोड़ता**, केवल अतिरिक्त प्रस्तुति-बिंदु पढ़ता है।
6. `phase462VisibilityPersistencePdfMemo.test.mjs` में 17 नए परीक्षण: चारों समूह अवस्थाएँ, simulated storage reopen, old v1 migration, v1-only backup replace और merge, storage-write failure, event subscription, जल्दी-जल्दी setting/method बदलना, PDF cache hit/invalidation/incomplete data और duplicate protection की source-level जाँच।
7. `VERIFY_PHASE462_WINDOWS.cmd`, यह हिंदी रिपोर्ट, रिलीज़ नोट और `validation/phase462/` के परीक्षण लॉग।

## वास्तविक QA

| परीक्षण / गेट | निष्कर्ष |
|---|---|
| Phase385–461 की 72 चयनित dependency-free टेस्ट फाइलें + Phase462 का 1 समूह | **522/522 पास**, 0 fail |
| Phase462 नए परीक्षण | **17/17 पास** |
| संशोधित/नई `.ts`/`.tsx` फाइलों का TypeScript transpile syntax | **5/5 पास**, 0 parser errors; यह पूर्ण semantic `tsc` नहीं है |
| package, lockfile, Gradle version sync | `1.48.111` / Android `158`, **पास** |
| `npm run lint` | **BLOCKED**: Node `22.16.0` जबकि अपेक्षित `>=24.12.0`; React, TS, Vite, Firebase व अन्य npm dependencies उपलब्ध नहीं |
| `npm run build` | **BLOCKED**: नौ आधिकारिक Devanagari/Latin फॉन्ट फाइलें अनुपलब्ध (`0/9`) |
| Android APK toolchain probe | **BLOCKED**; Android SDK/API36 के वास्तविक उपकरण उपलब्ध नहीं |
| वास्तविक Android/offline/cold-start/18-46 A4/Unicode PDF/share | **NOT RUN**; synthetic storage tests को वास्तविक WebView प्रमाणन न मानें |

## शेष जोखिम और सीमाएँ

- **वास्तविक स्वतंत्र खातों के बीच सेटिंग isolation**: वर्तमान v2 कुंजी ऐप/डिवाइस localStorage में वैश्विक है। इसे auth identity के हिसाब से नए namespace में migrate करना इस चरण में नहीं किया, क्योंकि ऐसा बदलाव पुराने backup/guest/login व्यवहार में हस्तक्षेप कर सकता है। यदि per-account अलग visibility आवश्यक है, तो guest/user/restore/logout को समाहित करने वाला अलग निर्णय और परीक्षण चाहिए।
- **डेटा माइग्रेशन** के परीक्षण synthetic `localStorage` पर पास हैं; Android WebView/Native Preferences से restore करके वास्तविक पुष्टि जरूरी है।
- **PDF memo** केवल एक report object के जीवनकाल में काम करता है। यह खगोलीय पूर्णता या गणना की Swiss/JPL प्रमाणिकता घोषित नहीं करता। पूर्ण पाँच-बिंदु डेटा न मिलने पर कोई मान गढ़ा नहीं जाता। वास्तविक फोन पर CPU/मेमोरी benchmarking शेष है; गति में किसी प्रतिशत सुधार का दावा नहीं।
- **असफल उपयोगकर्ता storage** पर UI त्रुटि दिखाता है, पुरानी durable setting नहीं बदलती। Cross-tab एक साथ होने वाले असामान्य प्रतिस्पर्धी writes के लिए `localStorage` के पास transaction/CAS नहीं; सामान्य एक ही tab के sequential clicks को परीक्षण में सुरक्षित किया है।
- **Print/PDF**: 18/46-पृष्ठ वास्तविक React-रेंडर/Android प्रिंट, SVG overlap, फॉन्ट shaping और share की device QA Phase461 की तरह बाकी है।

## गणना-सुरक्षा

स्रोत-अंतर में `astronomy.ts`, `lagnaExtrasEngine.ts`, `lagnaExtrasMath.ts`, `upagrahaBoundaryMath.ts`, `vargaEngine.ts`, `shadbalaEngine.ts`, `dashaEngine.ts`, `VimshottariToolView.tsx`, `vimshottariReference.mjs` को नहीं बदला। मूल नौ ग्रह, दशा, पंचांग, फलित और परंपरागत गुलिक-मांदी विधि अपरिवर्तित हैं।

## वास्तविक Windows/Android रिलीज़ अनुक्रम

1. Node `24.12+`, project-locked `npm ci`, नौ **मूल कानूनी font assets** और Android SDK API36 की उपलब्धता सत्यापित करें।
2. `VERIFY_PHASE462_WINDOWS.cmd` चलाकर version, syntax/full `tsc`, fonts, web build, npm tests तथा native gates चलाएँ।
3. वास्तविक फोन पर OFF/OFF, ON/OFF, OFF/ON, ON/ON का D1, समर्थित Dn, ग्रह-सारणी, लीजेंड, 18/46-पृष्ठ A4, Unicode PDF और share/print में मिलान करें।
4. v1 guest backup, existing v2+legacy merge, explicit replace, invalid backup rollback, cold start, दो समूहों के तेज़ toggles और Mandi/sunrise method बदलाव पर नई PDF जाँचें।
5. APK की versionName, versionCode, `SHA-256`, page_count, फोन Android version और फॉन्ट QA दर्ज होने के बाद ही इसे प्रमाणित रिलीज़ मानें।

**अंतिम स्थिति:** Source-only Phase462 तैयार और संबंधित परीक्षण पास हैं; पूर्ण production build/Android/real PDF अभी अपरिष्कृत एवं अवरुद्ध हैं।
