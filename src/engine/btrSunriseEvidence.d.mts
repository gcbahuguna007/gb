export interface BtrSunriseEvidence {
  sunriseReferenceUtcMs: number;
  elapsedSeconds: number;
  minutesFromSunrise: number;
  beforeSunrise: boolean;
  convention: 'geometric-solar-centre-no-refraction';
}
export interface BtrAstronomicalTimestamps {
  hinduSunriseMs?: number | null;
  previousHinduSunriseMs?: number | null;
  hinduSunriseObserved?: boolean;
  previousHinduSunriseObserved?: boolean;
}
export declare function resolveBtrCandidateSunrise(input: {
  candidateUtcMs: number;
  astronomicalTimestamps?: BtrAstronomicalTimestamps;
}): BtrSunriseEvidence;
export declare function generateBtrCandidateOffsets(uncertaintySeconds: number, stepSeconds: number): number[];
