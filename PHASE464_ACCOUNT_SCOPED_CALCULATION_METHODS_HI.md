# Phase 464 — Guest/लॉगिन खाते के अनुसार गुलिक-मांदी गणना-विधि: सुरक्षा और परीक्षण

**आधार (वास्तविक स्रोत):** Phase 463 पूरा स्रोत ZIP, `1.48.112`, Android `versionCode 159`।
**नया स्रोत:** `1.48.113`, Android `versionCode 160` — `package.json`, root `package-lock.json`, `android/app/build.gradle` में मिलान सफल।

## 1. सटीक परिवर्तन

1. **गणना विधियों का नया per-account storage:** `src/engine/lagnaExtrasPreferences.ts` में `jgb_lagna_extras_methods_v2_guest_local` और `jgb_lagna_extras_methods_v2_user_<verifiedId>`। owner का निर्धारण उसी सत्यापित `authSystem`/scoped-visibility identity से होता है; नाम, ईमेल या caller-supplied ID पर भरोसा नहीं।
2. **केवल 2 वैध fields:** `sunriseMethod = hinduCenter | apparentUpperLimb`; `mandiMethod = phaladeepika | start | middle | end`। गलत JSON/अनजान विकल्प पर सुरक्षित documented default लागू, कोई अनुमानित longitude नहीं। अलग-अलग परिवर्तन वर्तमान scoped saved state से पढ़कर *एक* record में लिखे जाते हैं।
3. **Ownerless पुराने `jgb_lagna_extras_v1` का संरक्षण:** पुराना raw byte-for-byte रखा गया है। Guest या नया login उस owner-unknown विधि को स्वतः इस्तेमाल नहीं करते। Main Settings > गणना-पद्धति में एक बार का `पुरानी साझा गणना-विधि अपनाएँ` बटन केवल valid पुरानी संरचना और explicit `window.confirm` पर नए मालिक के record में कॉपी करता है। पुराने v1 को मिटाना अथवा अन्य खातों की सेटिंग बदलना मना है।
4. **Compatibility `saveLagnaExtras`:** दृश्यता और विधि दोनों current verified account की scoped keys में ही जाती हैं। दो localStorage writes में कोई failure हो तो पुराने values वापस रखने का प्रयास और same-tab success event तभी जब दोनों writes सफल हों। note: localStorage में cross-key वास्तविक transaction/atomicity संभव नहीं, rollback failure भी स्पष्ट error है।
5. **Backup/export/restore:** `src/engine/backupStorageAdapter.ts` में current owner के scoped methods ही encrypted backup में; दूसरे खाते के methods तथा unowned v1/v2 global keys **नए export से बाहर**। पुराने v1-only archive का **explicit REPLACE** होने पर मान्य सूर्योदय/मांदी-विधि वर्तमान owner-scoped key में migrate होती है। `MERGE` old unowned विधि से existing scoped choices नहीं बदलता। अन्य owner के scoped method की restore request **reject before any write**। भ्रष्ट method JSON/enum reject, failed restore में existing rollback और event guard।
6. **PDF snapshot:** `pdfExtraVisibilitySafety.ts` अब बिना उसमें बदलाव के `loadLagnaExtras()` से active owner के विधि चयन पढ़ता है और cache key में verified owner, दोनों visibility flags और दोनों method values रखता है। इसलिए खातों के method बदलने पर memo re-use नहीं होगा।
7. **Calculation engine:** `astronomy.ts`, `lagnaExtrasEngine.ts`, `lagnaExtrasMath.ts`, `upagrahaBoundaryMath.ts`, `vargaEngine.ts`, `dashaEngine.ts`, स्वतंत्र `vimshottariReference.mjs` और मूल नवग्रह गणना अपरिवर्तित। यह केवल preferences, UI और backup का परिवर्तन है।

## 2. वास्तविक जाँच एवं साक्ष्य

