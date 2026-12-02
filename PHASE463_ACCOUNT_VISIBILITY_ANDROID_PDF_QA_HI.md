# Phase 463 — खाते के अनुसार ग्रह/उपग्रह दृश्यता और वास्तविक Android PDF QA

**आधार:** Phase 462 पूर्ण स्रोत संस्करण `1.48.111`, Android `versionCode 158`।
**नया स्रोत संस्करण:** `1.48.112`, Android `versionCode 159`।

## उद्देश्य और लागू सुधार

1. वैश्विक पुरानी `jgb_extra_body_visibility_v2` कुंजी के स्थान पर **अलग v3 कुंजियाँ**:
   - Guest: `jgb_extra_body_visibility_v3_guest_local`
   - प्रमाणित यूज़र ID: `jgb_extra_body_visibility_v3_user_<verifiedUserId>`
   यूज़र की पहचान `authSystem.getAuthenticationState()` से सत्यापित सत्र द्वारा निर्धारित होती है, localStorage में रखे नाम/ईमेल पर भरोसा नहीं किया जाता। अमान्य authenticated ID को Guest नहीं माना जाता।
2. **सुरक्षित माइग्रेशन:** v1/v2 की साझा, मालिक-अज्ञात सेटिंग किसी भी खाते पर अपने-आप नहीं लागू होती। Main Settings में केवल जब नए खाते की v3 सेटिंग अनुपस्थित हो और पुराना डेटा मान्य हो, एक बार का स्पष्ट **पुराना साझा मान अपनाएँ** विकल्प आता है। `window.confirm` की सहमति के बाद ही v3 में प्रति-खाता कॉपी होती है; v1/v2 मूल डेटा मिटाया नहीं जाता। मुख्य दृश्यता के शो/हाइड स्विच दो ही हैं।
3. **Guest/A/B बदलाव:** App login/logout/user-switch पर mounted screen subscriptions को notify करता है; v3 scoped परिवर्तन और दूसरे टैब में localStorage.clear को भी सुनता है।
4. **PDF cache सुरक्षा:** `readPdfExtraVisibilitySnapshot()` की key में सत्यापित owner key भी शामिल; समान ON/OFF और मांदी विधि होने पर भी अलग खाते की पुरानी generated PDF या memo दोबारा उपयोग नहीं होगी। मूल नवग्रह/दशा/पंचांग गणना अपरिवर्तित।
5. **एन्क्रिप्टेड बैकअप:** नए export में केवल वर्तमान खाते की v3 दृश्यता शामिल; दूसरे यूज़र की v3 तथा पुरानी unowned v2 कुंजी export नहीं होती। Restore में दूसरे खाते की v3 कुंजी मिलने पर बिना write पूरी प्रक्रिया अस्वीकार। पुराने archive की v1/v2 दृश्यता **केवल स्पष्ट REPLACE रिस्टोर** पर वर्तमान owner के v3 में लिखी जाती है, वैश्विक v2 में नहीं। Merge में पुरानी साझा दृश्यता के आधार पर स्थानीय चालू v3 overwrite नहीं होगी।
6. **मूल गणना विधियाँ सुरक्षित:** `lagnaExtrasEngine`, `lagnaExtrasMath`, `upagrahaBoundaryMath`, `astronomy`, `vargaEngine`, दशाएँ, फलित, पंचांग, PDF की मूल `planets` तालिका और टूल की स्वतंत्र विंशोत्तरी सारणी नहीं बदली गई।

## वास्तविक QA — कौन-सा परीक्षण चला?

| जाँच | परिणाम |
|---|---|
| Phase385–462 के चुने गए 73 स्रोत/यूनिट टेस्ट + Phase463 के दो नए समूह | **537/537 पास**; स्रोत लॉग `validation/phase463/regression_final.log` |
| Phase463 नई isolated-key, backup, migration, PDF-key जाँच | **13/13 पास** |
| वास्तविक `authSystem` के register/login/logout से Guest / A / B की स्वतंत्र सेटिंग एवं बैकअप जाँच | **2/2 पास**; Node test runtime, Android नहीं |
| बदली 5 TS/TSX फाइलों का TypeScript parser/transpile | **5/5 syntax पास**, full semantic typecheck नहीं |
| `node scripts/sync-app-version.mjs --check` | **पास**, `1.48.112`, Android `159` |
| `npm run lint` | **BLOCKED**, Node 22.16.0, अपेक्षित >=24.12.0 और npm dependencies नहीं |
| `npm run build` | **BLOCKED**, परियोजना के 9 मूल फॉन्ट में 0 मौजूद |
| `npm run android:apk:check` | **BLOCKED**, Android SDK API 36 अनुपलब्ध |
| `node scripts/phase463-android-pdf-evidence.mjs --probe` | **BLOCKED**, `adb` और जुड़े Android डिवाइस दोनों अनुपलब्ध |
| वास्तविक Android 4× D1/Dn/A4 18/46/Unicode/print/share | **NOT RUN**; डिवाइस / APK उपलब्ध नहीं, इसलिए प्रमाणित नहीं |

