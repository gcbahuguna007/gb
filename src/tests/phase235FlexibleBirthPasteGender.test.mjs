import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseOfflineBirthText, suggestGenderFromName, toAsciiDigits } from '../engine/offlineBirthTextParser.ts';

const expectedDate = '1997-12-15';
const expectedTime = '14:30';
const labeledPermutations = [
  'जन्मतिथि: १५/१२/१९९७\nजन्मसमय: दोपहर २:३०\nनाम: प्रीति शर्मा\nजन्मस्थान: दिल्ली',
  'Birth Time: 02:30 PM\nBirth Place: Delhi\nName: Preeti Sharma\nDOB: 15/12/1997',
  'Name: Preeti Sharma\nTime: 14:30\nDOB: 15/12/1997\nPlace: Delhi',
  'Place: Delhi, Name: Preeti Sharma, DOB: 15/12/1997, Time: 14:30',
  'DOB: 15/12/1997 Name: Preeti Sharma Time: 14:30 Place: Delhi',
  'जन्मस्थान: दिल्ली\nनाम: प्रीति शर्मा\nजन्म समय: दोपहर २:३०\nजन्म तारीख: १५/१२/१९९७'
];

for (const [i, input] of labeledPermutations.entries()) {
  test(`Phase235: labeled field order permutation ${i + 1}`, () => {
    const p = parseOfflineBirthText(input);
    assert.equal(p.date, expectedDate);
    assert.equal(p.time, expectedTime);
    assert.equal(p.name, i === 0 || i === 5 ? 'प्रीति शर्मा' : 'Preeti Sharma');
    assert.equal(p.place, i === 0 || i === 5 ? 'दिल्ली' : 'Delhi');
    assert.equal(p.placeResolution?.status, 'exact_city');
    assert.equal(p.gender, 'स्त्री');
    assert.equal(p.genderSource, 'name_suggestion');
    assert.equal(/[०-९]/.test(p.dateDisplay ?? ''), false);
  });
}

test('Phase235: value after label on next line, with bullets and nonstandard ordering', () => {
  const p = parseOfflineBirthText('• Birth Time:\n2:30 pm\n1. Birth Place:\nDelhi\n2. DOB:\n१५/१२/१९९७\n• Name:\nRahul Sharma');
  assert.equal(p.date, expectedDate);
  assert.equal(p.time, expectedTime);
  assert.equal(p.name, 'Rahul Sharma');
  assert.equal(p.place, 'Delhi');
  assert.equal(p.gender, 'पुरुष');
});

test('Phase235: arbitrary order with unlabeled values is still classified', () => {
  const p = parseOfflineBirthText('15/12/1997\n14:30\nUttarkashi\nPreeti Sharma');
  assert.equal(p.date, expectedDate);
  assert.equal(p.time, expectedTime);
  assert.equal(p.name, 'Preeti Sharma');
  assert.equal(p.placeResolution?.status, 'exact_city');
});

test('Phase235: explicit female gender wins even when name has a male-coded association', () => {
  const p = parseOfflineBirthText('Gender: Female, Name: Rahul, DOB: 15/12/1997, Time: 14:30, Place: Delhi');
  assert.equal(p.gender, 'स्त्री');
  assert.equal(p.genderSource, 'explicit');
  assert.equal(p.name, 'Rahul');
});

test('Phase235: explicit male, female, other in Hindi and English', () => {
  for (const [label, want] of [['लिंग: पुरुष','पुरुष'],['Sex: F','स्त्री'],['Gender: other','अन्य'],['लिंग: महिला','स्त्री'],['Gender: M','पुरुष']]) {
    const p = parseOfflineBirthText(`Name: Rahul\nDOB: 15/12/1997\nTime: 14:30\nPlace: Delhi\n${label}`);
    assert.equal(p.gender, want, label);
    assert.equal(p.genderSource, 'explicit');
  }
});

test('Phase235: unknown/ambiguous names never silently choose gender', () => {
  for (const name of ['Suman', 'किरण', 'Aman', 'Alex', 'UnknownName99']) {
    const p = parseOfflineBirthText(`Name: ${name}\nDOB: 15/12/1997\nTime: 14:30\nPlace: Delhi`);
    assert.equal(p.gender, undefined, name);
    assert.equal(p.genderSource, 'unknown', name);
  }
});

