import assert from 'node:assert/strict';
import { auditPlanetLongitudes } from '../engine/astronomyConsistencyAudit.ts';
const epochJD = 2451545;
const sidereal = {source:'vedic',planet:'Moon',longitude:359.999,frame:'SIDEREAL',ayanamshaDegrees:24,epochJD};
const tropical = {source:'kp',planet:'Moon',longitude:23.999,frame:'TROPICAL',ayanamshaDegrees:24,epochJD};
assert.equal(auditPlanetLongitudes([sidereal,tropical]).ok,true,'wrap-around consistency');
assert.ok(auditPlanetLongitudes([sidereal,{...tropical,ayanamshaDegrees:25}]).problems.some(x=>x.startsWith('AYANAMSHA_MISMATCH')),'cross-engine ayanamsha mismatch');
for(const invalid of [-1,360,Infinity,NaN]) {
 assert.equal(auditPlanetLongitudes([{...sidereal,ayanamshaDegrees:invalid}]).ok,false,`sidereal ayanamsha ${invalid} must fail`);
}
assert.equal(auditPlanetLongitudes([{...sidereal,epochJD:NaN}]).ok,false);
assert.equal(auditPlanetLongitudes([sidereal,{...tropical,epochJD:epochJD+1}]).problems.some(x=>x.startsWith('EPOCH_MISMATCH')),true);
console.log('astronomy consistency hardening: 8 assertions passed');
