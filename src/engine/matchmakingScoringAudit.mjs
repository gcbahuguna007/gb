/**
 * Pure score-integrity helpers. No ephemeris, network or UI dependencies.
 * A printed-edition scoring convention is versioned and must not be silently
 * interchanged with another 36-guna chart.
 */
export const MATCHING_SCORE_CONVENTION = 'JGB-customary-5-vashya-14-yoni-v1';
export const MATCHING_SCORE_CONVENTION_HINDI =
  'अष्टकूट 36 गुण: JGB प्रचलित 5-वश्य/14-योनि तालिका, दिशात्मक गण, परिहार के अतिरिक्त अंक 0; अन्य मुद्रित संस्करणों के अंक अलग हो सकते हैं।';

/** @param {number} longitude @param {27|108} divisions */
export function getExactLongitudeSector(longitude, divisions) {
  if (!Number.isFinite(longitude) || ![27, 108].includes(divisions)) {
    throw new RangeError('नक्षत्र/चरण: अमान्य चन्द्र देशांतर या विभाजन।');
  }
  let normalized = longitude % 360;
  if (normalized < 0) normalized += 360;
  if (normalized >= 360 || Object.is(normalized, -0)) normalized = 0;
  const raw = normalized * divisions / 360;
  const nearest = Math.round(raw);
  // Normalizing e.g. 360° + 3°20′ can lose low bits in `% 360`.
  // Include input-magnitude roundoff, not a fixed astrological tolerance.
  const roundoff = 64 * Number.EPSILON * Math.max(1, Math.abs(raw), Math.abs(longitude) * divisions / 360);
  const stable = Math.abs(raw - nearest) <= roundoff ? nearest : raw;
  return Math.floor(stable) % divisions;
}

/** @param {import('./matchmakingEngine.ts').MatchingResult} result */
export function validateMatchingScoreIntegrity(result) {
  const names = ['Varna','Vashya','Tara','Yoni','Graha Maitri','Gana','Bhakoot','Nadi'];
  const maxima = [1,2,3,4,5,6,7,8];
  if (!result || result.gunas?.length !== 8 || result.maxPossiblePoints !== 36 ||
      result.scoreConvention !== MATCHING_SCORE_CONVENTION) {
    throw new RangeError('अष्टकूट: पूर्ण 36-गुण परिणाम और गणना-पद्धति सत्यापित नहीं।');
  }
  let total = 0;
  for (let i = 0; i < 8; i++) {
    const item = result.gunas[i];
    if (item.name !== names[i] || item.maxPoints !== maxima[i] ||
        !Number.isFinite(item.obtainedPoints) || item.obtainedPoints < 0 ||
        item.obtainedPoints > maxima[i] || item.obtainedPoints * 2 % 1 !== 0 ||
        item.effectivePoints !== item.obtainedPoints) {
      throw new RangeError(`अष्टकूट: ${names[i]} का प्राप्तांक अमान्य है।`);
    }
    total += item.obtainedPoints;
  }
  if (!Number.isFinite(result.totalPointsObtained) || total !== result.totalPointsObtained ||
      result.effectivePointsWithParihara !== total || result.pariharaPointsAdded !== 0 ||
      result.percentageScore !== Math.round(total / 36 * 100)) {
    throw new RangeError('अष्टकूट: आठ कूट, प्रतिशत या कुल अंक में असंगति है।');
  }
}
