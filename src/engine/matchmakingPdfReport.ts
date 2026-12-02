/** Consistent PDF source: the exact eight koota results already shown on screen. */
import { MATCHING_SCORE_CONVENTION_HINDI, validateMatchingScoreIntegrity, type MatchingResultWithProfiles, type ResolvedPartnerChartSummary } from './matchmakingEngine.ts';
import { MATCHING_EDITION_REFERENCE_MATRIX, MATCHING_PRIMARY_EDITIONS } from './matchmakingEditionReferences.ts';
import { EDITION_TRANSCRIPTION_SOURCES, getDisputedKootaEditionComparisons, summarizeEditionCellAudit } from './matchmakingEditionCellAudit.ts';
import { renderPersonalityCanvasPdf, type PersonalityPdfInput } from './personalityCanvasPdf.ts';
import { saveVedicUnicodePdf } from './vedicUnicodePdfEngine.ts';
import { isNativeAndroid, saveMilanPdfToAndroidDownloads } from './capacitorBridge.ts';

export interface MatchmakingPdfSnapshot {
  input: PersonalityPdfInput;
  filename: string;
  generatedAtIso: string;
}

const safe = (text: string): string => text.replace(/[\r\n]+/gu, ' ').trim();
const precision = (value: number, decimals = 2): string => Number.isFinite(value) ? value.toFixed(decimals) : 'अप्राप्त';

function partnerLines(label: string, p: ResolvedPartnerChartSummary): string[] {
  const loc = [p.latitude, p.longitude].every(Number.isFinite)
    ? `${precision(p.latitude, 4)}° / ${precision(p.longitude, 4)}°`
    : 'अप्राप्त';
  return [
    `${label}: ${safe(p.name)} | जन्म: ${p.birthDate} ${p.birthTime}`,
    `जन्म स्थान: ${safe(p.birthCityHindi)} | अक्षांश/देशांतर: ${loc}`,
    `जन्म UTC: ${p.birthUtcIso} | समय क्षेत्र: ${safe(p.timezoneId)} | अयनांश: ${p.ayanamsha}`,
    `भाव पद्धति: ${p.actualHouseSystem} | राहु: ${p.calculationSettings.nodeType} | चन्द्र राशि: ${p.moonSignHindi}`,
    `जन्म नक्षत्र: ${p.nakshatraHindi} | चरण: ${p.nakshatraPada} | चन्द्र देशांतर: ${precision(p.moonLongitude, 5)}°`,
    ...p.calculationWarnings.map(warning => `गणना चेतावनी: ${safe(warning)}`)
  ];
}

