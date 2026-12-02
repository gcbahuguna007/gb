/**
 * Generate a fully enumerated edition-aware audit without building an APK.
 * Run: node --import tsx scripts/export-matchmaking-edition-cell-audit.ts
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  auditMatchmakingEditionCells, EDITION_TRANSCRIPTION_SOURCES,
  INDEPENDENTLY_LEGIBLE_PRIMARY_EXAMPLES, isEditionDirectlyCertifiedForMatching,
  NEMICHANDRA_1981_PRIMARY_VASHYA_CLASSIFICATION, NEMICHANDRA_1981_PRIMARY_YONI_ENMITY,
  NUMERIC_PRIMARY_SCAN_VERIFICATION_GATES, summarizeEditionCellAudit
} from '../src/engine/matchmakingEditionCellAudit.ts';

const output = resolve(process.cwd(), 'audit');
const comparisons = auditMatchmakingEditionCells();
const summaries = summarizeEditionCellAudit(comparisons);
const createdOn = '2026-11-07';

await mkdir(output, { recursive: true });
const payload = {
  auditVersion: 1,
  createdOn,
  subject: 'ज्योतिषाचार्य गणेश बहुगुणा — अष्टकूट अंक-सारणी, संस्करण-विशिष्ट कोशिका जाँच',
  assessmentStatus: 'transcription-compared; NOT all-primary-edition-image-verified',
  interpretation: 'brideKey is the bride/कन्या row; groomKey is the groom/वर column. Values are traditional koota scores, not empirically predictive.',
  limitations: [
    'These score matrices come from a published transcription that cites printed scans. We could not directly decipher every numeric cell in both original plate images.',
    'The 1981 primary text has legible selected worked examples, but its scanned score charts have corrupted OCR and cannot serve as complete 1970 table evidence.',
    'For Vashya different source classifications were normalized onto 24 half-signs for a like-for-like 576-cell comparison per source.',
    'For Tara the 9×9 combination grid includes theoretical combinations that may not arise simultaneously from real 27-nakshatra pairs.',
    'Bhakoot/Nadi base scores are compared separately from conditional dosha-parihara interpretations.',
    'App Vashya and Yoni tables are preserved as convention-unverified until a source edition is selected and the original scanned chart is readable.'
  ],
  editions: EDITION_TRANSCRIPTION_SOURCES,
  readablePrimaryExamples: INDEPENDENTLY_LEGIBLE_PRIMARY_EXAMPLES,
  directlyCrossCheckedPrimaryVashyaClassification: NEMICHANDRA_1981_PRIMARY_VASHYA_CLASSIFICATION,
  directlyCrossCheckedPrimaryYoniEnmity: NEMICHANDRA_1981_PRIMARY_YONI_ENMITY,
  directNumericPlateGates: NUMERIC_PRIMARY_SCAN_VERIFICATION_GATES,
  mayDeclareFullyPrimaryVerified: Object.fromEntries(Object.keys(EDITION_TRANSCRIPTION_SOURCES)
    .map(edition => [edition, isEditionDirectlyCertifiedForMatching(edition as keyof typeof EDITION_TRANSCRIPTION_SOURCES)])),
  summary: summaries,
  comparisons
};
const filename = 'kundli-milan-edition-cell-comparison-2026-11-07.json';
await writeFile(resolve(output, filename), JSON.stringify(payload, null, 2) + '\n', 'utf8');

const table = [
  '| मूल-स्कैन से संदर्भित अंक-सारणी | कूट | जाँची कोशिकाएँ | ऐप संगत | भिन्न |',
  '|---|---|---:|---:|---:|',
  ...summaries.map(s => `| ${s.edition} | ${s.koota} | ${s.total} | ${s.matching} | ${s.differing} |`)
];
const delta = comparisons.filter(c => !c.matches);
const examples = [
  ['वश्य', 'Taurus (0–15°)', 'Pisces (0–15°)'],
  ['योनि', 'Horse', 'Sheep'],
  ['योनि', 'Cat', 'Horse'],
  ['गण', 'Rakshasa', 'Deva']
];
const exampleTable = [
  '| कूट | कन्या | वर | संस्करण | ऐप अंक | प्रकाशित लिप्यंतरण |',
  '|---|---|---|---|---:|---:|',
  ...examples.flatMap(([label, bride, groom]) => {
    const lookupKoota = label === 'वश्य' ? 'Vashya' : label === 'योनि' ? 'Yoni' : 'Gana';
    return comparisons.filter(c => c.koota === lookupKoota && c.brideKey === bride && c.groomKey === groom)
      .map(c => `| ${label} | ${bride} | ${groom} | ${c.edition} | ${c.appScore} | ${c.transcribedScore} |`);
  })
];
const audit = `# अष्टकूट अंक-सारणी: संस्करण-विशिष्ट कोशिकावार स्वतंत्र जाँच

तारीख: **${createdOn}**  
अनुप्रयोग: **ज्योतिषाचार्य गणेश बहुगुणा**  
स्थिति: **दो मूल-स्कैन संदर्भित प्रकाशित लिप्यंतरणों से संपूर्ण कोशिका तुलना; प्रत्येक मूल पुस्तक-चित्र की स्वतंत्र पूर्ण पुष्टि शेष**

## संक्षिप्त परिणाम

- कुल **${comparisons.length} संस्करण-कोशिका तुलना**: प्रति संस्करण **1080** (वर्ण 16 + वश्य 576 + तारा 81 + योनि 196 + ग्रहमैत्री 49 + गण 9 + भकूट 144 + नाड़ी 9)।
- संगत **${comparisons.length - delta.length}**, अंक/वर्ग-निर्णय के कारण भिन्न **${delta.length}**। यह **स्रोत-लिप्यंतरण से अंतर की संख्या** है, न कि प्रमाणित खगोलीय/सांख्यिकीय त्रुटि का माप।
- **एक स्पष्ट प्राथमिक-पाठ-समर्थित त्रुटि सुधारी:** वर देव + कन्या राक्षस गण = 0, पूर्व ऐप में 1। दूसरी दिशा (वर राक्षस, कन्या देव) = 1 ही रहती है।
- वश्य और योनि की अन्य असहमतियों में ऐप के परिणाम अभी पुराने परंपरागत डिफ़ॉल्ट के अनुसार रहेंगे; मूल मुद्रित अंकों की अनिश्चितता के चलते स्वचालित संस्करण-मिश्रण नहीं किया गया।

## पूर्ण कोशिका-तुलना का सार

${table.join('\n')}

> हर कोशिका का वर-वधू क्रम, ऐप अंक, संबंधित संस्करण का प्रकाशित अंक, मिलान/अंतर, और प्रमाण-स्तर JSON फ़ाइल **${filename}** में अलग-अलग है।

## उदाहरण जहाँ वर्ग या अंक-भेद निर्णायक हैं

${exampleTable.join('\n')}

## स्रोत और प्रमाण-स्तर

1. **मुहूर्तचिन्तामणि**, पीयूषधारा/केदारदत्त जोशी टीका की [मूल स्कैन प्रति](${EDITION_TRANSCRIPTION_SOURCES['muhurta-chintamani-joshi'].scannedOriginalUrl}); उसके चार्ट का [प्रकाशित लिप्यंतरण](${EDITION_TRANSCRIPTION_SOURCES['muhurta-chintamani-joshi'].transcriptionUrl})। इस वश्य-वर्गीकरण में **चार वर्ग**; ऐप में **पाँच वर्ग** हैं। योनि में लिप्यंतरक ने तीन कोशिकाओं में मूल मुद्रित मान के विरुद्ध संपादकीय संशोधन स्वीकार किए हैं—JSON में चिह्नित।
2. **नेमीचन्द्र शास्त्री, भारतीय ज्योतिष (1970)** की [मूल स्कैन प्रति](${EDITION_TRANSCRIPTION_SOURCES['bharatiya-jyotish-nemichandra'].scannedOriginalUrl}); उसी [प्रकाशित तुलना](${EDITION_TRANSCRIPTION_SOURCES['bharatiya-jyotish-nemichandra'].transcriptionUrl}) में वश्य 5×5 तथा योनि 14×14 के वैकल्पिक अंक। वश्य वर्ग **चतुष्पद, कीट, सर्प, द्विपद, जलचर**; ऐप में **मानव, चतुष्पद, जलचर, वनचर, कीट** हैं।
3. **भारतीय ज्योतिष (1981 डिजिटल प्राथमिक-पाठ)**: [राशि-वर्ण एवं वश्य-वर्ग](${INDEPENDENTLY_LEGIBLE_PRIMARY_EXAMPLES[0].url}), [वर-वधू वश्य उदाहरण](${INDEPENDENTLY_LEGIBLE_PRIMARY_EXAMPLES[1].url}), [गण-शून्य उदाहरण](${INDEPENDENTLY_LEGIBLE_PRIMARY_EXAMPLES[2].url}), [नाड़ी-शून्य उदाहरण](${INDEPENDENTLY_LEGIBLE_PRIMARY_EXAMPLES[3].url})। ये प्रत्यक्ष पठनीय उदाहरण हैं, पूरी 1970 तालिका का प्रमाण नहीं।

## मूल पाठ और लिप्यंतरण की सीमाएँ

- जैन पुस्तक के 1981 OCR में अंक-सारणी कई स्थानों पर अपठनीय है। कथात्मक वश्य, गण, योनि-शत्रु तथा नाड़ी के कुछ उदाहरण जाँचे जा सके; **हर मुद्रित कोशिका के दृश्य सत्यापन का दावा नहीं**।
- एक 1981 कथात्मक उदाहरण में कृत्तिका को सर्प कहा गया है जबकि पहले वर्गीकरण में मेष; अन्य जगह शुक्र-बृहस्पति का उदाहरण अंक-सारणी से असहमत दिखता है। इन्हें **मुद्रण/OCR-अस्पष्टता** मानते हुए स्वतः अंक-संशोधन नहीं किया।
- गण की **वर देव + कन्या राक्षस = 0** वाली त्रुटि 1981 स्पष्ट उदाहरण तथा दोनों उपलब्ध लिप्यंतरणों से पुष्ट थी; उसे सुधारा गया।
- **प्रकाशित लिप्यंतरण, मूल अंक-पट्टिका की स्वतंत्र छवि-पुष्टि का विकल्प नहीं है**। वास्तविक प्राथमिक-स्तर पर पूर्ण सत्यापन हेतु अच्छी गुणवत्ता की दो मूल अंक-पट्टिकाएँ आवश्यक हैं।
- तारा, भकूट, नाड़ी की कोशिका-सारणियाँ उनके स्पष्ट नियम से तैयार हैं; भकूट/नाड़ी परिहार मूल अंक-सारणी से अलग हैं।

## सुरक्षित कार्यान्वयन और परीक्षण

1. दो संस्करण-विशिष्ट स्कोर डेटा-सेट तथा प्रति-कोशिका रिपोर्टिंग जोड़ी।
2. वश्य के 24 अर्ध-राशि वर्गों से प्रत्येक संस्करण हेतु 576 तुलना की गई ताकि 15° की सीमा भी जाँची जा सके।
3. योनि की प्रत्येक दिशा में 196 जोड़े तुलना में रखे, जो समान दिखते दो पशुओं के उलटे वर-वधू क्रम की त्रुटि भी पकड़ते हैं।
4. स्कोर जाँच का अलग unit/regression परीक्षण जोड़ा; PDF में स्रोतवार संगत/भिन्न कोशिकाओं का सार भी दर्ज।
5. ऐप स्क्रीन एवं PDF में **इसी जन्म-जोड़ी** पर दोनों संस्करणों के वश्य-योनि अंकों का पढ़ने योग्य अंतर जोड़ा; मूल 36-गुण योग जान-बूझकर अपरिवर्तित है।
6. प्राथमिक 1981 पाठ से **सात महावैर-योनि जोड़ तथा वश्य राशिवर्ग** के अलग परीक्षण जोड़े; कथात्मक पुष्टि को मूल अंक-चित्र का प्रमाण नहीं माना।

## अगला शेष स्वतंत्र सत्यापन

- दोनों संस्करणों की **मूल मुद्रित तालिका के पढ़ने योग्य पृष्ठ** लेकर 196 योनि, 16/25 वश्य, 49 ग्रहमैत्री, 9 गण सहित मूल अंक-दर-अंक पढ़ना; लिप्यंतरण के अपवाद तय करना।
- उपयोगकर्ता द्वारा चुने गए स्रोत-परंपरा के अनुसार ऐप का संस्करण-चयन और उसका 36-गुण परिणाम / PDF / Android ऑफलाइन में एकरूपता जाँचना। वर्तमान में संस्करण बदलने पर स्वतः गणना नहीं बदलती।
- धार्मिक अंकीय विधि को वैज्ञानिक वैवाहिक भविष्यवाणी के रूप में न प्रस्तुत करें।
`;
const reportName = 'kundli-milan-edition-cell-audit-2026-11-07.md';
await writeFile(resolve(output, reportName), audit, 'utf8');
process.stdout.write(`Created ${output}/${filename} (${comparisons.length} entries) and ${reportName}\n`);
