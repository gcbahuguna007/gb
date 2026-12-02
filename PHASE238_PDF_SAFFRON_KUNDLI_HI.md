# PHASE 238 — PDF पर एकीकृत भगवा कुंडली डिजाइन

## इस चरण में क्या किया गया
- PDF vector chart engine (`src/engine/pdfGeneratorEngine.ts`) को reference saffron kundli frame के अनुरूप बदला गया।
- Canvas/PDF chart engine (`src/engine/personalityCanvasPdf.ts`) के main kundli chart और compact chart दोनों में एक ही भगवा curved frame, warm paper background और central swastik जोड़ा गया।
- 46-page PDF renderer (`Kundli46PageDocument.tsx`) और PDF Studio (`AdminPDFStudio.tsx`) के chart-routing को unchanged रखते हुए backend chart engines को same design दिया गया।
- Verification हेतु test file `src/tests/phase238PdfUnifiedKundliDesign.test.mjs` जोड़ी गई।

## लागू दृश्य विशेषताएँ
- भगवा outer border
- curved petal style inner frame
- diagonal lines
- warm light background
- center swastik
- watermark geometry के नीचे रहे, ऊपर नहीं

## किन जगहों पर प्रभाव पड़ेगा
- direct PDF vector kundli charts
- canvas-based kundli PDF exports
- report में small kundli groups
- multi-chart compact PDF layouts

## क्या नहीं बदला
- ग्रह गणना
- राशि क्रम
- भाव mapping
- PDF data/tables/content logic

## नोट
यह चरण chart visuals पर केंद्रित है। यदि अगला चरण चाहिए तो sample PDF preview generation और visual QA किया जा सकता है।
