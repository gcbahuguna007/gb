# Phase353 — Clean checkout CI / Build क्रम सुधार

दिनांक: 16 नवंबर 2026

## पुष्टि की गई समस्या

`.github/workflows/stage2-source-android-validation.yml` के `source-swiss-build` job में पहले `npm test` और बाद में `npm run build` होता था। `internationalBundledBirthplacesPhase69.test.ts` और `phase65PerformanceAndNasaReferences.test.ts` जैसी जांचें `dist/` में वास्तविक निर्मित फाइलों की अपेक्षा करती हैं। Phase69 की जाँच Android में synchronized `assets/public/` भी देखती है। Clean checkout में ये फाइलें अनुपस्थित होना सामान्य है; इसलिए पहले test चलाना गलत था।

## नया, fail-closed क्रम

1. `npm ci` — लॉकफाइल के अनुसार निर्भरताएँ स्थापित करना
2. Export-policy / font bootstrap और font verification
3. `npm run lint` — TypeScript जाँच
4. `npm run build` — React production build (`dist/`)
5. `npm run android:sync` — नया web build Android WebView assets में copy करना
6. `npm run test:release-artifacts` — generated assets का कड़ा सत्यापन
7. `npm test` — **पूरा TS/TSX/MJS suite**, कोई skip नहीं
8. Stage 2 regression और independent Swiss verification; Android job में अलग Gradle APK निर्माण

एक भी अनिवार्य command fail हो तो CI/Windows script सफल नहीं मानेगा। `dist/` और Android WebView assets को source ZIP में गढ़कर शामिल नहीं किया गया।

## सम्बद्ध बदलाव

- `.github/workflows/stage2-source-android-validation.yml` — source job की build/sync/test ordering
- `BUILD_JGB_WEB_PHASE353_WINDOWS.cmd`, `BUILD_JGB_ANDROID_PHASE333_WINDOWS.cmd`, `BUILD_JGB_ANDROID_PHASE343_WINDOWS.cmd` — Windows launchers का वही सही क्रम
- `package.json` — `verify:release-preflight` को नए क्रम में बदला
- `src/tests/stage2CiWorkflow.test.mjs`, `src/tests/phase353FullSuiteReleaseGate.test.mjs`, `src/tests/phase336TypeBoundaryAndroidAudit.test.mjs` — पुराने test-before-build अपेक्षाओं का सही संशोधन और नई order regression जाँच

## सत्यापन की सीमा

इस कार्यस्थल में Node.js 22 और पूर्ण npm dependencies/fonts उपलब्ध नहीं हैं। इसलिए वास्तविक Node.js 24.12.0+ पर `npm ci`, full suite, browser bundle और APK build का end-to-end PASS प्रमाणित नहीं किया जा सकता। Dependency-free order tests, `.mjs` regression suite और archive integrity अलग से चलाकर ही परिणाम बताना उचित है।

यदि पूर्ण suite में UI/PDF legacy assertions से failures आते हैं तो उन्हें अलग ठीक करना होगा। केवल build क्रम सुधारना सभी पुराने test failures का समाधान होने की गारंटी नहीं है।
