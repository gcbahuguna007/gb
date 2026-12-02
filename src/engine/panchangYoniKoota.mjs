/**
 * Phase430 — user-supplied Panchang page 214, Yoni-guna chakra.
 * The printed 14x14 numerical chart is transcribed for auditable comparison.
 * There are 11 unordered pairs whose forward and reverse printed values disagree.
 * They are NOT silently assigned a directional score: the previous symmetric
 * application value is retained for those 11 pairs until print verification.
 * This source is traditional astrological scoring, not scientific evidence
 * of relationship compatibility.
 */
export const PANCHANG_YONI_PRINTED_MATRIX = Object.freeze([
  [4, 2, 3, 2, 2, 3, 3, 3, 0, 1, 3, 2, 2, 1],
  [2, 4, 3, 2, 2, 3, 3, 3, 3, 1, 2, 2, 2, 0],
  [3, 3, 4, 2, 2, 3, 2, 3, 3, 1, 3, 0, 3, 1],
  [2, 2, 2, 4, 2, 2, 1, 2, 2, 2, 2, 2, 0, 2],
  [2, 2, 2, 2, 4, 1, 1, 2, 2, 1, 0, 2, 2, 1],
  [3, 3, 3, 1, 1, 4, 0, 3, 3, 2, 3, 2, 2, 1],
  [3, 3, 2, 1, 2, 0, 4, 2, 2, 2, 2, 2, 1, 2],
  [3, 2, 3, 2, 2, 2, 2, 4, 3, 0, 3, 2, 3, 1],
  [0, 3, 3, 2, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1],
  [1, 1, 1, 2, 1, 1, 2, 0, 1, 4, 2, 1, 2, 2],
  [3, 3, 3, 2, 0, 2, 2, 3, 2, 1, 4, 2, 2, 1],
  [2, 2, 0, 2, 2, 2, 2, 2, 2, 1, 2, 4, 2, 1],
  [2, 2, 2, 0, 2, 2, 1, 3, 2, 2, 2, 2, 4, 2],
  [1, 0, 1, 2, 1, 2, 2, 1, 1, 2, 1, 1, 2, 4],
].map(row => Object.freeze(row)));

function validIndex(index) {
  return Number.isInteger(index) && index >= 0 && index < 14;
}

export function isPanchangYoniPrintedPairDisputed(yoniA, yoniB) {
  if (!validIndex(yoniA) || !validIndex(yoniB)) {
    throw new RangeError('योनि चक्र: पशु-सूचक 0 से 13 होना चाहिए।');
  }
  return PANCHANG_YONI_PRINTED_MATRIX[yoniA][yoniB] !==
    PANCHANG_YONI_PRINTED_MATRIX[yoniB][yoniA];
}

export const PANCHANG_YONI_DISPUTED_PAIRS = Object.freeze(
  PANCHANG_YONI_PRINTED_MATRIX.flatMap((row, a) => row.flatMap((value, b) =>
    b > a && value !== PANCHANG_YONI_PRINTED_MATRIX[b][a] ?
      [Object.freeze({ first: a, second: b, firstToSecond: value, secondToFirst: PANCHANG_YONI_PRINTED_MATRIX[b][a] })] : []))
);

export function buildSymmetricPanchangYoniMatrix(previousMatrix) {
  if (!Array.isArray(previousMatrix) || previousMatrix.length !== 14 ||
      previousMatrix.some(row => !Array.isArray(row) || row.length !== 14 ||
        row.some(n => !Number.isInteger(n) || n < 0 || n > 4))) {
    throw new RangeError('योनि चक्र: 14×14 की पूरी 0–4 अंक-सारणी आवश्यक है।');
  }
  for (let a = 0; a < 14; a++) {
    for (let b = 0; b < 14; b++) {
      if (previousMatrix[a][b] !== previousMatrix[b][a]) {
        throw new RangeError('योनि चक्र: पुरानी आधार-सारणी सममित होनी चाहिए।');
      }
    }
  }
  return Object.freeze(previousMatrix.map((row, a) => Object.freeze(row.map((fallback, b) => {
    const printed = PANCHANG_YONI_PRINTED_MATRIX[a][b];
    const reversed = PANCHANG_YONI_PRINTED_MATRIX[b][a];
    return printed === reversed ? printed : fallback;
  }))));
}
