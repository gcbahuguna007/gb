# ज्योतिषाचार्य गणेश बहुगुणा — Phase291 UI मरम्मत रिपोर्ट

**दिनांक:** 14 नवंबर 2026  
**आधार:** Phase290 VesperLibre/Sumana Source ZIP एवं Phase290 Detailed UI Audit.  
**स्थिति:** UI स्रोत सुधार + स्वतंत्र Chromium परीक्षण; Android APK या production build का प्रमाण **नहीं**।

## सुधार

| ऑडिट ID | स्थिति | बदलाव |
|---|---|---|
| UI-01 | ठीक, isolated browser CSS परीक्षण पास | Home service cards तथा Settings tool cards से custom padding/radius/min-height पर हावी `!important` हटाया; उपयोगकर्ता की अपनी सेटिंग बनी रहती है। |
| UI-02 | कोड में सुधार, isolated focus browser परीक्षण पास | Settings के fullscreen dialog में initial focus, Tab/Shift+Tab trap, Escape, focus वापस लाना, background inert और scroll-lock जोड़े। |
| UI-03 | कोड में सुधार, पूर्ण ऐप QA बाकी | PDF/AI Copy तीन-डॉट मेनू में खुलते समय focus, ArrowUp/Down, Home/End, Escape, focus restore, 44px trigger और menu items। |
| UI-04 | अधूरा deployment step | फ़ॉन्ट इंस्टॉलर और fallback पिछले वर्जन के ही हैं। मूल ZIP में Noto तथा Vesper/Sumana binaries **नहीं** हैं। फ़ॉन्ट असली डिवाइस बिल्ड में अभी जोड़ने होंगे; कोई फ़ॉन्ट फ़ाइल वितरित नहीं की गई। |
| UI-05 | चिन्हित buttons सुधरे | Birthplace Back, Search clear, GPS, Custom Coordinates और Export Menu 44px या अधिक touch height। अन्य modules की सार्वत्रिक tap-target जाँच बाकी। |
| UI-06 | जोखिम कम किया, visual QA बाकी | 320–479px non-home header पर अतिरिक्त Home/Profile shortcuts छिपाकर title और PDF menu को जगह दी। Mobile screenshot QA बाकी। |
| UI-07 | पठनीयता सुधार, QA बाकी | bottom nav labels के text-scale cap को 14px से 18px किया। 150% पर layout QA बाकी। |
| UI-08 | आंशिक | Home service icon तथा bottom navigation indicator को theme accent token से जोड़ा। अन्य fixed palette रंगों की पूर्ण सफाई बाकी। |
| UI-09 | आंशिक | अर्थपूर्ण gold active indicator/icon रंग के लिए accent token लागू। पूरे ऐप के हर control का WCAG contrast audit बाकी। |
| UI-10 | सुधरा | Settings card description की `line-clamp-2` हटाई; horizontally scrolling category chips के लिए visible thin scrollbar तथा ARIA label। |
| UI-11 | keyboard layer सुधरी, device QA बाकी | Matching result overlay को modal semantics, focus containment और पीछे के header/menu inert के साथ जोड़ा। |

नया code `src/hooks/useFullscreenDialogFocus.ts` तीनों fullscreen dialogs में साझा उपयोग होता है। इसकी stack-aware isolation nested birthplace search और matching result के लिए काम करती है। Android safe-area padding birthplace तथा matching result में जोड़ा गया है। **ज्योतिष सूत्र, गणना logic तथा कुंडली PDF के geometry/fonts नहीं बदले गए।**

## परीक्षण परिणाम

- `node --experimental-strip-types --test src/tests/*.test.mjs`: **695/695 पास** (पहले Phase290 में 686/686; 9 नए टेस्ट)।
- Global TypeScript parser में **789 TS/TSX/MTS** स्रोत/स्क्रिप्ट फ़ाइलों की syntax जाँच: **0 parse errors** (यह full TypeScript type check नहीं है)।
- CSS syntax parser (`tinycss2`): **0 stylesheet parse errors**।
- स्वतंत्र Chromium CSS computed-style: 320/360/390/768px पर card का custom `padding:22px; border-radius:20px`, Settings tool का `padding:18px 20px; border-radius:24px; min-height:125px` सही।
- स्वतंत्र Chromium hook test (React effect को हल्का mock किया): initial focus, Tab/Shift+Tab wrapping, menu Escape precedence, nested picker inert और restore, scroll unlock **पास**। यह पूरे React ऐप का interactive test नहीं है।
- `node scripts/check-phase260a-source.mjs`: **exit 0**; formula/source gate पूरा।
- पूर्ण `tsc --noEmit`: **सत्यापन नहीं** — missing `vite/client` type definition के कारण TS2688; पूर्ण dependencies इस environment में उपलब्ध नहीं।
- Noto फ़ॉन्ट verify: **असफल**, तीन अनिवार्य Noto binary अनुपस्थित; इन्हें official scripts से जोड़कर अलग confirm करें।
- Production build, पूरी TS/TSX test suite, Android APK और TalkBack/real device screenshots: **अभी नहीं हुए**।

## मूल डेटा सुरक्षा

Phase290 archive के 2076 files से तुलना में केवल 6 files बदलीं: `src/App.tsx`, `src/components/HomePageHub.tsx`, `src/components/KundliMatchmakingView.tsx`, `src/components/ScreenExportMenu.tsx`, `src/components/SmartBirthplaceSearch.tsx`, `src/index.css`। नई 2 files `src/hooks/useFullscreenDialogFocus.ts`, `src/tests/phase291UiRepair.test.mjs` जोड़ी गईं। बाकी सभी 2070 existing entries मूल Phase290 ZIP से अपरिवर्तित रखी गईं।

## रिलीज़ से पहले आवश्यक

1. Node 24.12+ पर पूरी dependencies को `npm ci` से स्थापित करें।
2. आधिकारिक Noto सेटअप `npm run setup:fonts && npm run verify:fonts`।
3. आपके अधिकृत Vesper/Sumana ZIP का `npm run install:user-fonts -- ...` और `npm run verify:user-fonts`।
4. `npm test`, `npm run lint`, `npm run build` तथा APK sync/build चलाएँ।
5. 320/360/390/412/768px, 90–150% text scale, सभी पाँच फ़ॉन्ट और चार themes में वास्तविक interactive layout, menu, modal, TalkBack और PDF QA करें।

**Phase291 संशोधित सोर्स है; इसे production-certified Android release न मानें।**
