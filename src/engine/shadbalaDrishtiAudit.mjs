/**
 * Exact angular graha-drishti virupas using BPHS chapter 26, verses 6–12.
 * This is graha-sphuta-drishti (degree-dependent), not whole-rashi aspects.
 * Sanskrit text/edition should remain a separately reviewable source record.
 *
 * The input is target longitude minus aspector longitude, modulo 360°.
 * Values are in virupas and never silently invent a longitude.
 */
export const SHADBALA_DRIK_METHOD = 'BPHS-26-6-12-SPHUTA-DRISHTI-V1';
export function calculateClassicalSphutaDrishti(planetId, differenceDegrees) {
  if (typeof planetId !== 'string' || !['sun','moon','mars','mercury','jupiter','venus','saturn'].includes(planetId.toLowerCase()) ||
      typeof differenceDegrees !== 'number' || !Number.isFinite(differenceDegrees)) {
    throw new RangeError('Sphuta Drishti needs a classical graha and a finite angular separation.');
  }
  const p = planetId.toLowerCase();
  const d = ((differenceDegrees % 360) + 360) % 360;
  if (d < 30 || d >= 300) return 0;

  // General aspect: BPHS 26.6–9.
  let strength = 0;
  if (d < 60) strength = (d - 30) / 2;
  else if (d < 90) strength = (d - 60) + 15;
  else if (d < 120) strength = 30 + (120 - d) / 2;
  else if (d < 150) strength = 150 - d;
  else if (d < 180) strength = 2 * (d - 150);
  else strength = (300 - d) / 2;

  // Saturn special terms: BPHS 26.9–10.
  // 1st difference segment: twice traversed; 9th: twice remaining.
  // 2nd: 60 minus half traversed; 8th: 30 plus traversed.
  if (p === 'saturn') {
    if (d >= 30 && d < 60) strength = 2 * (d - 30);
    else if (d >= 60 && d < 90) strength = 60 - (d - 60) / 2;
    else if (d >= 240 && d < 270) strength = 30 + (d - 240);
    else if (d >= 270 && d < 300) strength = 2 * (300 - d);
  }
  // Mars special terms: BPHS 26.11.
  else if (p === 'mars') {
    if (d >= 60 && d < 90) strength = 15 + 1.5 * (d - 60);
    else if (d >= 90 && d < 120) strength = 60 - (d - 90);
    else if (d >= 210 && d < 240) strength = 60 - (d - 210);
  }
  // Jupiter special terms: BPHS 26.12.
  else if (p === 'jupiter') {
    if (d >= 90 && d < 120) strength = 45 + (d - 90) / 2;
    else if (d >= 120 && d < 150) strength = 60 - 2 * (d - 120);
    else if (d >= 210 && d < 240) strength = 45 + (d - 210) / 2;
    else if (d >= 240 && d < 270) strength = 60 - 2 * (d - 240);
  }
  return Number(Math.max(0, Math.min(60, strength)).toFixed(6));
}
