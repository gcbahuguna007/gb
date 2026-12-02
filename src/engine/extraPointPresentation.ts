/** Phase460: one defensive, presentation-only gate for the five extra bodies.
 * Never mutates source positions or appends bodies to classical report.planets.
 */
import { EXTRA_BODY_REGISTRY, isVisibleExtraBody, type ExtraBodyVisibility, type ExtraBodyId } from './extraBodyVisibility.ts';
import type { LagnaExtrasPoint } from './lagnaExtrasEngine.ts';

const SIGNS_HI = Object.freeze(['मेष','वृषभ','मिथुन','कर्क','सिंह','कन्या','तुला','वृश्चिक','धनु','मकर','कुंभ','मीन']);
const SHORT = Object.freeze({ uranus: 'अरु', neptune: 'वरु', pluto: 'यम', gulika: 'गुलि', mandi: 'मां' });

/** Reject unavailable, wrong-group, duplicate or inconsistent positional evidence. */
export function selectVerifiedPdfExtraPoints(
  items: readonly LagnaExtrasPoint[], visibility: ExtraBodyVisibility
): LagnaExtrasPoint[] {
  const seen = new Set<string>();
  const selected: LagnaExtrasPoint[] = [];
  for (const point of items) {
    if (!point || typeof point.id !== 'string' || !isVisibleExtraBody(point.id, visibility) || seen.has(point.id)) continue;
    const expectedGroup = EXTRA_BODY_REGISTRY[point.id].group === 'planet' ? 'outer' : 'upagraha';
    if (point.extraGroup !== expectedGroup || !Number.isFinite(point.longitude) || point.longitude < 0 || point.longitude >= 360 ||
      !Number.isInteger(point.signIndex) || point.signIndex !== Math.floor(point.longitude / 30) ||
      point.signHindiName !== SIGNS_HI[point.signIndex] ||
      !Number.isFinite(point.degreeInSign) || Math.abs(point.degreeInSign - (point.longitude % 30)) > 0.001 ||
      typeof point.degFormatted !== 'string' || point.degFormatted.trim().length === 0 ||
      typeof point.calculationBasisHindi !== 'string' || point.calculationBasisHindi.trim().length === 0) continue;
    const id = point.id as ExtraBodyId;
    seen.add(id);
    selected.push({ ...point, hindiName: EXTRA_BODY_REGISTRY[id].hindi,
      name: EXTRA_BODY_REGISTRY[id].english, customChartLabel: SHORT[id] });
  }
  return selected;
}

/** Draw verified extra labels only on the D1 chart, never on D9/Chandra or computation input. */
export function overlayVerifiedExtrasOnD1<T extends {division: number; ascendantSignIndex: number; housePlanets: Record<number, string[]>}>(
  chart: T, points: readonly LagnaExtrasPoint[]
): T {
  if (chart.division !== 1 || !Number.isInteger(chart.ascendantSignIndex) ||
      chart.ascendantSignIndex < 0 || chart.ascendantSignIndex > 11 || points.length === 0) return chart;
  const housePlanets: Record<number, string[]> = {};
  for (let h = 1; h <= 12; h++) housePlanets[h] = [...(chart.housePlanets[h] || [])];
  for (const point of points) {
    const house = ((point.signIndex - chart.ascendantSignIndex + 12) % 12) + 1;
    housePlanets[house].push(point.customChartLabel || point.hindiName);
  }
  return { ...chart, housePlanets };
}
