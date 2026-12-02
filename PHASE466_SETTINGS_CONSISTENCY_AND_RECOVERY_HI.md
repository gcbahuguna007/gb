# Phase 466 — खाता-आधारित सेटिंग की सुरक्षा, रिकवरी और Cross-tab अपडेट

**स्रोत आधार:** Phase465 पूर्ण स्रोत `1.48.114` / Android `versionCode 161`।
**नया स्रोत संस्करण:** `1.48.115` / Android `versionCode 162`।
**रिलीज़ स्थिति:** स्रोत-सुधार लागू, चयनित परीक्षण सफल। Production APK/वास्तविक Android PDF प्रमाणित **नहीं**।

## 1. वास्तविक परिवर्तन

| जोखिम | Phase466 सुधार | सीमा |
|---|---|---|
| दो टैब में एक ही खाते की सेटिंग एक साथ बदलने से अपडेट खोना | Main Settings के दोनों सामूहिक दृश्यता स्विच और सूर्योदय/मांदी विधि के लिए async Web Locks आधारित per-owner exclusive write; lock मिलने पर फिर से ताज़ा संग्रह पढ़कर परिवर्तन | Web Locks अनुपलब्ध होने पर पुराना synchronous latest-read fallback; ऐसे WebView में पूर्ण cross-tab serialization का दावा नहीं |
| लॉक की प्रतीक्षा के दौरान खाता बदलना | लॉगिन owner key कैप्चर; लॉक प्राप्त करते समय दोबारा मिलान, बदली पहचान पर write अस्वीकार | अन्य पुराने/सीधे sync writers Web Locks उपयोग नहीं करते |
| legacy `saveLagnaExtras` में दो localStorage keys लिखते समय crash | नए owner-scoped recovery journal में पुराना/नया raw snapshot; अधूरा commit दिखे तो सुरक्षित rollback; दोनों writes पूरी हों तो journal cleanup | localStorage का वास्तविक multi-key atomic transaction नहीं है; डिवाइस power loss पर journal या storage स्वयं उपलब्ध न हो तो सुरक्षा असमर्थित |
| खराब JSON/गलत schema चुपचाप OFF/OFF होना | `inspectActiveExtraBodyVisibility` / `inspectActiveLagnaMethods` से `ok/missing/corrupt/unavailable/unresolved` पहचान | मालूम होने तक डिफॉल्ट केवल display है, पुराना corrupt data स्वतः overwrite नहीं |
| खराब सेटिंग पर उपयोगकर्ता दिशा न मिलना | Main Settings में `role="alert"` और केवल पुष्टि के बाद default reset | रीसेट पर पुराने अमान्य bytes बदलेंगे; इसलिए UI पहले पूछता है |
| स्टोरेज अनुपलब्ध या अधूरा recovery | UI बदलाव रोकता है, PDF/लोड पर fail-closed डिफॉल्ट; कोई झूठा save success नहीं | स्थायी OS/localStorage error को ऐप अकेले ठीक नहीं कर सकता |

**वास्तविक UI में दृश्यता स्विच दो ही हैं:** ग्रह (अरुण/वरुण/यम) और उपग्रह (गुलिक/मांदी)। तीसरा visibility switch नहीं जोड़ा। सूर्योदय और मांदी गणना विकल्प अब भी स्वतंत्र हैं। पुराने shared v1/v2 के लिए consent-only migration नीति यथावत है।

### जर्नल के बारे में महत्वपूर्ण तथ्य

- `src/engine/scopedSettingsTransaction.ts` नया; owner-scoped key `jgb_extra_settings_tx_v1_*`।
- केवल पुराने combined compatibility save में प्रयुक्त। सामान्य Main Settings edits एक ही scoped preference key पर लिखते हैं।
- आधा लिखा रिकॉर्ड अगली पढ़ाई पर पुराने bytes में लौटता है, और पूरा लिखा रिकॉर्ड केवल marker हटाता है।
- journal में owner-identity mismatch या तीसरे concurrent writer के अनपेक्षित bytes मिलें तो कोई अंधाधुंध overwrite नहीं; `unresolved` दिखाकर fail-closed।
- journal key बैकअप-निर्यात की allowlist में **नहीं** जोड़ी; crash-recovery record को दूसरी डिवाइस पर न ले जाएँ।
- **यह multi-key ACID / cross-tab serializable transaction नहीं**। वास्तविक atomicity के लिए transactional database (IndexedDB) migration, साथ में पूर्ण पुराने data backup compatibility testing, अलग चरण होना चाहिए।

