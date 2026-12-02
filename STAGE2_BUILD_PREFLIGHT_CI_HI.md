# JGB Stage 2 — बिल्ड/Swiss सत्यापन कार्य (v1.46.35)

**तिथि:** 13 नवंबर 2026  
**मास्टर रजिस्टर:** मूल 106 IDs अपरिवर्तित; इस संस्करण में कोई ID पूर्ण-सत्यापित नहीं।

## वास्तविक रूप से बदले गए कोड

1. `scripts/android-apk-builder.mjs`: पहले Node >=22 स्वीकार होने की गलती सुधरी; अब वास्तविक परियोजना नीति **Node >=24.12.0** लागू होती है।
2. `scripts/stage2-preflight.mjs`: कोई पैकेज इंस्टॉल किए बिना Node, npm lock अखंडता, स्थापित runtime/build निर्भरता, Java, SDK API36, build-tools, Gradle wrapper, स्वतंत्र Swiss baseline तथा वास्तविक ऐप-तुलना की स्थिति जाँची जाती है। स्थिति **PASS / BLOCKED / NOT_RUN** अलग है। `PASS` किसी पूरी Master ID के बंद होने का प्रमाण नहीं है।
3. `.github/workflows/stage2-source-android-validation.yml`: GitHub Actions में नेटवर्क/SDK उपलब्ध होने पर क्रमशः **पूर्ण npm ci → TypeScript → सारे dependency-free .mjs परीक्षण → production-app बनाम Swiss 132 चार्ट → React production build**; उसके सफल होने पर अलग Android debug APK compilation job। workflow **इस वातावरण में निष्पादित नहीं** हुआ; केवल कोड/उपस्थिति जाँची गई है।
4. नए regression परीक्षण: `src/tests/stage2Preflight.test.mjs` और `src/tests/stage2CiWorkflow.test.mjs`।
5. `package.json`, `package-lock.json` और `android/app/build.gradle` संस्करण संगति **1.46.35 / Android versionCode 82** पर अपडेट।

## वास्तविक स्थानीय QA

| जाँच | परिणाम | सीमा |
|---|---|---|
| `.mjs` regression `npm run verify:stage2-final` | **458/458 PASS** | dependency-free tests; full .ts/.tsx test suite नहीं |
| Swiss reference `python validation/verifyStage2SwissIndependent.py --verify` | **132/132 fixtures**, 32 पुराने संदर्भ मान अनुरूप | **ऐप गणनाएँ 0/132**, 0/1,584 मान की वास्तविक तुलना |
| npm lock root और declared dependencies | **PASS** | package download/installation नहीं हुआ |
| `npm ci --offline --ignore-scripts` | **BLOCKED** | `yauzl@2.10.0` ENOTCACHED; supported Node भी नहीं |
| `npm run lint` | **BLOCKED** | `TS2688 Cannot find type definition file 'vite/client'` |
| `npm run verify:stage2-app-swiss` | **BLOCKED** | `ERR_MODULE_NOT_FOUND` for `tsx`; production astronomy import नहीं हुआ |
| `node scripts/android-apk-builder.mjs --check` | **BLOCKED** | वर्तमान Node 22.16.0; Android SDK API36 अनुपस्थित; JDK21 और Gradle wrapper मौजूद |
| React production build, native APK, Android device test | **NOT_RUN** | आवश्यक npm/SDK वातावरण पहले बनना है |
| CI pipeline execution | **NOT_RUN** | workflow स्रोत तैयार है; GitHub/नेटवर्क वाले runner पर सत्यापन बाकी |

## स्थायी मास्टर ID के साथ संबंध

- **JGB-001** — निर्भरताएँ: lockfile संगत, वास्तविक `npm ci` अवरुद्ध, अभी *लंबित*।
- **JGB-002** — Node version: APK-check की गलत >=22 gate सुधरी; समर्थित runtime पर पूरा build बाकी, *लंबित*।
- **JGB-003** — TypeScript: `vite/client` अनुपलब्ध, *लंबित*।
- **JGB-004** — React production bundle नहीं बना, *लंबित*।
- **JGB-005** — SDK/Android APK जाँच अधूरी, *लंबित*।
- **JGB-008** — CI workflow जोड़ा; वास्तविक workflow run तथा gate signoff अभी बाकी, *लंबित*।
- **JGB-031** — 132 independent Swiss fixtures और 12 प्रत्येक का comparator उपलब्ध; production `calculateVedicPlanets` 0/132, *प्रगति में*।
- **JGB-029 से JGB-046** — पुरानी 18 *प्रगति में* मदों की स्थिति बिना स्वतंत्र QA पूर्ण नहीं बदली।

## समर्थित Windows / GitHub वातावरण में अगले कमांड

```powershell
# Node.js 24.12.0+ और इंटरनेट/सही npm registry पहले उपलब्ध कराएँ
npm ci
npm run lint
npm run verify:stage2-final
npm run verify:stage2-app-swiss
npm run build
# Android Studio SDK API36 + build-tools + Java JDK17+ के साथ:
npm run android:apk:check
npm run android:sync
npm run android:apk:debug
```

अलग से प्रीफ़्लाइट:

```powershell
npm run verify:stage2-preflight
```

`verify:stage2-app-swiss` तभी **APP बनाम Swiss पास** कहलाएगा जब production engine से बनाए गए सभी 132 केस का वास्तविक तुलना-रिपोर्ट `PASS` हो, स्वीकृत सहिष्णुता और रिव्यू प्रमाण मिले। Script/synthetic unit test का सफल होना पर्याप्त नहीं। Native debug APK को release-approved नहीं मानें।

**सुरक्षा-अपरिवर्तन:** सभी मूल 3,503 सूत्रों पर स्रोत/स्वीकृति सुरक्षा अपरिवर्तित; PDF और AI Copy केवल कुंडली/मिलान के ऊपर ⋮ मेनू तक सीमित रखे गए हैं।
