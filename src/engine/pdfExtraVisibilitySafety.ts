/**
 * Phase459: stable visibility/method snapshot for asynchronous PDF generation.
 * Presentation-only: no astronomical computation or natal-planet mutation.
 */
import { loadExtraBodyVisibility, getActiveExtraBodyVisibilityKey, type ExtraBodyVisibility } from './extraBodyVisibility.ts';
import { loadLagnaExtras } from './lagnaExtrasPreferences.ts';

export interface PdfExtraVisibilitySnapshot {
  readonly visibility: Readonly<ExtraBodyVisibility>;
  readonly sunriseMethod: string;
  readonly mandiMethod: string;
  readonly key: string;
}

export function readPdfExtraVisibilitySnapshot(): PdfExtraVisibilitySnapshot {
  const visibility = loadExtraBodyVisibility();
  const methods = loadLagnaExtras();
  const key = `${getActiveExtraBodyVisibilityKey() ?? "invalid_owner"}:${visibility.extraPlanetsVisible}:${visibility.upagrahasVisible}:${methods.sunriseMethod}:${methods.mandiMethod}`;
  return { visibility, sunriseMethod: methods.sunriseMethod, mandiMethod: methods.mandiMethod, key };
}

/**
 * Discard an output if visibility or the Gulika/Mandi calculation tradition
 * changes while its async renderer is running. Retry only once; fail closed on
 * continued changes rather than export a PDF with stale/wrong labels.
 */
export async function generateWithStablePdfExtraVisibility<T>(
  generate: (snapshot: PdfExtraVisibilitySnapshot) => Promise<T>,
  getSnapshot: () => PdfExtraVisibilitySnapshot = readPdfExtraVisibilitySnapshot
): Promise<{ value: T; snapshot: PdfExtraVisibilitySnapshot }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const snapshot = getSnapshot();
    const value = await generate(snapshot);
    if (getSnapshot().key === snapshot.key) return { value, snapshot };
  }
  throw new Error('PDF बनाते समय ग्रह/उपग्रह की दृश्यता या गणना-विधि बदली। कृपया दोबारा निर्यात करें।');
}