test('Phase235: conflicting explicit gender labels are left unselected', () => {
  const p = parseOfflineBirthText('Name: Preeti\nDOB: 15/12/1997\nTime: 14:30\nPlace: Delhi\nGender: Male\nलिंग: स्त्री');
  assert.equal(p.gender, undefined);
  assert.equal(p.genderSource, 'unknown');
  assert.match(p.warnings.join(' '), /लिंग/);
});

test('Phase235: names in Hindi and English suggest only, never claim certainty', () => {
  for (const [name, want] of [['Rahul Sharma','पुरुष'],['राहुल शर्मा','पुरुष'],['Preeti Rani','स्त्री'],['प्रीति रानी','स्त्री']]) {
    assert.deepEqual(suggestGenderFromName(name), { gender: want, source: 'name_suggestion' });
  }
  assert.deepEqual(suggestGenderFromName('Suman Kaur'), { source: 'unknown' });
});

test('Phase235: ASCII-only digits in parsed dates, times and age-like text', () => {
  assert.equal(toAsciiDigits('१९ सितम्बर १९९९ / ੧੯ / ۱۹ / ١٩ / １９'), '19 सितम्बर 1999 / 19 / 19 / 19 / 19');
  const p = parseOfflineBirthText('नाम: प्रीति\nDOB: १५-१२-१९९७\nTime: १४:३०\nजन्मस्थान: दिल्ली');
  assert.equal(p.date, '1997-12-15');
  assert.equal(p.dateDisplay, '15/12/1997');
  assert.equal(p.time, '14:30');
});

test('Phase235: unknown location does not cause guessed birth city and gender is not applied without confirmation', () => {
  const p = parseOfflineBirthText('Birth Place: Punjab, Name: Preeti, Time: 14:30, DOB: 15/12/1997');
  assert.equal(p.placeResolution?.status, 'state_only');
  assert.equal(p.placeResolution?.matchedCity, undefined);
  assert.equal(p.gender, 'स्त्री');
});

test('Phase235: UI applies user-confirmed gender with original kundli data only at confirmation', () => {
  const ui = fs.readFileSync(new URL('../components/OfflineBirthPaste.tsx', import.meta.url), 'utf8');
  const manager = fs.readFileSync(new URL('../components/KundliManagerView.tsx', import.meta.url), 'utf8');
  assert.match(ui, /data-testid="offline-birth-paste-gender"/);
  assert.match(ui, /नाम के आधार पर सुझाव/);
  assert.match(ui, /लिंग चुनें \(अनिवार्य\)/);
  assert.match(ui, /onApply\(\{ name: name\.trim\(\), date, time, city: selected, gender \}\)/);
  assert.match(ui, /!selected \|\| !gender/);
  assert.match(manager, /setGender\(v\.gender\)/);
  assert.match(manager, /setBirthDate\(v\.date\)/);
});

test('Phase235: Hindi/English multiline labels without punctuation', () => {
  const p = parseOfflineBirthText('जन्म समय दोपहर २:३०\nName Preeti Sharma\nजन्म तारीख १५/१२/१९९७\nजन्मस्थान दिल्ली\nGender female');
  assert.equal(p.name, 'Preeti Sharma');
  assert.equal(p.date, expectedDate);
  assert.equal(p.time, expectedTime);
  assert.equal(p.placeResolution?.status, 'exact_city');
  assert.equal(p.gender, 'स्त्री');
  assert.equal(p.genderSource, 'explicit');
});

test('Phase235: all 120 orders of the five labeled details give identical verified data', () => {
  const values = ['नाम: प्रीति शर्मा', 'जन्मतिथि: १५/१२/१९९७', 'जन्मसमय: दोपहर २:३०', 'जन्मस्थान: दिल्ली', 'लिंग: स्त्री'];
  let checked = 0;
  function visit(prefix, remaining) {
    if (remaining.length) {
      for (let i = 0; i < remaining.length; i++) {
        visit([...prefix, remaining[i]], remaining.filter((_, j) => j !== i));
      }
      return;
    }
    const p = parseOfflineBirthText(prefix.join('\n'));
    assert.equal(p.name, 'प्रीति शर्मा');
    assert.equal(p.date, expectedDate);
    assert.equal(p.time, expectedTime);
    assert.equal(p.placeResolution?.status, 'exact_city');
    assert.equal(p.gender, 'स्त्री');
    assert.equal(p.genderSource, 'explicit');
    assert.equal(p.warnings.length, 0);
    checked++;
  }
  visit([], values);
  assert.equal(checked, 120);
});
