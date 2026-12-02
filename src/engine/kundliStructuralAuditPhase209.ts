/** Geometry-only consistency audit. It does not certify prediction or ephemeris accuracy. */
import type { PlanetPosition, HouseCusp } from './astronomy.ts';

export interface KundliGeometryAuditInput {
  planets: readonly PlanetPosition[];
  ascendant: HouseCusp;
  houses: readonly HouseCusp[];
}

const inLongitudeRange = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value < 360;

const angularDistance = (a: number, b: number): number => {
  const raw = ((a - b) % 360 + 360) % 360;
  return Math.min(raw, 360 - raw);
};

/** Fail visibly if internal sign/house/longitude data disagree. */
export function auditKundliStructuralGeometry(input: KundliGeometryAuditInput): string[] {
  const problems: string[] = [];
  const checkSign = (label: string, longitude: number, signIndex: number) => {
    if (!inLongitudeRange(longitude)) {
      problems.push(`${label}: देशान्तर अमान्य है`);
      return;
    }
    if (!Number.isInteger(signIndex) || signIndex !== Math.floor(longitude / 30)) {
      problems.push(`${label}: राशि और वास्तविक अंश आपस में मेल नहीं खाते`);
    }
  };

  checkSign('लग्न', input.ascendant.longitude, input.ascendant.signIndex);
  if (input.houses.length !== 12 || new Set(input.houses.map(house => house.houseNumber)).size !== 12) {
    problems.push('भाव-मध्य सूची में 12 अलग-अलग भाव उपलब्ध नहीं हैं');
  }
  for (const house of input.houses) {
    if (!Number.isInteger(house.houseNumber) || house.houseNumber < 1 || house.houseNumber > 12) {
      problems.push('भाव संख्या 1–12 की सीमा से बाहर है');
      continue;
    }
    checkSign(`भाव ${house.houseNumber}`, house.longitude, house.signIndex);
  }

  const names = new Set<string>();
  for (const planet of input.planets) {
    if (names.has(planet.id)) problems.push(`${planet.id}: ग्रह दो बार दर्ज है`);
    names.add(planet.id);
    checkSign(planet.hindiName || planet.id, planet.longitude, planet.signIndex);
    if (!Number.isInteger(planet.house) || planet.house < 1 || planet.house > 12) {
      problems.push(`${planet.hindiName || planet.id}: भाव संख्या अमान्य है`);
    }
    if (!Number.isFinite(planet.degreeInSign) || planet.degreeInSign < 0 || planet.degreeInSign >= 30 ||
        (inLongitudeRange(planet.longitude) &&
        angularDistance(planet.degreeInSign, planet.longitude % 30) > 0.05)) {
      problems.push(`${planet.hindiName || planet.id}: राशि-अंश और देशान्तर में अंतर है`);
    }
  }
  for (const planetId of ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu']) {
    if (!names.has(planetId)) problems.push(`${planetId}: अपेक्षित नवग्रह सूची में नहीं है`);
  }
  const rahu = input.planets.find(planet => planet.id === 'rahu');
  const ketu = input.planets.find(planet => planet.id === 'ketu');
  if (rahu && ketu && inLongitudeRange(rahu.longitude) && inLongitudeRange(ketu.longitude) &&
      Math.abs(angularDistance(rahu.longitude, ketu.longitude) - 180) > 0.1) {
    problems.push('राहु–केतु की विपरीत स्थिति की आंतरिक जाँच असफल है');
  }
  return [...new Set(problems)];
}
