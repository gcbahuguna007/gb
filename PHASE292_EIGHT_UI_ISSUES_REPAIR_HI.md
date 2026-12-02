# Phase292 — आठ UI समस्याओं की स्थिति एवं सोर्स-सुधार

**आधार:** Phase291 UI Accessibility/Card Repairs Source, 14 नवंबर 2026.

## मुद्दा-वार निष्कर्ष

| ID | उपयोगकर्ता की समस्या | नई स्थिति | क्या किया या शेष है |
|---|---|---|---|
| UI-01 | Card padding/corner radius CSS preference बदल देता था | **Phase291 में सुधरा; पुनः regression पास** | User-configured inline padding/radius को override करने वाले `!important` हटे हुए हैं। |
| UI-02 | Fullscreen Settings keyboard focus trap अधूरा | **Phase291 में सुधरा; isolated browser test मौजूद** | Shared `useFullscreenDialogFocus` hook focus trap, Escape, inert और restore संभालता है। |
| UI-03 | PDF/AI Copy menu keyboard navigation अधूरा | **Phase291 + Phase292 कोड सुधार; पूर्ण ऐप QA बाकी** | ArrowUp/Down, Home/End, Escape और 44px actions; Phase292 में menu trigger पर Escape का layering conflict भी रोका। |
| UI-04 | Noto, Vesper Libre, Sumana के font binaries ZIP में नहीं | **वास्तविक रिलीज़ blocking issue बाकी** | Noto के 3 तथा Vesper/Sumana के 6 fonts का strict release preflight; user ZIPs को स्थानीय build में लगाने वाली Windows script शामिल। Font files सोर्स ZIP में वितरित नहीं किए गए। |
| UI-05 | छोटे मोबाइल के कुछ buttons 44px से कम | **संबंधित बटन सुधरे; सर्व-स्क्रीन समीक्षा बाकी** | Phase291 में स्थान खोज/export buttons; Phase292 में header min target 44px। |
| UI-06 | Header/bottom nav बड़े टेक्स्ट पर overlap/overflow | **Source fix + isolated Chromium layout test पास** | Bottom nav height को ResizeObserver से मापा और main content का नीचे padding उसी height के अनुसार रखा। 320–768px/100–150% text पर isolated fixture QA पास। वास्तविक Android QA शेष। |
| UI-07 | चार palettes पर fixed teal/other colors | **मुख्य header/nav/export UI सुधरे; पूरी app palette sweep बाकी** | Header profile/back, inactive bottom nav और PDF/AI menu के रंग appearance CSS variables से जोड़े; four palette isolated Chromium computed-color tests पास। |
| UI-08 | Kundli matching result में दो export menu instances | **Source-level fix + contract tests पास** | Matching result modal visible होने पर App header का matching menu unmount; modal का menu ही user-facing रहेगा। Focus close के बाद submit trigger पर लौटेगा। वास्तविक React/device workflow QA बाकी। |

## नया कोड

- `src/App.tsx`: Matching result visibility listener; header overflow menu को overlay खुलने पर unmount करना।
- `src/components/KundliMatchmakingView.tsx`: Overlay visibility event, submit focus restoration।
- `src/components/ScreenExportMenu.tsx`: Shared result event, theme-aware CSS classes।
- `src/components/BottomNavigationBar.tsx`: ResizeObserver-driven navigation height CSS variable।
- `src/hooks/useFullscreenDialogFocus.ts`: खुला menu trigger Escape intercept case।
- `src/index.css`: 44px header target, theme tokens, 320px header space, real bottom nav height।
- `package.json`: `verify:release-fonts` = Noto + Vesper/Sumana; strict release preflight में जोड़ा।
- `PREPARE_PHASE292_RELEASE_WINDOWS.cmd`: मूल दो font ZIP लेकर local install + verify + test/build प्रयास।
- `src/tests/phase292UiCompletion.test.mjs`: 6 नए जाँच-प्रकरण; पुराने Phase291 menu assertions updated।

## परीक्षण प्रमाण

- `.mjs` regression: **701/701 pass**, 0 fail।
- Global TypeScript/TSX/MTS parser: **789 files**, **0 syntax errors**; यह `tsc --noEmit` का विकल्प नहीं।
- CSS syntax parser: **0 parse errors**।
- सूत्र/स्रोत सुरक्षा `scripts/check-phase260a-source.mjs`: **exit 0**।
- Chromium isolated UI fixture: 320, 360, 390, 412, 768px, 100% और 150% text scale पर **10/10** height/overflow checks पास; 4/4 palette computed-color sets पास। यह पूर्ण React app screenshot QA **नहीं** है।
- मूल user ZIPs से user-font installer को अस्थायी directory में चलाने पर **Vesper/Sumana 6/6 ठीक**; परीक्षण के बाद files हटाईं।
- `npm run verify:release-fonts`: **जाँच असफल, अपेक्षित** — इस source tree में 3 वास्तविक Noto assets अनुपस्थित; ZIP font-free है।
- `npm ci`, full `npm test`, full TS type-check, production build, Android APK और device/TalkBack screenshot test इस चरण में **सफलतापूर्वक सत्यापित नहीं**।

## फ़ॉन्ट सेटअप (Windows पर)

सोर्स unzip करने के बाद Node.js 24.12+ और इंटरनेट के साथ अपना original font ZIP दें:

```bat
PREPARE_PHASE292_RELEASE_WINDOWS.cmd "C:\fonts\vesper-libre.zip" "C:\fonts\sumana.zip"
```

यह npm dependencies, आपके user-supplied fonts, आधिकारिक Noto installer और release preflight को क्रम से चलाता है। फ़ॉन्ट ZIP उपलब्ध न हो तो build को तैयार रिलीज़ **न मानें**। Original font archives को source repository में commit न करें।

**निष्कर्ष:** Phase292 महत्वपूर्ण UI bugs कम करता है, पर font-complete Android production release घोषित नहीं है। गणना एवं मूल सूत्र डेटा में जानबूझकर बदलाव नहीं किया।