## 2. परीक्षण/प्रमाण

| Gate | परिणाम |
|---|---|
| Phase466 के 15 नए unit/source परीक्षण | **15/15 PASS** (`validation/phase466/new_tests.log`) |
| 130 चुनी गई वर्तमान .mjs टेस्ट फाइलों के व्यापक regression | **1171/1171 PASS** (`validation/phase466/regression_final.log`) |
| अतिरिक्त व्यापक 136 फाइलों का पहले परीक्षण | 1200 में **1191 PASS, 9 FAIL**; उन 9 का Phase465 मूल स्रोत पर स्वतंत्र reproduction **9/9 समान** (`validation/phase466/regression_all_source.log` तथा `prior_phase465_known_failing_tests.log`) |
| वे 9 पूर्व-मौजूद पुराने परीक्षण | Phase295 (2), Phase300 (1), Phase336 (3), Phase342 (1), Phase353 (1), Phase370 (1); 6 ऐतिहासिक test files अलग रखीं; गणना-संबंधी कोड नहीं बदला |
| चार बदली/नई TS/TSX फाइलों का transpilation syntax | **4/4 PASS** (`validation/phase466/typescript_syntax_final.log`); full semantic typecheck नहीं |
| version sync | **PASS** `1.48.115` / Android `162` |
| `npm run lint` | **अवरुद्ध**: Node 22.16.0, न्यूनतम 24.12.0, npm packages अनुपलब्ध |
| `npm run build` | **अवरुद्ध**: मूल नौ फॉन्ट उपलब्ध नहीं |
| `npm run android:apk:check` | **अवरुद्ध**: Node 24.12+, SDK API 36/ADB उपलब्ध नहीं; JDK21 मौजूद |
| Android, 18/46 A4, Unicode PDF, print/share | **वास्तविक डिवाइस QA अभी नहीं हुई** |

## 3. बदली स्रोत फाइलें

- **नई:** `src/engine/scopedSettingsTransaction.ts`, `src/tests/phase466ScopedSettingsReliability.test.mjs`।
- **संशोधित:** `src/engine/extraBodyVisibility.ts`, `src/engine/lagnaExtrasPreferences.ts`, `src/components/LagnaExtrasSettings.tsx`, `src/tests/phase462VisibilityPersistencePdfMemo.test.mjs` और तीन संस्करण फाइलें।
- नई `VERIFY_PHASE466_WINDOWS.cmd` और `VERIFY_PHASE466_ANDROID_PDF_WINDOWS.cmd` तथा जाँच रिपोर्ट/लॉग।
- पिछले स्रोत में मौजूद एक भी फाइल हटाई नहीं गई।

## 4. शेष release gates और जोखिम

1. Node >=24.12, `npm ci`, सभी नौ **असली** फॉन्ट, full `npm run lint`/`npm run build`।
2. Android SDK API36/ADB एवं वास्तविक Android डिवाइस; Guest, Account A और B पर चार-चार visibility states, cold start, दो WebView/tabs, logout/login, backup/restore।
3. 18/46 पृष्ठ A4, Unicode PDF, D1/Dn, print, share, Hindi font/margins और error/partial calculation व्यवहार की वास्तविक device evidence QA।
4. छह पुरानी test files में नौ preexisting failures का स्वतंत्र triage; बिना जांच हटाई जा चुकी UI/logic वापस **न जोड़ें**।
5. **शेष आर्किटेक्चर सीमा:** अन्य legacy sync writer और Web Locks-विहीन WebView में true cross-tab atomicity नहीं; localStorage at-rest encryption नहीं। ऐसे सुधार के लिए IndexedDB/secure native storage migration अलग योजना से करें।

## 5. शास्त्रीय गणना सुरक्षा

मूल astronomy, lagna extras engine/math, upagraha boundary, navagraha, dasha, panchang, varga, PDF natal planets, स्वतंत्र Vimshottari reference और पहले के Phase465 PDF error/format इंजन **hash-verified unchanged**। केवल presentation settings/storage consistency और tests बदले हैं।

**निष्कर्ष:** डेटा-सेटिंग की तीन बची समस्याओं पर स्रोत-स्तर की सुरक्षा सुधरी है, लेकिन पूर्ण Android release, true transactional persistence और डिवाइस PDF प्रमाणन अभी लंबित हैं।
