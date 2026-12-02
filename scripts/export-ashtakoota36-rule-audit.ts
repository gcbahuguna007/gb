/**
 * Reproducible, edition-qualified 36-guna audit.
 * Run: node --import tsx scripts/export-ashtakoota36-rule-audit.ts
 * It audits software invariants independently of the printed scoring charts;
 * it must NOT be described as certification of all original tables.
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { calculateKundliMatching } from '../src/engine/matchmakingEngine.ts';
import { MATCHING_EDITION_REFERENCE_MATRIX } from '../src/engine/matchmakingEditionReferences.ts';
import { summarizeEditionCellAudit } from '../src/engine/matchmakingEditionCellAudit.ts';

const maxima = [1, 2, 3, 4, 5, 6, 7, 8];
const reasons = { Gana: 0, Bhakoot: 0, Nadi: 0 };
const zeroRaw = { Gana: 0, Bhakoot: 0, Nadi: 0 };
let combinations = 0;
let combinedExceptions = 0;
let noException = 0;
let minScore = Infinity;
let maxScore = -Infinity;

for (let groom = 0; groom < 108; groom++) {
  for (let bride = 0; bride < 108; bride++) {
    const groomMoon = (groom + 0.5) * (360 / 108);
    const brideMoon = (bride + 0.5) * (360 / 108);
    const result = calculateKundliMatching(groomMoon, brideMoon);
    assert.deepEqual(result.gunas.map(g => g.maxPoints), maxima);
    const raw = result.gunas.reduce((sum, g) => {
      assert.ok(g.obtainedPoints >= 0 && g.obtainedPoints <= g.maxPoints);
      assert.equal(g.effectivePoints, g.obtainedPoints);
      return sum + g.obtainedPoints;
    }, 0);
    assert.equal(raw, result.totalPointsObtained);
    assert.equal(result.maxPossiblePoints, 36);
    assert.equal(result.effectivePointsWithParihara, raw);
    assert.equal(result.pariharaPointsAdded, 0);
    const exceptions = result.gunas.filter(g => g.hasDoshaParihara);
    if (exceptions.length) combinedExceptions++;
    else noException++;
    for (const koota of result.gunas) {
      if (koota.name !== 'Gana' && koota.name !== 'Bhakoot' && koota.name !== 'Nadi') continue;
      const name = koota.name;
      if (koota.obtainedPoints === 0) zeroRaw[name]++;
      if (koota.hasDoshaParihara) {
        reasons[name]++;
        assert.equal(koota.obtainedPoints, 0);
      }
    }
    minScore = Math.min(minScore, raw);
    maxScore = Math.max(maxScore, raw);
    combinations++;
  }
}
assert.equal(combinations, 11_664);

const cellSummary = summarizeEditionCellAudit();
const secondaryCells = cellSummary.reduce((sum, row) => sum + row.total, 0);
const transcribedDifferences = cellSummary.reduce((sum, row) => sum + row.differing, 0);
assert.equal(secondaryCells, 2_160);
const result = {
  date: '2026-11-07',
  project: 'ज्योतिषाचार्य गणेश बहुगुणा',
  theoreticalMaximum: maxima.reduce((a, b) => a + b, 0),
  allEightKootaMaxima: maxima,
  testedMoonPadaPairs: combinations,
  rangeOfRaw36Scores: [minScore, maxScore],
  withAtLeastOneClassicalException: combinedExceptions,
  withoutExceptions: noException,
  rawZeroCounts: zeroRaw,
  exceptionCounts: reasons,
  classicalPariharaAddsGunaPoints: false,
  secondarySourceTableCellsCompared: secondaryCells,
  secondarySourceDifferencesVsApp: transcribedDifferences,
  confirmedTextualSources: [
    { source: 'मुहूर्तचिन्तामणि विवाह प्रकरण', verses: '6.21–24', scope: '8 कूट, 1–8 भार; तारा और वश्य का श्लोक-आधार', url: 'https://vedicpupil.in/library/books/muhurta-chintamani/chapter-6' },
    { source: 'मुहूर्तचिन्तामणि विवाह प्रकरण', verses: '6.25–34, 6.36', scope: 'योनि/गण/नाड़ी के वर्ग, ग्रह मैत्री, भकूट; परिहार', url: 'https://vedicpupil.in/library/books/muhurta-chintamani/chapter-6' },
    { source: 'नेमीचन्द्र शास्त्री, भारतीय ज्योतिष, नवम संस्करण 1981', pages: '460–465', scope: 'कुछ प्रत्यक्ष पठनीय उदाहरण, भकूट दूरी और नाड़ी वर्ग', url: 'https://jainqq.org/pagetext/Bharatiya_Jyotish/002676/482' }
  ],
  sourceRegister: MATCHING_EDITION_REFERENCE_MATRIX.map(r => ({
    koota: r.koota, maximum: r.maxPoints, verses: r.originalVerses,
    evidenceStatus: r.sourceStatus, remainingLimit: r.unverifiedHindi
  })),
  notes: [
    '11,664 सॉफ्टवेयर-सम्पूर्ण परीक्षण, शास्त्रीय अंक-सारणियों की सभी मूल कोशिकाओं का प्रत्यक्ष छवि-प्रमाण नहीं है।',
    'वश्य 5×5 और योनि 14×14 का मूल मुद्रित अंकवार सत्यापन शेष है।',
    'लिखित परिहार नियम मूल 36-अंकीय सारणी का स्कोर नहीं बढ़ाते।',
    'पारंपरिक ज्योतिषीय परिणाम अनुभवजन्य वैवाहिक या चिकित्सकीय भविष्यवाणी का प्रमाण नहीं हैं।'
  ]
};

const auditDir = path.resolve('audit');
fs.mkdirSync(auditDir, { recursive: true });
fs.writeFileSync(path.join(auditDir, 'ashtakoota36-rule-verification-2026-11-07.json'), JSON.stringify(result, null, 2) + '\n');
const lines = [
  '# अष्टकूट 36 गुण — स्वतंत्र गणना एवं शास्त्रीय परिहार परीक्षण',
  '',
  '**परियोजना:** ज्योतिषाचार्य गणेश बहुगुणा  ',
  '**तिथि:** 7 नवंबर 2026',
  '',
  '## वास्तविक परीक्षण',
  '',
  `- 8 कूटों के अधिकतम अंक: ${maxima.join(' + ')} = **36**।`,
  `- ${combinations.toLocaleString('en-IN')} वर–कन्या नक्षत्र-चरण जोड़ियों पर अंक-योग, प्रत्येक कूट की सीमा और शून्य परिहार-अंक की जाँच।`,
  `- परीक्षित मूल गुणों की सीमा: ${minScore} से ${maxScore} / 36।`,
  `- कम-से-कम एक शास्त्रीय परिहार वाले परीक्षण: **${combinedExceptions}**, शेष: **${noException}**।`,
  `- 0 मूल अंक के साथ गण-दोष ${zeroRaw.Gana}, भकूट-दोष ${zeroRaw.Bhakoot}, नाड़ी-दोष ${zeroRaw.Nadi} संयोजन।`,
  `- गण-दोष परिहार ${reasons.Gana}, भकूट-दोष परिहार ${reasons.Bhakoot}, नाड़ी-दोष परिहार ${reasons.Nadi} संयोजन।`,
  '- श्लोक 6.24 पर सभी **27×27 तारा** दिशात्मक जोड़ियाँ, 6.31 पर **12×12 राशि** दूरी, 6.34 पर **27 नाड़ी** वर्ग, तथा 6.32/33/36 पर विशिष्ट अपवाद स्वतंत्र regression परीक्षणों में हैं।',
  '',
  '## पुष्टि और सीमाएँ',
  '',
  '| कूट | अधिकतम | स्रोत श्लोक | पाठ / संख्यात्मक प्रमाण की स्थिति |',
  '|---|---:|---|---|',
  ...MATCHING_EDITION_REFERENCE_MATRIX.map(r => `| ${r.hindiName} | ${r.maxPoints} | ${r.originalVerses} | ${r.sourceStatus} |`),
  '',
  '- **सुधार 1:** मूल 0/7 भकूट या 0/8 नाड़ी अंक को परिहार से कृत्रिम रूप से 7/8 नहीं बनाया जाता। PDF तथा स्क्रीन पर मूल योग समान है।',
  '- **सुधार 2:** 6.32 की मित्रता को एकतरफा Friend/Neutral के बराबर नहीं माना; नाड़ी/नक्षत्र शुद्धि आवश्यक है।',
  '- **सुधार 3:** गण-दोष में 6.33 के अनुसार चन्द्र नवांश स्वामियों की मित्रता जाँची जाती है।',
  '- **सुधार 4:** नाड़ी परिहार का सही संदर्भ **6.36** है; **6.35** अक्षर-समूह का पाठ है।',
  `- पिछले अंकवार ऑडिट में दो स्रोत-लिप्यंतरणों की **${secondaryCells}** कोशिकाएँ तुलना की गईं; **${transcribedDifferences}** अंतर प्राथमिक चित्र में स्वतंत्र रूप से अपुष्ट हैं।`,
  '- **मुख्य सीमा:** वश्य और योनि की पूर्ण मूल अंक-सारणियों के अस्पष्ट स्कैन को देखकर कोई एक संस्करण अभी प्राथमिक गणना-सारणी नहीं चुना गया है।',
  '',
  '## मूल शास्त्रीय पाठ के स्वतंत्र लिंक',
  '',
  '- [मुहूर्तचिन्तामणि विवाहप्रकरण, श्लोक 6.21–36 (संस्कृत पाठ)](https://vedicpupil.in/library/books/muhurta-chintamani/chapter-6)',
  '- [मुहूर्तचिन्तामणि 6.32 — भकूट परिहार](https://vedicpupil.in/library/books/muhurta-chintamani/chapter-6/verse-32)',
  '- [भारतीय ज्योतिष, 1981 — गण/भकूट और नाड़ी के मूल-पाठ पृष्ठ](https://jainqq.org/pagetext/Bharatiya_Jyotish/002676/482)',
  '- [मूल मुद्रित अंक-पृष्ठ के अवशेष-कार्य की सूची](PRIMARY_PAGE_VERIFICATION_REGISTER_2026-11-07_HI.md)',
  '',
  '**वैज्ञानिक सीमा:** पारंपरिक अष्टकूट प्रणाली का सॉफ्टवेयर-परीक्षण विवाह की भविष्यवाणी का अनुभवजन्य सत्यापन नहीं है।',
  ''
];
fs.writeFileSync(path.join(auditDir, 'ASHTAKOOTA_36_RULE_VERIFICATION_2026-11-07_HI.md'), lines.join('\n'));
console.log(`कूट 8, जोड़ियाँ ${combinations}, परिहार ${combinedExceptions}, स्रोत-अंतर ${transcribedDifferences}`);