## वास्तविक Android PDF के लिए उपकरण व साक्ष्य

कोडबेस में `scripts/phase463-android-pdf-evidence.mjs` और `VERIFY_PHASE463_ANDROID_PDF_WINDOWS.cmd` शामिल हैं। Windows पर Node 24.12+, Android SDK API36, ADB और उसी संस्करण का इंस्टॉल किया हुआ debug/release-test APK आवश्यक हैं। फोन पर USB debugging की स्वीकृति दें। `VERIFY_PHASE463_ANDROID_PDF_WINDOWS.cmd` चलाएँ।

यह स्क्रिप्ट असली Android पैकेज की `versionName` जाँचती है, वास्तविक डिवाइस से **स्क्रीनशॉट** लेकर `validation/phase463/device-evidence/` में स्थानीय रूप से रखती है, यूज़र द्वारा Android Downloads में निर्यात की गई वास्तविक PDF कॉपी करती है और PDF signature/page count की यांत्रिक जाँच करती है। स्वयं PDF का दृश्य, देवनागरी glyph, मूल नौ ग्रह, और share/print का परिणाम **मनुष्य की समीक्षा के बिना PASS नहीं करती**। कोई private screenshot या PDF इंटरनेट पर अपलोड नहीं किया जाता।

### Acceptance matrix (प्रत्येक वास्तविक फोन पर)

| दृश्यता | D1 में अपेक्षित अतिरिक्त | Dn समर्थित वर्ग में अपेक्षित | ग्रह सारणी | A4-18 और A4-46 | Unicode PDF | Android share/print |
|---|---|---|---|---|---|---|
| OFF/OFF | शून्य | शून्य | शून्य अतिरिक्त | शून्य अतिरिक्त | शून्य अतिरिक्त | वही OFF/OFF |
| ON/OFF | अरुण, वरुण, यम | केवल समर्थित वर्ग और उपलब्ध गणना | वही तीन | वही तीन | वही तीन | वही ON/OFF |
| OFF/ON | गुलिक, मांदी | केवल समर्थित वर्ग और उपलब्ध गणना | वही दो | वही दो | वही दो | वही OFF/ON |
| ON/ON | सभी पाँच | केवल समर्थित वर्ग और उपलब्ध गणना | सभी पाँच | सभी पाँच | सभी पाँच | वही ON/ON |

हर अवस्था में मूल नौ ग्रह पहले जैसे ही रहें। बिना गणना-प्रमाण के अतिरिक्त बिंदु न आएँ। गुलिक/मांदी की चुनी विधि न बदले। 18/46 वास्तविक A4 PDF में पृष्ठ-संख्या और लेबल overlap की जाँच हो; Unicode PDF में देवनागरी सही पढ़े। Login A/B बदलने पर फिर PDF बनाकर दूसरे खाते के पहले कैश का उपयोग न होने की पुष्टि की जाए। ऐप cold start, offline, backup/restore तथा logout/Guest भी जाँचें।

## शेष जोखिम

- **Android पर वास्तविक दृश्यात्मक/प्रिंट/शेयर परीक्षण नहीं चला**, क्योंकि इस runtime में न ADB था न device/APK. पूर्व के Chromium के कृत्रिम PDF नमूनों को वास्तविक Android प्रमाणन न मानें।
- `jgb_lagna_extras_v1` में **पुरानी गुलिक/मांदी गणना-विधि** अब भी साझा legacy storage में है। इस Phase में सिर्फ दृश्यता v3 को owner-scoped किया गया; गणना विधि को अकस्मात बदला नहीं। आगे methods का अलग owner-scoped migration और backup audit आवश्यक हो सकता है।
- पुरानी साझा v1/v2 visibility मान का **मालिक ज्ञात नहीं**; इसलिए इसे स्वतः account से जोड़ने के बजाय explicit opt-in रखा है। पहले दिखाई देने वाले ON flags नए version में तब तक OFF दिख सकते हैं जब तक user अपनाने का विकल्प चुनकर पुष्टि नहीं करता।
- `localStorage` क्लाइंट-साइड डेटा है, encryption या OS-level user access control नहीं; यह login के बीच UX/data partition है। डिवाइस compromise से बचाने की पूर्ण गारंटी नहीं।
- यह स्रोत/यूनिट-स्तरीय regression है; npm dependency-backed Swiss astronomy runtime, TypeScript semantic compiler, production bundle और असली APK अभी verify नहीं हुए।

**रिलीज़ निर्णय:** SOURCE QA PASS / ANDROID CERTIFICATION BLOCKED. इसे प्रमाणित Android APK या वास्तविक PDF परीक्षण सफल रिलीज़ न कहा जाए।
