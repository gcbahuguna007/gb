# Phase 465 — PDF जन्मस्थान, त्रुटि-सुरक्षा तथा कैश पृथक्करण

**वास्तविक आधार:** Phase 464 पूर्ण स्रोत, `1.48.113` / Android `versionCode 160`।
**परिवर्तन के बाद:** `1.48.114` / Android `versionCode 161`। `package.json`, `package-lock.json` तथा `android/app/build.gradle` में मिलान किया गया।

## 1. लागू किए गए तीन मुख्य सुधार

### R-01 — अप्रमाणित जन्मस्थान से गलत जन्मकुंडली PDF नहीं
- `src/engine/pdfBirthLocationSafety.ts` नया शुद्ध सत्यापन: स्थान का स्पष्ट नाम, सीमित finite latitude/longitude, UTC offset तथा मान्य IANA timezone अनिवार्य।
- `src/components/AdminPDFStudio.tsx` का outer component पहले वास्तविक `precalculatedReport.birthDetails.city` अथवा स्वीकृत `city` सत्यापित करता है। इसके बिना गणना/पीडीएफ स्क्रीन की जगह `pdf-birthplace-required` error दिखाता है।
- **खतरनाक fallback हटाया गया:** `cityName || 'Ludhiana'` / `OFFLINE_CITIES[0]`। केवल city-name string से अस्पष्ट first-match भी स्वीकार नहीं किया जाएगा।
- मूल जन्मकुंडली और ग्रह-गणना इंजन अपरिवर्तित रखे हैं।

### R-02 — PDF में गणना असफल/आंशिक होने का कारण स्पष्ट
- `src/engine/extraBodyPdfOverlay.ts` में `calculatePdfVisibleExtraBodiesResult` जोड़कर स्पष्ट `disabled`, `ready`, `invalid-input`, `partial`, `failed` स्थिति और हिन्दी चेतावनी दी।
- चुने गए 3/2/5 अतिरिक्त बिंदुओं में से एक भी प्रमाणित न हो तो `assertCompletePdfExtraBodies` PDF निर्यात को error सहित रोकता है। इससे अनुमानित/मिसिंग ग्रह को मौन रूप से OFF नहीं माना जाता।
- जन्मसमय/स्थान/UTC विफलता, खगोलीय इंजन की exception और आंशिक प्रमाणित डेटा अलग चेतावनी के रूप में पहचाने जाते हैं।
- `AdminPDFStudio` में गणना चेतावनी का स्पष्ट `role=alert` दिखता है। A4 और Unicode PDF निर्माण से पहले पूर्णता-जाँच है। Browser `Ctrl+P` को हर WebView में reliably cancel नहीं किया जा सकता, इसलिए `beforeprint` पर अपूर्ण extra calculation मिलने पर प्रिंट-पृष्ठ छिपाकर स्पष्ट चेतावनी-पृष्ठ दिखाने की CSS नीति जोड़ी। वास्तविक WebView पर इस व्यवहार का सत्यापन बाकी है।
- **मूल 9 ग्रह, दशा, पंचांग, फलित और गणना विधियाँ नहीं बदलीं।**

### R-03 — PDF memo की nested-object alias mutation रोकना
- `src/engine/pdfExtraPointMemo.ts` में हर cache-write और cache-return पर plain nested objects/arrays की independent deep-copy।
- Unit test: 12.5° को consumer 25.7° करे या nested `proof.value` बदले, दूसरी cache hit 12.5° और मूल nested value ही लौटाए।
- एक ही रिपोर्ट+snapshot का cache बरकरार; अपेक्षित बिंदु अधूरे हों तो cache नहीं किया जाता।

## 2. सत्यापन

