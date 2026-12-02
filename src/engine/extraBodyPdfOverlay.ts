/** Phase465 PDF presentation adapter. Never inserts extras into report.planets. */
import { calculateLagnaExtras, type LagnaExtrasPoint } from './lagnaExtrasEngine.ts';
import { loadLagnaExtras } from './lagnaExtrasPreferences.ts';
import { expectedVisibleExtraBodyCount, type ExtraBodyVisibility } from './extraBodyVisibility.ts';
import { selectVerifiedPdfExtraPoints } from './extraPointPresentation.ts';
import { localTimeToUtc } from './timezoneEngine.ts';
import { isConfirmedPdfBirthCity } from './pdfBirthLocationSafety.ts';
import type { VedicPdfReportInput } from './pdfGeneratorEngine.ts';

export type PdfExtraCalculationStatus = 'disabled' | 'ready' | 'invalid-input' | 'partial' | 'failed';
export interface PdfExtraCalculationResult {
  status: PdfExtraCalculationStatus;
  points: LagnaExtrasPoint[];
  warningsHindi: string[];
}

/** Report errors without fabricating coordinates or silently treating failure as OFF. */
export function calculatePdfVisibleExtraBodiesResult(
  report: VedicPdfReportInput, visibility: ExtraBodyVisibility
): PdfExtraCalculationResult {
  const expected = expectedVisibleExtraBodyCount(visibility);
  if (!expected) return { status: 'disabled', points: [], warningsHindi: [] };
  const details = report?.birthDetails;
  if (!details || !isConfirmedPdfBirthCity(details.city) || !details.birthDate || !details.birthTime) {
    return { status: 'invalid-input', points: [], warningsHindi: [
      'जन्मस्थान, जन्मतिथि या जन्मसमय की पुष्टि नहीं हुई; अतिरिक्त ग्रहों की PDF गणना नहीं की गई।'
    ] };
  }
  try {
    const birthUtc = localTimeToUtc(details.birthDate, details.birthTime, details.city);
    if (!(birthUtc instanceof Date) || !Number.isFinite(birthUtc.getTime())) {
      return { status: 'invalid-input', points: [], warningsHindi: [
        'जन्मतिथि/समय से मान्य UTC समय नहीं मिला; अतिरिक्त ग्रहों की PDF गणना रोकी गई।'
      ] };
    }
    const methods = loadLagnaExtras();
    const computed = calculateLagnaExtras({
      birthUtc, latitude: details.city.latitude, longitude: details.city.longitude,
      timezoneId: details.city.timezoneId, utcOffsetHours: details.city.timezone,
      ayanamsha: details.ayanamsha, ascendant: details.ascendant,
      natalPlanets: report.planets,
      preferences: { ...methods, enabled: true,
        outerPlanets: visibility.extraPlanetsVisible, upagrahas: visibility.upagrahasVisible }
    });
    const points = selectVerifiedPdfExtraPoints(computed.points, visibility);
    const warningsHindi = [...computed.warningsHindi];
    if (points.length !== expected) warningsHindi.push(
      `चुने गए ${expected} अतिरिक्त बिंदुओं में केवल ${points.length} की प्रमाणित स्थिति मिली। PDF में अनुमानित स्थिति नहीं जोड़ी जाएगी।`
    );
    return { status: points.length === expected ? 'ready' : 'partial', points, warningsHindi };
  } catch (error) {
    // Reason is visible but stack traces, storage paths or personal data are not exposed.
    const reason = error instanceof Error && error.message.trim()
      ? error.message.trim().slice(0, 180) : 'गणना इंजन उपलब्ध नहीं है';
    return { status: 'failed', points: [], warningsHindi: [
      `अतिरिक्त ग्रह/उपग्रह की PDF गणना असफल: ${reason}`
    ] };
  }
}

/** Compatibility for existing presentation callers; use detailed result for export safety. */
export function calculatePdfVisibleExtraBodies(report: VedicPdfReportInput, visibility: ExtraBodyVisibility): LagnaExtrasPoint[] {
  return calculatePdfVisibleExtraBodiesResult(report, visibility).points;
}

/** A requested but unavailable body must never silently vanish from a saved PDF. */
export function assertCompletePdfExtraBodies(
  points: readonly LagnaExtrasPoint[], visibility: ExtraBodyVisibility, warningsHindi: readonly string[] = []
): void {
  const expected = expectedVisibleExtraBodyCount(visibility);
  if (points.length === expected) return;
  const explanation = warningsHindi.find(text => typeof text === 'string' && text.trim())
    ?? 'संबंधित गणना उपलब्ध नहीं है';
  throw new Error(`PDF में अतिरिक्त ग्रह/उपग्रह अपूर्ण (${points.length}/${expected}): ${explanation}`);
}
