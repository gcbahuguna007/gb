export interface BtrBoundarySourceSample {
  offsetSeconds: number;
  lagnaLongitudeDegrees: number;
}
export interface BtrVerifiedCuspBracket {
  leftOffsetSeconds: number;
  rightOffsetSeconds: number;
  boundaryLongitudeDegrees: number;
  divisions: number[];
  leftLongitudeDegrees: number;
  rightLongitudeDegrees: number;
  widthSeconds: 1;
}
export interface BtrAstronomicalBoundaryEvidence {
  proposedBoundaryCount: number;
  verifiedBracketCount: number;
  unresolvedBoundaryCount: number;
  suspiciousCoarseIntervals: number;
  nonMonotonicIntervalCount: number;
  astronomyProbeCount: number;
  additionalScoringCandidates: number;
  budgetTruncated: boolean;
  allProposedBoundariesBracketed: boolean;
  convention: 'astronomy-engine-observed-sidereal-ascendant-integer-utc-second-brackets';
}
export function bracketBtrVargaBoundaries(params: {
  coarseCandidates: BtrBoundarySourceSample[];
  uncertaintySeconds: number;
  getLongitudeAtOffset: (offsetSeconds: number) => number;
  maxAstronomyProbes?: number;
  maxBoundaryCandidates?: number;
}): {
  candidateOffsets: number[];
  roots: BtrVerifiedCuspBracket[];
  evidence: BtrAstronomicalBoundaryEvidence;
};
