/** Standalone release gate: NEVER reaches birth-chart data or dashaEngine. */
import { planets, cycle, durationPalas, durationParts, verifyReferenceConservation } from '../src/engine/vimshottariReference.mjs';
const errors = verifyReferenceConservation();
if (errors.length || planets.length !== 9 || cycle(0).length !== 9) {
  console.error('Phase 448 reference conservation FAILED:', errors);
  process.exitCode = 1;
} else {
  console.log('Phase 448 reference PASS: 9 mahadashas, 81 antardashas, 729 pratyantardashas.');
  console.log('Example Sun-Sun-Sun:', durationParts([0,0,0]), 'pala:', durationPalas([0,0,0]));
}