/** Pure and testable: no second astronomy or matching calculation is performed here. */
export function buildMatchmakingPdfSnapshot(
  matching: MatchingResultWithProfiles,
  generatedAtIso: string = new Date().toISOString()
): MatchmakingPdfSnapshot {
  if (!matching || matching.gunas.length !== 8 || matching.maxPossiblePoints !== 36) {
    throw new Error('PDF के लिए पूर्ण अष्टकूट परिणाम उपलब्ध नहीं हैं।');
  }
  validateMatchingScoreIntegrity(matching);
  if (!matching.groomManglik.isEvaluated || !matching.brideManglik.isEvaluated) {
    throw new Error('कुंडली मिलान PDF: वास्तविक मंगल/लग्न के बिना मांगलिक प्रमाणित रिपोर्ट नहीं बनेगी।');
  }
  if (!Number.isFinite(Date.parse(generatedAtIso))) throw new Error('अमान्य PDF निर्माण समय');
  const g = matching.groomProfile;
  const b = matching.brideProfile;
  const lines: string[] = [
    `रिपोर्ट जारी समय (UTC): ${generatedAtIso}`,
    'गणना: जन्म-विवरण आधारित अष्टकूट (36 गुण) तथा मांगलिक परीक्षण',
    `अंक-पद्धति: ${MATCHING_SCORE_CONVENTION_HINDI}`,
    '',
    '## 1. वर-वधू का जन्म विवरण',
    ...partnerLines('वर', g),
    '',
    ...partnerLines('वधू', b),
    '',
    '## 2. अष्टकूट गुणों की मूल तालिका',
    'कूट | वर | वधू | मूल प्राप्तांक / अधिकतम',
    ...matching.gunas.map(k =>
      `${k.hindiName} | ${safe(k.groomValue)} | ${safe(k.brideValue)} | ${precision(k.obtainedPoints, 1)} / ${k.maxPoints}`
    ),
    `मूल शास्त्रीय तालिका-आधारित योग: ${precision(matching.totalPointsObtained, 1)} / 36`,
    `अंक प्रतिशत: ${precision(matching.percentageScore, 0)}% | श्रेणी: ${safe(matching.compatibilityHindi)}`,
    'नियम: दोष-परिहार केवल निर्णय/व्याख्या में दर्ज हैं; मूल 36-अंकीय गुण-सारणी में अंक नहीं जोड़े जाते।',
    `परिहार से जोड़ने वाले अंक: ${precision(matching.pariharaPointsAdded, 1)} (हमेशा शून्य)।`,
    '',
    '## 3. कूट-दोष, सशर्त परिहार और निष्कर्ष',
    ...matching.gunas.map(k => `${k.hindiName}: ${safe(k.descriptionHindi)}${k.hasDoshaParihara ? ' [परिहार संकेत]' : ''}`),
    ...matching.detailedAssessmentHindi.map(s => `विश्लेषण: ${safe(s)}`),
    `निष्कर्ष: ${safe(matching.verdictHindi)}`,
    '',
    '## 4. मांगलिक परीक्षण',
    `वर: ${matching.groomManglik.isManglik ? 'लग्न से सक्रिय मांगलिक' : 'लग्न से सक्रिय मांगलिक नहीं'}; लग्न भाव ${matching.groomManglik.marsHouse}; चन्द्र से भाव ${matching.groomManglik.marsHouseFromMoon}`,
    `वधू: ${matching.brideManglik.isManglik ? 'लग्न से सक्रिय मांगलिक' : 'लग्न से सक्रिय मांगलिक नहीं'}; लग्न भाव ${matching.brideManglik.marsHouse}; चन्द्र से भाव ${matching.brideManglik.marsHouseFromMoon}`,
    `परस्पर स्थिति: ${safe(matching.manglikMatchHindi)}`,
    '',
    '## 5. सावधानियाँ एवं सुझाए गए उपाय',
    ...(matching.activeDoshasHindi.length ? matching.activeDoshasHindi.map(s => `विचारणीय: ${safe(s)}`) : ['कोई अप्रशमित कूट-दोष दर्ज नहीं।']),
    ...matching.remediesHindi.map(s => `सुझाव: ${safe(s)}`),
    '',
    '## 6. संस्करणवार शास्त्रीय प्रमाण और सीमाएँ',
    ...MATCHING_EDITION_REFERENCE_MATRIX.map(ref =>
      `${ref.hindiName} [${ref.originalVerses}] — ${ref.confirmedHindi} सीमा: ${ref.unverifiedHindi}`
    ),
    'इसी वर-वधू पर अलग संस्करणों के तुलनात्मक अंक (मुख्य योग में लागू नहीं):',
    ...getDisputedKootaEditionComparisons(g.moonLongitude, b.moonLongitude).map(c =>
      `${c.koota}: ऐप ${c.currentAppScore}; मुहूर्तचिन्तामणि-टीका लिप्यंतरण ${c.sourceTranscriptionScores['muhurta-chintamani-joshi']}; भारतीय ज्योतिष लिप्यंतरण ${c.sourceTranscriptionScores['bharatiya-jyotish-nemichandra']}.`
    ),
    'दो प्रकाशित मूल-स्कैन-संदर्भित लिप्यंतरणों से कोशिकावार तुलना (प्रत्यक्ष चित्र-पठन की पूरी पुष्टि नहीं):',
    ...summarizeEditionCellAudit().map(s =>
      `${s.edition} / ${s.koota}: ${s.matching}/${s.total} संगत; ${s.differing} अंतर (मूल प्रति से पुनः जाँच अपेक्षित)।`
    ),
    '',
    '## 7. परीक्षण-पाठ और संदर्भ',
    ...MATCHING_PRIMARY_EDITIONS.map(ref => `${ref.id}: ${ref.label} | ${ref.url}`),
    ...Object.entries(EDITION_TRANSCRIPTION_SOURCES).map(([id, ref]) =>
      `${id}: ${ref.title} | स्कैन: ${ref.scannedOriginalUrl} | लिप्यंतरण: ${ref.transcriptionUrl}`
    ),
    'स्थिति: मुद्रित 1906 पाठ की स्कैन-आधारित प्रकाशित सूची और 1907 पाठ की प्रकाशित पाठ-समीक्षा की तुलना की गई है।',
    'सीमा: सभी मुद्रित पृष्ठ/अंक-तालिकाएँ अलग-अलग प्रत्यक्ष रूप से नहीं पढ़ी गईं; जिनका प्रमाण शेष है, उन्हें प्रमाणित न मानें।',
    'सीमा: परंपरागत ज्योतिषीय मिलान वैज्ञानिक रूप से वैवाहिक जीवन, स्वास्थ्य या संतान का निश्चित पूर्वानुमान नहीं है।',
    'निर्णय: आपसी सहमति, संवाद, स्वास्थ्य-संबंधी वास्तविक जानकारी और पारिवारिक परिस्थिति भी देखें।'
  ];

  return {
    generatedAtIso,
    filename: `Kundli_Milan_${g.birthDate}_${b.birthDate}_${generatedAtIso.replace(/[^0-9]/gu, '')}.pdf`.replace(/[^a-zA-Z0-9._-]/gu, '_'),
    input: { title: `कुंडली मिलान — ${safe(g.name)} एवं ${safe(b.name)}`, lines, format: 'professional' }
  };
}

/** Generates a real offline PDF; Android uses native storage/share, Web saves a .pdf file. */
export async function exportMatchmakingPdf(matching: MatchingResultWithProfiles): Promise<{ byteLength: number; filename: string }> {
  const snapshot = buildMatchmakingPdfSnapshot(matching);
  const bytes = await renderPersonalityCanvasPdf(snapshot.input);
  if (bytes.length < 100 || new TextDecoder().decode(bytes.slice(0, 8)) !== '%PDF-1.4') {
    throw new Error('PDF निर्माण सत्यापन असफल।');
  }
  if (isNativeAndroid()) {
    await saveMilanPdfToAndroidDownloads(bytes, snapshot.filename);
  } else {
    await saveVedicUnicodePdf(bytes, snapshot.filename);
  }
  return { byteLength: bytes.length, filename: snapshot.filename };
}
