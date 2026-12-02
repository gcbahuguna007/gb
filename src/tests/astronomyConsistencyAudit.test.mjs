import assert from 'node:assert/strict';
import {auditPlanetLongitudes} from '../engine/astronomyConsistencyAudit.ts';
const base={source:'vedic',planet:'Sun',longitude:10,frame:'SIDEREAL',epochJD:2451545};
const other={source:'kp',planet:'Sun',longitude:34,frame:'TROPICAL',ayanamshaDegrees:24,epochJD:2451545};
assert.equal(auditPlanetLongitudes([base,other]).ok,true);
assert.equal(auditPlanetLongitudes([base,{...other,longitude:35}]).problems.some(x=>x.startsWith('LONGITUDE_MISMATCH')),true);
assert.equal(auditPlanetLongitudes([base,{...other,epochJD:2451546}]).problems.some(x=>x.startsWith('EPOCH_MISMATCH')),true);
assert.equal(auditPlanetLongitudes([{...other,ayanamshaDegrees:undefined}]).problems[0],'MISSING_AYANAMSHA:0');
assert.equal(auditPlanetLongitudes([{...base,longitude:360}]).ok,false);
assert.equal(auditPlanetLongitudes([base,{...other,longitude:34.001}]).ok,true);
assert.equal(auditPlanetLongitudes([base,{...other,ayanamshaDegrees:25}]).problems.some(x=>x.startsWith('AYANAMSHA_MISMATCH')),false); // only one ayanamsha provided
assert.equal(auditPlanetLongitudes([{...base,frame:'TROPICAL',ayanamshaDegrees:24,longitude:34},other]).ok,true);
assert.throws(()=>auditPlanetLongitudes([base],-1),RangeError);
console.log('astronomyConsistencyAudit: 9 assertions passed');
