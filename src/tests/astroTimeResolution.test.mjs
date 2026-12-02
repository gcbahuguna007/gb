import assert from 'node:assert/strict';
import {resolveBirthTimeUTC} from '../engine/astroTimeResolution.ts';
const input={date:'2026-01-01',time:'12:00',latitude:30,longitude:75};
assert.equal(resolveBirthTimeUTC({...input,timezoneId:'Asia/Kolkata'}).utcISO,'2026-01-01T06:30:00.000Z');
assert.equal(resolveBirthTimeUTC({...input,utcOffset:5.5}).utcISO,'2026-01-01T06:30:00.000Z');
assert.equal(resolveBirthTimeUTC({...input,date:'2026-03-08',time:'02:30',timezoneId:'America/New_York'}).status,'NONEXISTENT_LOCAL_TIME');
const fold=resolveBirthTimeUTC({...input,date:'2026-11-01',time:'01:30',timezoneId:'America/New_York'});
assert.equal(fold.status,'AMBIGUOUS_LOCAL_TIME');assert.equal(fold.candidates.length,2);
assert.equal(resolveBirthTimeUTC({...input,date:'2026-02-30',timezoneId:'Asia/Kolkata'}).status,'INVALID_INPUT');
assert.equal(resolveBirthTimeUTC({...input}).status,'INVALID_INPUT');
console.log('6 astro time resolution assertions passed');
// Historical IANA offsets may include seconds, not only 15-minute increments.
const historical = resolveBirthTimeUTC({...input,date:'1900-01-01',time:'12:00',timezoneId:'Asia/Kolkata'});
assert.equal(historical.status,'RESOLVED');
assert.equal(historical.utcISO,'1900-01-01T06:38:50.000Z');
assert.equal(resolveBirthTimeUTC({...input,date:'2026-11-01',time:'03:30',timezoneId:'America/New_York'}).status,'RESOLVED');
console.log('2 historical/transition regression assertions passed');
