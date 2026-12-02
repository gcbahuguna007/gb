/* Run after: tsc --target es2022 --module commonjs --lib es2022,dom --skipLibCheck --outDir /tmp/numerology_test src/engine/numerologyEngine.ts src/engine/numerologyAdvanced.ts src/engine/numerologyResearch.ts */
const assert=require('node:assert/strict');
const {dateProfile,phoneProfile,numberForLabel,experimentalPlanetTimeline,compareDates,reportText}=require('/tmp/numerology_test/numerologyResearch.js');
const {birthNumbers}=require('/tmp/numerology_test/numerologyEngine.js');
assert.equal(dateProfile('2025-02-29'),null);
assert.equal(dateProfile('2000-02-29').day.master,11);
assert.equal(birthNumbers('2000-02-29').lifePath,6);
assert.equal(phoneProfile('9876543210').root,9);
assert.equal(phoneProfile('123'),null);
assert.equal(numberForLabel('ABC').root,6);
assert.equal(compareDates('2000-02-29','2000-02-29').sameLifePath,true);
assert.equal(experimentalPlanetTimeline('2000-02-29',2026).filter(x=>x.active).length,1);
assert.match(reportText('2000-02-29','ABC','9876543210',2026),/अंक ग्रह-दशा/);
console.log('9 numerology assertions PASS');
