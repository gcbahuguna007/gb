import { calculateVedicPlanets, type PlanetPosition } from './astronomy.ts';
import { localTimeToUtc } from './timezoneEngine.ts';
import type { KundliTabSessionState } from './tabSessionStore.ts';

export interface SpecialChakraChartInput {
  planets: PlanetPosition[];
  ascendantSign: number;
  source: 'provided-chart' | 'active-kundli';
  birthUtc?: string;
}

/**
 * A special chart must be tied to actual supplied or generated birth details.
 * No current-time/Ujjain/other fabricated fallback is permitted.
 */
export function resolveSpecialChakraChartInput(
  planets: PlanetPosition[] | undefined,
  ascendantSign: number | undefined,
  session: KundliTabSessionState | null
): SpecialChakraChartInput | null {
  if (planets !== undefined || ascendantSign !== undefined) {
    if (!Array.isArray(planets) || !Number.isInteger(ascendantSign) ||
        ascendantSign! < 0 || ascendantSign! > 11) return null;
    if (!planets.some(p => p.id?.toLowerCase() === 'sun') ||
        !planets.some(p => p.id?.toLowerCase() === 'moon')) return null;
    return { planets, ascendantSign: ascendantSign!, source: 'provided-chart' };
  }

  if (!session?.isKundliGenerated) return null;
  const city = session.selectedCity;
  if (!city || !session.birthDate || !session.birthTime) return null;
  const utc = localTimeToUtc(session.birthDate, session.birthTime, city);
  const calculation = calculateVedicPlanets(
    utc, city.latitude, city.longitude, session.ayanamsha,
    { houseSystem: session.houseSystem ?? 'WholeSign', nodeMode: session.nodeMode ?? 'Mean' }
  );
  return {
    planets: calculation.planets,
    ascendantSign: calculation.ascendant.signIndex,
    source: 'active-kundli',
    birthUtc: utc.toISOString()
  };
}
