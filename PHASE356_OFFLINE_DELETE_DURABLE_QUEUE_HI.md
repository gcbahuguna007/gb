# Phase356 — Offline Kundli Deletion: Durable Pending Queue और Safe Cloud Retry

## समस्या

पहले `deleteKundliRecord()` स्थानीय संग्रह से कुंडली तुरंत हटाता था। इसके बाद वैकल्पिक `onDelete` hook से Firestore tombstone transaction शुरू होती थी। इंटरनेट/Google लॉगिन/Firestore transaction विफल होने पर कोई टिकाऊ retry intent नहीं बचता था। इसके अतिरिक्त पुराने implementation में cloud revision acknowledgement केवल runtime memory में थी। इस वजह से ऐप restart के बाद delete फिर से विश्वसनीय ढंग से नहीं चलाया जा सकता था।

## इस पैकेज में किए गए सुधार

1. **Write-ahead deletion journal:** पहले account-scoped localStorage में pending deletion entry सुरक्षित लिखी जाती है; केवल सफल लिखने के बाद स्थानीय कुंडली हटती है। Journal लिखने में त्रुटि हो तो स्थानीय कुंडली नहीं हटती। स्थानीय write फेल होने पर नई entry सुरक्षित ढंग से वापस ली जाती है।
2. **एक रिकॉर्ड, एक storage key:** `jyotish_pending_cloud_deletes_v1_<localOwnerId>/<kundliId>`; अलग tabs द्वारा अलग कुंडली हटाने पर साझा JSON सूची का lost-update जोखिम नहीं। इसी device की reload/restart में journal बचता है।
3. **सत्यापित Google ownership:** सफल Firebase–local account bridge के बाद मात्र Google UID/verified email/local owner ID की गैर-गोपनीय association `jyotish_verified_cloud_link_v1_<owner>` में रखी जाती है। UID बदलने पर पुरानी queue दूसरे Google खाते में लागू नहीं की जाती। बिना किसी पूर्व verified association वाले local-only खाते का deletion Cloud में भेजने का अनुमान नहीं लगाया जाता।
4. **गोपनीय न्यूनतम entry:** pending queue में केवल record ID, local owner ID, Google UID, original updatedAt, random operation nonce तथा canonical कुंडली तथ्यों का SHA-256 digest रहता है। नाम, जन्मतिथि, जन्मसमय, जन्मस्थान, निर्देशांक या नोट का plaintext journal में नहीं रहता। SHA-256 पूर्ण anonymous होना सुनिश्चित नहीं करता।
5. **Offline retry:** `syncAllLocalDataToCloud()` पहले पुराने pending deletions replay करता है, फिर normal upload/pull। Fail होने पर journal बचा रहता है; बाद में verified login/sync पर फिर प्रयास होता है।
6. **Firestore conflict protection:** Cloud version का canonical SHA-256 digest समान हो तो ही tombstone लिखा जाता है। Remote version अलग हो तो उसके डेटा को नहीं मिटाते, pending intent बनाए रखते हैं और conflict दिखाते हैं। Cloud record पहले से अनुपस्थित हो तब भी नया tombstone बनेगा, ताकि दूसरा offline device उसी ID को वापस create न कर सके। इसके लिए `firestore.rules` में server-timestamped, minimum-fields tombstone creation का नियंत्रित समर्थन जोड़ा है।
7. **Crash safety:** Intent लिखने और local deletion के बीच crash हो जाए तो replay स्थानीय रिकॉर्ड मौजूद देखकर Cloud deletion रोक देता है। उसी unchanged record को उपयोगकर्ता फिर delete करे तो वही pending entry सुरक्षित तरीके से आगे बढ़ती है।
8. **Pending-ID protections:** pending ID को `saveKundliRecord` और cloud upload द्वारा दोबारा create करने से रोका; real-time remote import भी उसी ID को restore नहीं करेगा। पुराने cached snapshot से deleted record restore न करने के लिए authoritative server snapshot आवश्यक बनाया।
9. **Race और account switching:** Firestore transaction के async read/hash के बाद स्थानीय रिकॉर्ड अनुपस्थिति, वही pending nonce और verified Google/local binding फिर से जाँची जाती है। पुराने upload का pending deletion के बाद जारी रहना रोका।
10. **Status और audit:** Offline deletion लंबित होने पर cloud state में स्पष्ट pending संदेश मिलता है (जब Cloud hooks सक्रिय हों); नई scoped storage keys को storage audit registry में जोड़ा है।

## सत्यापन

- नए Phase356 runtime tests: **22 PASS / 0 FAIL**।
- सभी उपलब्ध `.mjs` tests: **1,347 PASS / 0 FAIL** (Node 22.16 पर TypeScript 5.8 compiler path के साथ, `--experimental-strip-types`)।
- 758 `.ts`/`.tsx`/`.mts`/`.cts` source files की syntax parsing: **0 त्रुटियाँ**।
- ZIP/patch byte-level parity और सभी पुराने स्रोतों का मिलान: build package बनाने के बाद अलग सत्यापित।
- `npm test` में शामिल पूरे TS/TSX suite, TypeScript semantic typecheck, Node24 production web build, Android APK, live Firebase और दो real devices पर E2E: **इस वातावरण में प्रमाणित नहीं**।

## सीमा एवं सुरक्षित rollout

- **नई ऐप और server rules साथ deploy करें।** केवल source ZIP से Firebase में rules अपने आप deploy नहीं होते। पहले staging Firebase में rules और दोनों device clients की cross-account, network-offline, account-switch, crash/restart tests करें।
- Phase356 की queue **पिछले संस्करणों में पहले से हो चुकी deletions को पिछली तारीख से नहीं पहचान सकती**। उनके लिए अलग owner-confirmed audit/cleanup आवश्यक है।
- Journal browser localStorage में है; उसे clear करना या दूसरी डिवाइस में केवल पुरानी कुंडली backup restore करना pending deletion metadata को स्वतः transfer नहीं करता।
- पूर्व verified account mapping न होने पर (पहली बार app खोलते हुए offline, कभी Google link स्थापित नहीं हुआ) Cloud UID का अनुमान नहीं लगाया जाता। इसे Cloud delete नहीं माना जाएगा।
- Remote facts बदल जाने पर queue जानबूझकर conflict में रहती है। उस मतभेद को बिना स्पष्ट समीक्षा के force-delete नहीं किया जाता।
- इस ZIP में नौ आवश्यक फ़ॉन्ट binaries तथा npm/node_modules/dist/build outputs शामिल नहीं हैं; इसे अभी पूर्ण offline build package न समझें।

## Windows पर अंतिम जाँच

1. Node.js 24.12+ और सभी dependencies के साथ clean checkout/extracted Full Source पर `npm ci` चलाएँ।
2. आवश्यक फ़ॉन्ट तैयार करें (`npm run prepare:fonts`) और सत्यापित करें।
3. `npm run lint`, `npm run build`, `npm run android:sync`, `npm test` क्रम से चलाएँ।
4. Staging Firebase पर `firestore.rules` deploy करके दो अलग Google खातों/दो डिवाइसों पर end-to-end tests करें।
5. Production rollout का निर्णय इन सभी वास्तविक checks के सफल होने के बाद ही लें।

> किसी live Firebase/Google खाते का डेटा इस स्थानीय परीक्षण में पढ़ा, बदला या मिटाया नहीं गया।
