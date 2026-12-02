import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseOfflineBirthText, parseOfflineCoupleBirthText, resolveOfflineBirthPlace } from '../engine/offlineBirthTextParser.ts';
import { getUnambiguousPasteCity, getSingleBirthQuickFill, getCoupleBirthQuickFill } from '../engine/birthPasteQuickFill.ts';
const read = f => readFileSync(new URL(`../components/${f}`,import.meta.url),'utf8');
const single = 'नाम: राहुल शर्मा\nलिंग: पुरुष\nजन्मतिथि: 15/12/1998\nजन्मसमय: 12:00 AM\nजन्मस्थान: समाना, पंजाब';
const couple = 'वर विवरण:\nरोहित शर्मा\n14/05/1996\n07:30 AM\nउज्जैन\n\nवधू विवरण:\nअंकिता बहुगुणा\n22/09/1998\n02:45 PM\nदेहरादून';
test('Phase422 single: one click can fill valid details and exact Samana Punjab without opening city picker', () => {
 const result = getSingleBirthQuickFill(parseOfflineBirthText(single));
 assert.ok(result);
 assert.equal(result.name,'राहुल शर्मा');
 assert.equal(result.city.name,'Samana');
 assert.equal(result.city.state,'Punjab');
 assert.equal(result.date,'1998-12-15');
 assert.equal(result.time,'00:00');
 assert.equal(result.gender,'पुरुष');
});
test('Phase422 couple: one click fills two explicitly labeled persons with their OWN exact cities', () => {
 const result = getCoupleBirthQuickFill(parseOfflineCoupleBirthText(couple));
 assert.ok(result);
 assert.equal(result.groom.name,'रोहित शर्मा');
 assert.equal(result.groom.city.name,'Ujjain');
 assert.equal(result.bride.city.name,'Dehradun');
 assert.notEqual(result.groom.city.locationId,result.bride.city.locationId);
});
test('Phase422: never silently choose default city for state-only, country-only, unknown or ambiguous place',()=>{
 for(const raw of ['पंजाब','भारत','Unknown Mystery City','Hamirpur']){
  const res = resolveOfflineBirthPlace(raw);
  assert.equal(getUnambiguousPasteCity(res),null,raw);
 }
 assert.equal(getSingleBirthQuickFill(parseOfflineBirthText(single.replace('समाना, पंजाब','पंजाब'))),null);
});
test('Phase422: repeated same-name settlements with distinct coordinates in same state require manual disambiguation',()=>{
 const city = getUnambiguousPasteCity(resolveOfflineBirthPlace('समाना, पंजाब'));
 assert.ok(city);
 const second={...city,locationId:'OTHER-DISTRICT-ID', latitude:city.latitude+0.5, district:'Other'};
 assert.equal(getUnambiguousPasteCity({status:'exact_city',rawPlace:city.name,matchedCity:city,candidateCities:[city,second]}),null);
});
test('Phase422: bad calendar, time, or guessed gender never auto-fill single Kundli',()=>{
 assert.equal(getSingleBirthQuickFill(parseOfflineBirthText(single.replace('15/12/1998','31/02/1998'))),null);
 assert.equal(getSingleBirthQuickFill(parseOfflineBirthText(single.replace('12:00 AM','25:61'))),null);
 assert.equal(getSingleBirthQuickFill(parseOfflineBirthText(single.replace('लिंग: पुरुष\n',''))),null);
});
test('Phase422: unlabeled or incomplete couple cannot auto-fill just because two persons were identified',()=>{
 const unlabeled=couple.replace('वर विवरण:','').replace('वधू विवरण:','');
 assert.equal(getCoupleBirthQuickFill(parseOfflineCoupleBirthText(unlabeled)),null);
 assert.equal(getCoupleBirthQuickFill(parseOfflineCoupleBirthText(couple.replace('14/05/1996','31/02/1996'))),null);
 assert.equal(getCoupleBirthQuickFill(parseOfflineCoupleBirthText(couple.replace('उज्जैन','पंजाब'))),null);
});
test('Phase422 UI: one-click path invokes parent form on verified parser, but keeps manual fallback',()=>{
 const one=read('OfflineBirthPaste.tsx');
 const both=read('OfflineCoupleBirthPaste.tsx');
 assert.match(one,/const quickFill = getSingleBirthQuickFill\(fresh\);[\s\S]*?onApply\(quickFill\);[\s\S]*?setOpen\(false\)/);
 assert.match(both,/const quickFill = getCoupleBirthQuickFill\(res\);[\s\S]*?onApplyCouple\(quickFill\);[\s\S]*?setIsOpen\(false\)/);
 assert.match(one,/disabled=\{!name\.trim\(\).*?validateMatchmakingBirthDetails/s);
 assert.match(both,/const isPreviewCurrent = parsedResult !== null/);
 assert.match(both,/const canAutoFillBoth = Boolean\(/);
 assert.match(both,/const handleSourceTextChange = \(nextText: string\)/);
 assert.match(both,/data-testid="couple-birth-clipboard-auto-btn"/);
 assert.match(both,/handleParseAndPreview\(pasted\)/);
 assert.match(both,/if \(request !== clipboardRequestRef\.current\) return/);
});
