/** Bhrigu Nandi Nadi (BNN) — auditable sign-based relationship analysis.
 * Interpretive rules are explicitly configurable; astronomical positions come
 * from the application's existing sidereal calculation engine, not from this file.
 */
export type BNNPlanet = { id: string; hindiName?: string; longitude: number; isRetrograde?: boolean };
export type BNNRuleSet = 'rao-hierarchy' | 'equal-trine';
export type BNNRelation = { first: string; second: string; firstSign: number; secondSign: number; distance: number; category: string; weight: number; rule: string };
export type BNNResult = { ruleSet: BNNRuleSet; positions: { id: string; name: string; sign: number; degree: number; retrograde: boolean }[]; relations: BNNRelation[] };
export function normalizeLongitude(longitude: number): number {
  if (!Number.isFinite(longitude)) throw new RangeError('ग्रह देशांतर मान्य संख्या होना चाहिए');
  return ((longitude % 360) + 360) % 360;
}
export function analyzeBhriguNandiNadi(planets: BNNPlanet[], ruleSet: BNNRuleSet = 'rao-hierarchy'): BNNResult {
  if (!Array.isArray(planets) || planets.length === 0) throw new RangeError('ग्रहों की सूची आवश्यक है');
  if (ruleSet !== 'rao-hierarchy' && ruleSet !== 'equal-trine') throw new RangeError('अज्ञात BNN नियम-पद्धति');
  const ids = new Set<string>();
  const positions = planets.map(p => {
    if (!p || typeof p.id !== 'string' || !p.id.trim() || ids.has(p.id)) throw new RangeError('ग्रह पहचान अमान्य या दोहराई गई है');
    ids.add(p.id);
    const longitude = normalizeLongitude(p.longitude);
    return { id: p.id, name: p.hindiName || p.id, sign: Math.floor(longitude / 30), degree: longitude % 30, retrograde: Boolean(p.isRetrograde) };
  });
  const relations: BNNRelation[] = [];
  for (let i = 0; i < positions.length; i++) for (let j = i + 1; j < positions.length; j++) {
    const a = positions[i], b = positions[j];
    const distance = ((b.sign - a.sign + 12) % 12) + 1;
    const separation = Math.min(distance - 1, 13 - distance);
    let category = 'अन्य', weight = 0;
    if (separation === 0) { category = 'युति'; weight = 100; }
    else if (separation === 4) { category = 'त्रिकोण'; weight = ruleSet === 'rao-hierarchy' ? 75 : 100; }
    else if (separation === 6) { category = 'सप्तम'; weight = ruleSet === 'rao-hierarchy' ? 50 : 0; }
    else if (separation === 2) { category = 'तृतीय-एकादश'; weight = ruleSet === 'rao-hierarchy' ? 25 : 0; }
    else if (separation === 1) { category = 'द्वितीय-द्वादश'; weight = ruleSet === 'rao-hierarchy' ? 15 : 0; }
    if (weight) relations.push({ first: a.id, second: b.id, firstSign: a.sign, secondSign: b.sign, distance, category, weight, rule: ruleSet });
  }
  return { ruleSet, positions, relations };
}