| Gate | दर्ज परिणाम |
|---|---|
| Phase 464 के नए 12 source/real auth unit tests | **12/12 पास** |
| Phase 385–464 के 77 चुने गए `.mjs` source/unit test files | **558/558 पास** — `validation/phase464/regression_final.log` |
| बदली 3 TS/TSX फाइलों का `typescript.transpileModule` parsing | **3/3 syntax पास** — full typecheck नहीं |
| `node scripts/sync-app-version.mjs --check` | **पास** `1.48.113` / Android `160` |
| `npm run lint` | **BLOCKED**: Node v22.16.0, जबकि project >=24.12.0; npm dependencies अनुपलब्ध |
| `npm run build` | **BLOCKED**: आवश्यक 9 मूल फॉन्ट में 0 उपलब्ध |
| `npm run android:apk:check` | **BLOCKED**: Node 24.12+, Android SDK API36 अनुपलब्ध; JDK21 उपलब्ध |
| `node scripts/phase463-android-pdf-evidence.mjs --probe` | **BLOCKED**: `adb` अनुपलब्ध, connected devices = 0, APK/device परीक्षण नहीं |
| असली Android D1/Dn/A4 18/46/Unicode/share/print | **NOT RUN**; गलत PASS दावा नहीं |

**महत्वपूर्ण:** 558/558 source/unit tests को पूरे एप्लीकेशन के TypeScript/React/Android प्रमाणन के बराबर नहीं मानना चाहिए। पुराने tests में 5 और Phase459 में 2 assertions को updated, more restrictive migration contract के अनुसार सुधारा गया; गणना सूत्र नहीं छुए गए।

## 3. बचे जोखिम

- **उच्च:** Android पर 4 ON/OFF अवस्थाओं के D1/Dn, 18 एवं 46 पृष्ठीय A4, Unicode PDF, Android print और share का वास्तविक दृश्य एवं कार्यात्मक परीक्षण। `validation/phase464/android_device_acceptance_matrix.csv` में manual checklist; केवल actual phone/APK evidence से PASS करें।
- **उच्च:** full semantic TypeScript typecheck, web bundle और Android APK। Node24.12+, npm ci, original licensed 9 fonts, SDK API36 आवश्यक। फॉन्ट या गणना का placebo fallback स्वीकार्य नहीं।
- **मध्यम:** पुरानी v1 मालिक-अज्ञात गणना-विधि बिना opt-in लागू नहीं होती; जिस उपयोगकर्ता ने पहले `middle/end` चुना था, नई शुरुआत में default `phaladeepika` देखेगा, जब तक स्वीकार न करे। यह cross-account leak रोकने के लिए जानबूझकर चुना UX/compatibility tradeoff है। पुराने bytes सुरक्षित रहते हैं।
- **मध्यम:** localStorage प्रति-owner logical partition है, OS/file encryption नहीं; rooted device/साझा browser profile के अन्य scripts से वास्तविक गोपनीयता का आश्वासन नहीं।
- **मध्यम:** compatibility save में दो localStorage keys होने से पूर्ण atomic transaction नहीं बन सकता; best-effort rollback और error disclosure है।

## 4. वास्तविक Windows/Android acceptance

प्रोजेक्ट से `VERIFY_PHASE464_WINDOWS.cmd` तथा `VERIFY_PHASE464_ANDROID_PDF_WINDOWS.cmd` चलाएँ। Node >=24.12, सही नौ फॉन्ट और `npm ci`, Java21, SDK API36 तथा `adb devices` में वास्तविक handset चाहिए। Device script के --capture विकल्प से साक्ष्य `validation/phase463/device-evidence/` में रखे जाते हैं। उपयोगकर्ता द्वारा उत्पादित वास्तविक PDF की integrity और screenshots collect करती है, लेकिन वास्तविक chart labels, देवनागरी glyph, print/share UX को QA निरीक्षक द्वारा सत्यापित करना होगा। **बिना device evidence release approval नहीं।**

**निष्कर्ष:** Per-account calculation method isolation, explicit legacy migration, scoped backup/restore और PDF cache isolation source/unit level पर लागू/परीक्षित। उत्पादन/Android certification अभी BLOCKED है।
