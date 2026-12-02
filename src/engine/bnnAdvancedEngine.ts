/** BNN research tools. Progression is a symbolic 12-year sign cycle, NOT ephemeris. */
import { analyzeBhriguNandiNadi, normalizeLongitude, type BNNPlanet, type BNNRuleSet } from './bhriguNandiNadiEngine.ts';
export type BNNTransit = { id: string; longitude: number; isRetrograde?: boolean };
export type BNNTransitContact = { moving: string; natal: string; category: string; weight: number; movingRetrograde: boolean };
export type BNNProgression = { cycle: number; ageStart: number; ageEnd: number; sign: number; signHindi: string };
const SIGNS = ['मेष','वृषभ','मिथुन','कर्क','सिंह','कन्या','तुला','वृश्चिक','धनु','मकर','कुम्भ','मीन'];
export const BNN_KARAKAS: Record<string, string> = { Sun:'आत्मबल, अधिकार, पिता', Moon:'मन, माता, संवेदना', Mars:'ऊर्जा, साहस, भूमि', Mercury:'बुद्धि, वाणी, व्यापार', Jupiter:'ज्ञान, गुरु, संतान', Venus:'सम्बन्ध, कला, सुख', Saturn:'कर्म, अनुशासन, विलम्ब', Rahu:'असामान्य परिवर्तन, महत्वाकांक्षा', Ketu:'विरक्ति, शोध, आध्यात्मिकता' };
const ALIASES: Record<string,string> = { surya:'Sun', chandra:'Moon', mangal:'Mars', budh:'Mercury', guru:'Jupiter', shukra:'Venus', shani:'Saturn', rahu:'Rahu', ketu:'Ketu' };
export function bnnKaraka(id: string): string { return BNN_KARAKAS[id] || BNN_KARAKAS[ALIASES[id.toLowerCase()]] || 'कारक विवरण उपलब्ध नहीं'; }
/** Twelve-year Jupiter symbolic sign progression: one natal sign per completed year. */
export function jupiterTwelveYearProgression(natalLongitude: number, ageYears: number): BNNProgression {
  if (!Number.isFinite(ageYears) || ageYears < 0 || ageYears > 150) throw new RangeError('आयु 0 से 150 वर्ष के बीच होनी चाहिए');
  const ageStart = Math.floor(ageYears);
  const cycle = Math.floor(ageStart / 12) + 1;
  const sign = (Math.floor(normalizeLongitude(natalLongitude) / 30) + ageStart % 12) % 12;
  return { cycle, ageStart, ageEnd: ageStart + 1, sign, signHindi: SIGNS[sign] };
}
/** Contacts are sign-based; weights represent interpretive priority, not probabilities. */
export function analyzeBNNTransits(natal: BNNPlanet[], transits: BNNTransit[], rules: BNNRuleSet = 'rao-hierarchy'): BNNTransitContact[] {
  const movingIds = new Set(['Saturn','Rahu','Ketu']);
  if (!Array.isArray(natal) || !natal.length) throw new RangeError('जन्म ग्रहों की सूची आवश्यक है');
  if (!Array.isArray(transits)) throw new RangeError('गोचर ग्रहों की सूची अमान्य');
  for (const p of natal) { if (!p || typeof p.id !== 'string' || !p.id.trim()) throw new RangeError('जन्म ग्रह पहचान अमान्य'); normalizeLongitude(p.longitude); }
  for (const p of transits) { if (!p || typeof p.id !== 'string') throw new RangeError('गोचर ग्रह पहचान अमान्य'); normalizeLongitude(p.longitude); }
  const out: BNNTransitContact[] = [];
  for (const moving of transits) {
    if (!moving || !movingIds.has(moving.id)) continue;
    const safeLongitude = normalizeLongitude(moving.longitude);
    for (const birth of natal) {
      const relation = analyzeBhriguNandiNadi([{id:'TRANSIT',longitude:safeLongitude},{id:'NATAL',longitude:birth.longitude}],rules).relations[0];
      if (relation) out.push({ moving:moving.id, natal:birth.id, category:relation.category, weight:relation.weight, movingRetrograde:Boolean(moving.isRetrograde) });
    }
  }
  return out.sort((a,b)=>b.weight-a.weight);
}
/** Interpretive window only; not a date prediction. */
export function bnnTimingWindow(birthUtc: Date, targetUtc: Date, natalJupiterLongitude: number) {
  if (!Number.isFinite(birthUtc.getTime()) || !Number.isFinite(targetUtc.getTime()) || targetUtc < birthUtc) throw new RangeError('गणना की तारीख जन्म तारीख से पहले नहीं हो सकती');
  const age = (targetUtc.getTime()-birthUtc.getTime())/(365.2425*86400000);
  return { ageYears:age, progression:jupiterTwelveYearProgression(natalJupiterLongitude,age), note:'यह सांकेतिक वार्षिक आयु-खण्ड है; घटना होने की निश्चित तारीख या संभावना नहीं।' };
}