| Gate | वास्तविक परिणाम |
|---|---|
| Phase465 नए 12 लक्षित परीक्षण | **12/12 पास**; `validation/phase465/newtests.log` |
| 78 चुनी हुई टेस्ट फाइलों के Phase293–465 से संबंधित source/unit regression | **570/570 पास**; `validation/phase465/regression_final.log` |
| बदली चार TypeScript/TSX फाइलों का TS transpile syntax | **4/4 पास**; `validation/phase465/typescript_syntax.log`; full semantic typecheck नहीं |
| `node scripts/sync-app-version.mjs --check` | **पास**, `1.48.114` / Android `161` |
| `npm run lint` | **अवरुद्ध**, Node 22.16.0 बनाम आवश्यक >=24.12.0, npm dependencies अनुपलब्ध |
| `npm run build` | **अवरुद्ध**, नौ अपेक्षित मूल फॉन्ट में 0 उपलब्ध |
| `npm run android:apk:check` | **अवरुद्ध**, Node >=24.12 और Android SDK API36 आवश्यक; JDK21 उपलब्ध |
| Android फोन पर PDF Print/Share दृश्य परीक्षा | **नहीं हुई**, ADB/फोन उपलब्ध नहीं; विगत Phase464 evidence script रखी गई |

**सीमा:** source/unit tests वास्तविक ephemeris, React production runtime, mobile PDF glyph, वास्तविक 18/46-पृष्ठ pagination या device share/print का प्रमाण नहीं हैं। अन्य सामान्य ऐप रिलीज़ अवरोध बने हुए हैं।

## 3. स्रोत परिवर्तन सीमा

- संशोधित: `src/components/AdminPDFStudio.tsx`, `src/engine/extraBodyPdfOverlay.ts`, `src/engine/pdfExtraPointMemo.ts`, एक पुराना PDF memo source-integration परीक्षण, app तीन version फाइलें।
- नए: `src/engine/pdfBirthLocationSafety.ts`, `src/tests/phase465PdfBirthplaceExtraSafety.test.mjs`, `VERIFY_PHASE465_WINDOWS.cmd`, `VERIFY_PHASE465_ANDROID_PDF_WINDOWS.cmd`, यह रिपोर्ट और रिलीज नोट्स।
- **अपरिवर्तित/हैश-सुरक्षित:** `astronomy.ts`, `lagnaExtrasEngine.ts`, `lagnaExtrasMath.ts`, `upagrahaBoundaryMath.ts`, `vargaEngine.ts`, `dashaEngine.ts`, `vimshottariReference.mjs`, `KundliManagerView.tsx`, `vedicUnicodePdfEngine.ts`, `pdfGeneratorEngine.ts`, `extraBodyVisibility.ts`, `lagnaExtrasPreferences.ts` आदि।

## 4. शेष जोखिम और रिलीज़ गेट

- Phase464 R-04 दो-storage-key compatibility save पूर्ण transaction नहीं; R-05 खराब स्थानीय setting की readable recovery; R-06 cross-tab lost update; R-07 localStorage at-rest privacy — इस Phase में नहीं बदले।
- वास्तविक Android/प्रिंट परीक्षण: Guest, Account A, Account B × ग्रह OFF/OFF, ON/OFF, OFF/ON, ON/ON; D1/Dn, A4 18/46, Unicode PDF, print, share, reopen, backup/restore।
- पहले Node >=24.12, `npm ci`, परियोजना के 9 विधिसम्मत font assets और SDK API36 जोड़ें। फिर full lint+build, Android sync/debug APK और वास्तविक फोन पर PDF evidence जाँचें।
- `VERIFY_PHASE465_WINDOWS.cmd` source+build gates चलाएगा; `VERIFY_PHASE465_ANDROID_PDF_WINDOWS.cmd` ADB evidence probe/capture का मार्ग दिखाता है।

**निष्कर्ष:** Phase465 के R-01/R-02/R-03 स्रोत-सुधार लागू हुए और लक्षित/संबंधित परीक्षण सफल रहे। पूर्ण Production Build और वास्तविक Android PDF प्रमाणित नहीं।
