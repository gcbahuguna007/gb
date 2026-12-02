export type BtrAyanamshaMode = 'Lahiri' | 'Raman' | 'KP' | 'KP_Old' | 'KP_New';
export interface BtrAyanamshaReading {
  mode: BtrAyanamshaMode;
  meanAyanamshaDegrees: number;
  ascendantDegrees: number;
  shiftArcsecondsFromSelected: number;
  d1Sector: number;
  d9Sector: number;
  d60Sector: number;
  differsD1: boolean;
  differsD9: boolean;
  differsD60: boolean;
}
export interface BtrAyanamshaSensitivityEvidence {
  selectedMode: 'Lahiri' | 'Raman' | 'KP';
  instantUtc: string;
  birthYearUtc: number;
  withinSwissFitRange1600To2100: boolean;
  selectedSiderealAscendantDegrees: number;
  selectedMeanAyanamshaDegrees: number;
  readings: BtrAyanamshaReading[];
  kpCompatibilityVsSwissOldArcseconds: number;
  kpCompatibilityVsSwissNewArcseconds: number;
  comparisonScope: 'same-tropical-ascendant-alternate-mean-ayanamsha-projection-not-independent-app-runtime';
}
export function buildBtrAyanamshaSensitivity(params: {
  selectedMode: 'Lahiri' | 'Raman' | 'KP';
  selectedSiderealAscendantDegrees: number;
  meanAyanamshaByMode: Record<BtrAyanamshaMode, number>;
  birthYearUtc: number;
  instantUtc: string;
}): BtrAyanamshaSensitivityEvidence;
