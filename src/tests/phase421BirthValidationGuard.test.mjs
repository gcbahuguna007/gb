import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateMatchmakingBirthDetails, validateMatchmakingBirthDate, validateMatchmakingBirthTime, validateMatchmakingBirthplace } from '../engine/matchmakingBirthValidation.ts';
import { validateKundliBirthFacts } from '../engine/kundliStorageEngine.ts';
import { findMatchedCityIndex } from '../engine/birthplaceMatchedCitySelection.ts';
import { resolveOfflineBirthPlace } from '../engine/offlineBirthTextParser.ts';

const india = { locationId:'IN-MP-UJJAIN', name:'Ujjain', hindiName:'उज्जैन', state:'Madhya Pradesh',country:'India',latitude:23.1765,longitude:75.7885,timezone:5.5,timezoneId:'Asia/Kolkata'};
const newYork = { locationId:'INTL-US-NYC',name:'New York',hindiName:'न्यूयॉर्क',state:'New York',country:'USA', latitude:40.7128,longitude:-74.006,timezone:-5,timezoneId:'America/New_York'};
const read = (file) => readFileSync(new URL(`../components/${file}`, import.meta.url),'utf8');

test('Phase421: strict date validation rejects nonexistent days, invalid months and impossible dates, accepts leap day and historical years',()=>{
  for(const v of ['2026-99-99','2026-02-29','2026-04-31','2026-00-15','abcd-01-10']) {
    assert.ok(validateMatchmakingBirthDate(v),`date ${v} must fail`);
    assert.ok(validateMatchmakingBirthDetails('वर',v,'08:30',india));
  }
  for(const v of ['2024-02-29','2000-02-29','0008-02-29']) {
    assert.equal(validateMatchmakingBirthDate(v),null);
    assert.equal(validateMatchmakingBirthDetails('वर',v,'08:30',india),null);
  }
});

test('Phase421: strict clock validation rejects invalid hours, minutes and seconds',()=>{
  for(const v of ['24:00','12:60','12:59:60','abc','7:5','12:30:30:00']) {
    assert.ok(validateMatchmakingBirthTime(v),`time ${v} must fail`);
    if (v !== '7:5') assert.equal(validateKundliBirthFacts('2000-01-01',v).valid,false,`time ${v} must fail Kundli input`);
    assert.ok(validateMatchmakingBirthDetails('वर','2000-01-01',v,india));
  }
  for(const v of ['00:00','23:59:59','7:30']) {
    assert.equal(validateMatchmakingBirthTime(v),null);
    assert.equal(validateKundliBirthFacts('2000-01-01',v).valid,true);
  }
  // Kundli's existing storage gate allows a single-digit minute; matching's gate is stricter.
  assert.equal(validateKundliBirthFacts('2000-01-01','7:5').valid,true);
});

test('Phase421: nonexistent and ambiguous DST birth instants are blocked during Auto-Fill, valid neighboring times work',()=>{
  assert.match(validateMatchmakingBirthDetails('वर','2024-03-10','02:30',newYork)||'',/NONEXISTENT|नहीं|अस्तित्व/);
  assert.match(validateMatchmakingBirthDetails('वधू','2024-11-03','01:30',newYork)||'',/AMBIGUOUS|दो बार/);
  assert.equal(validateMatchmakingBirthDetails('वर','2024-03-10','03:30',newYork),null);
  assert.equal(validateMatchmakingBirthDetails('वधू','2024-11-03','02:30',newYork),null);
});

test('Phase421: invalid birthplace coordinates/timezone never pass couple paste validation',()=>{
  for(const partial of [{latitude:91},{longitude:181},{timezoneId:''},{latitude:NaN}]) {
    const bad={...india,...partial};
    assert.ok(validateMatchmakingBirthplace(bad));
    assert.ok(validateMatchmakingBirthDetails('वर','2024-01-15','08:30',bad));
  }
});

test('Phase421: parsed matchedCity identity rather than ranked candidate index decides birthplace',()=>{
  const a={...india, locationId:'IN-A', name:'SameTown', latitude:10};
  const b={...india, locationId:'IN-B', name:'SameTown', latitude:20};
  const c={...india, locationId:'IN-C', name:'SameTown', latitude:30};
  assert.equal(findMatchedCityIndex([a,b,c],c),2);
  assert.equal(findMatchedCityIndex([a,b,c],b),1);
  assert.equal(findMatchedCityIndex([a,b,c],{...a,locationId:'IN-D'}),-1);
  assert.equal(findMatchedCityIndex([a,b,c],undefined),-1);
  assert.equal(findMatchedCityIndex([{...b,locationId:undefined}],{...b,locationId:undefined}),0);
});

test('Phase421: actual offline parser matched city must be located by identity in its ranked list',()=>{
  const res=resolveOfflineBirthPlace('उज्जैन');
  assert.equal(res.status,'exact_city');
  assert.ok(res.matchedCity);
  assert.ok(findMatchedCityIndex(res.candidateCities,res.matchedCity)>=0);
});

test('Phase433: hidden progress card does not weaken actual birth validation',()=>{
  const kundli=read('KundliManagerView.tsx');
  const matching=read('KundliMatchmakingView.tsx');
  assert.doesNotMatch(kundli, /<BirthFormProgress\b/);
  assert.doesNotMatch(matching, /<BirthFormProgress\b/);
  assert.match(kundli, /validateDateOfBirthDdMmYyyy\(masked.value\)/);
  assert.match(kundli, /if \(validation.valid === false\)/);
  assert.match(kundli, /const validation = validateKundliBirthEntry\(/);
  assert.match(matching, /validateMatchmakingBirthDetails\(groomName, groomDate, groomTime, groomCity\)/);
  assert.match(matching, /validateMatchmakingBirthDetails\(brideName, brideDate, brideTime, brideCity\)/);
  assert.match(matching, /validateConfirmedMatchmakingBirthplace\(groomPlaceSearch, groomCity, 'वर'\)/);
  assert.match(matching, /validateConfirmedMatchmakingBirthplace\(bridePlaceSearch, brideCity, 'कन्या'\)/);
});

test('Phase421: Auto-Fill validation happens both before enabling and at submission',()=>{
  const couple=read('OfflineCoupleBirthPaste.tsx');
  assert.match(couple,/const groomValidationError = selectedGroomCity[\s\S]*?validateMatchmakingBirthDetails\(groomName/);
  assert.match(couple,/const brideValidationError = selectedBrideCity[\s\S]*?validateMatchmakingBirthDetails\(brideName/);
  assert.match(couple,/if \(validateMatchmakingBirthDetails\(groomName[\s\S]*?validateMatchmakingBirthDetails\(brideName/);
  assert.match(couple,/findMatchedCityIndex\(getCandidateCities\(g\.place \|\| ''\), gRes\.matchedCity\)/);
  assert.match(couple,/findMatchedCityIndex\(getCandidateCities\(b\.place \|\| ''\), bRes\.matchedCity\)/);
  assert.doesNotMatch(couple,/matchedCity \? 0 : -1/);
  assert.match(couple,/groomValidationError && <div role="alert"/);
  assert.match(couple,/brideValidationError && <div role="alert"/);
});
