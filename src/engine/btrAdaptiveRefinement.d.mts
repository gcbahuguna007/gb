export interface BtrCoarseRefinementSample {
  offsetSeconds: number;
  score: number;
  lagnaLongitudeDegrees: number;
}
export interface BtrAdaptiveRefinementEvidence {
  coarseSampleCount: number;
  refinedSampleCount: number;
  predictedBoundaryCount: number;
  suspiciousCoarseIntervals: number;
  budgetTruncated: boolean;
  maxUncheckedSpanSeconds: number;
  oneSecondExhaustive: boolean;
  method: 'bounded-coarse-varga-cusp-and-top-score-neighbourhood';
}
export function planBtrAdaptiveRefinement(input: {
  coarseCandidates: BtrCoarseRefinementSample[];
  uncertaintySeconds: number;
  maxAdditional?: number;
}): { offsets: number[]; evidence: BtrAdaptiveRefinementEvidence };
