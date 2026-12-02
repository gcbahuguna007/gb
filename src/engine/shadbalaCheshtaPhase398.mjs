/**
 * Phase398: separate BPHS Cheshta-Kendra mathematics from unverified study values.
 * This helper never manufactures a mean graha or a seeghrocha from elongation.
 * A numeric study estimate is NOT an ephemeris-verified Shadbala component.
 */
import { evaluateCheshtaKendraFromText } from './shadbalaTextualAuditPhase301.mjs';

const TARA = new Set(['mars', 'mercury', 'jupiter', 'venus', 'saturn']);
const finite = x => typeof x === 'number' && Number.isFinite(x);
const normalized = value => ((value % 360) + 360) % 360;
const shortestArc = (a, b) => {
  const d = Math.abs(normalized(a) - normalized(b));
  return Math.min(d, 360 - d);
};
const round2 = x => Math.round((x + Number.EPSILON) * 100) / 100;

/**
 * A source-confirmed mean/seeghrocha input pair can be *numerically* evaluated,
 * but this helper does not certify either the source edition or the ephemeris.
 * Without the pair, retain an explicitly non-certified study estimate to
 * preserve existing report totals; no study value is marked SOURCE_VERIFIED.
 */
export function evaluateCheshtaMotionEvidence({
  planetId, trueLongitude, sunLongitude, measuredSpeed,
  isRetrograde, meanDailyMotion, meanLongitude, seeghrochaLongitude
} = {}) {
  const id = String(planetId ?? '').toLowerCase();
  if (!TARA.has(id)) throw new RangeError('Cheshta motion requires one of the five Tara grahas.');
  if (!finite(trueLongitude) || !finite(sunLongitude))
    throw new RangeError('Cheshta requires finite natal planet and Sun longitudes.');
  if (!finite(measuredSpeed))
    throw new RangeError(`Cheshta requires measured natal speed for ${id}.`);
  if (typeof isRetrograde !== 'boolean')
    throw new RangeError(`Cheshta requires an explicit retrograde indicator for ${id}.`);
  if (!finite(meanDailyMotion) || meanDailyMotion <= 0)
    throw new RangeError(`Cheshta needs positive reference motion for ${id}.`);
  // Small speeds may round to 0 at the precision stored in the natal chart.
  // A significant disagreement means data from different timestamps/frames.
  if (Math.abs(measuredSpeed) > 0.00001 && isRetrograde !== (measuredSpeed < 0))
    throw new RangeError(`Cheshta speed/retrograde contradiction for ${id}.`);

  const hasMean = meanLongitude !== undefined && meanLongitude !== null;
  const hasSeeghrocha = seeghrochaLongitude !== undefined && seeghrochaLongitude !== null;
  if (hasMean !== hasSeeghrocha)
    throw new RangeError('Cheshta-Kendra needs both mean longitude and seeghrocha; partial inputs cannot fall back to a proxy.');

  if (hasMean && hasSeeghrocha) {
    if (!finite(meanLongitude) || !finite(seeghrochaLongitude))
      throw new RangeError('Cheshta-Kendra mean and seeghrocha must be finite.');
    const sourceResult = evaluateCheshtaKendraFromText({
      meanLongitude, trueLongitude, seeghrochaLongitude
    });
    if (sourceResult.virupas === null)
      throw new RangeError(`Cheshta-Kendra inputs are ambiguous: ${sourceResult.missingInputs.join(', ')}.`);
    return {
      virupas: sourceResult.virupas,
      method: 'BPHS_27_24_25_INPUTS',
      methodSourceStatus: 'NUMERICALLY_EVALUATED_SOURCE_REVIEW',
      isStudyEstimate: false,
      sourceVerified: false,
      details: sourceResult
    };
  }

  // Classical gati values here are review-only: the 8-state classification
  // cannot be fully derived from one timestamp and a solar angular distance.
  // Critically, a stationary planet MUST NOT receive 60 merely because the
  // retrograde boolean was measured immediately before a speed-zero rounding.
  const relativeSpeed = Math.abs(measuredSpeed) / meanDailyMotion;
  if (relativeSpeed < 0.02) {
    return {virupas: 15, method: 'UNVERIFIED_GATI_VIKALA',
      methodSourceStatus: 'INSUFFICIENT_SOURCE_INPUT', isStudyEstimate: true,
      sourceVerified: false, details: {relativeSpeed}};
  }
  if (measuredSpeed < 0) {
    return {virupas: 60, method: 'UNVERIFIED_GATI_VAKRA',
      methodSourceStatus: 'INSUFFICIENT_SOURCE_INPUT', isStudyEstimate: true,
      sourceVerified: false, details: {relativeSpeed}};
  }
  const elongation = shortestArc(trueLongitude, sunLongitude);
  const proxyVirupas = Math.max(5, Math.min(58,
    elongation / 3 + Math.max(-10, Math.min(10, (1 - relativeSpeed) * 12))));
  return {virupas: round2(proxyVirupas), method: 'UNVERIFIED_SPEED_ELONGATION_PROXY',
    methodSourceStatus: 'INSUFFICIENT_SOURCE_INPUT', isStudyEstimate: true,
    sourceVerified: false, details: {relativeSpeed, elongation}};
}

export const CHESHTA_METHOD_HINDI = Object.freeze({
  BPHS_27_18_LUMINARY: 'सूर्य/चंद्र: आयन/पक्ष बल (मूल अंक की स्रोत समीक्षा शेष)',
  BPHS_27_24_25_INPUTS: 'माध्य–स्फुट–शीघ्रोच्च आधारित गणित (खगोलीय इनपुट प्रमाण शेष)',
  UNVERIFIED_GATI_VIKALA: 'स्थिरगति के निकट: 15 विरूपा, अध्ययन-मात्र',
  UNVERIFIED_GATI_VAKRA: 'वक्री गति: 60 विरूपा, अध्ययन-मात्र',
  UNVERIFIED_SPEED_ELONGATION_PROXY: 'गति और सूर्य-अंतराल पर आधारित अनुमान, अध्ययन-मात्र'
});
