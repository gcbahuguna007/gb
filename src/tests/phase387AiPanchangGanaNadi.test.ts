import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateVedicPlanets, calculateDailyPanchang } from '../engine/astronomy.ts';
import { calculateSankalpInstantAngas } from '../engine/liveSankalpPanchang.ts';
import { NAKSHATRA_GANA, NAKSHATRA_NADI, GANA_HINDI, NADI_HINDI } from '../engine/matchmakingEngine.ts';
import { formatKundliAiShare, getAiAvakahadaGanaNadi, type KundliSharePayload } from '../utils/kundliShareUtils.ts';

const instant = new Date('1992-10-24T05:30:00.000Z');
const chart = calculateVedicPlanets(instant, 28.6139, 77.209, 'Lahiri');
const base: KundliSharePayload = {
  personName: 'नक्षत्र जाँच', birthDateFormatted: '24/10/1992', birthTime: '11:00',
  birthPlace: 'नई दिल्ली', latitude: 28.6139, longitude: 77.209,
  timezoneOffset: 5.5, timezoneId: 'Asia/Kolkata',
  ayanamshaName: 'Lahiri', ayanamshaValueFormatted: '23.5°',
  chartLabel: 'मूल जन्मलग्न', ascendant: chart.ascendant, planets: chart.planets,
  parsedBirthDate: instant,
};

const aiPanchangSection = (txt: string) =>
  txt.split('## 2. जन्मकालिक पंचांग')[1]?.split('## 3.')[0] || '';

// Covers the complete classification table, not only a handful of samples.
test('Phase387: all 27 nakshatras use the SAME gana/nadi mapping as matchmaking', () => {
  assert.equal(NAKSHATRA_GANA.length, 27);
  assert.equal(NAKSHATRA_NADI.length, 27);
  let legacyGanaMismatches = 0;
  let legacyNadiMismatches = 0;
  for (let i = 0; i < 27; i++) {
    const { ganaHindi, nadiHindi } = getAiAvakahadaGanaNadi(i);
    assert.equal(ganaHindi, `${GANA_HINDI[NAKSHATRA_GANA[i]]} गण`, `गण: नक्षत्र ${i+1}`);
    assert.equal(nadiHindi, `${NADI_HINDI[NAKSHATRA_NADI[i]].split(' (')[0]} नाड़ी`, `नाड़ी: नक्षत्र ${i+1}`);
    if (NAKSHATRA_GANA[i] !== (['Deva','Manushya','Rakshasa'] as const)[i%3]) legacyGanaMismatches++;
    if (NAKSHATRA_NADI[i] !== (['Adi','Madhya','Antya'] as const)[i%3]) legacyNadiMismatches++;
  }
  assert.equal(legacyGanaMismatches, 15);
  assert.equal(legacyNadiMismatches, 8);
  assert.throws(() => getAiAvakahadaGanaNadi(-1), /नक्षत्र क्रमांक अमान्य/);
  assert.throws(() => getAiAvakahadaGanaNadi(27), /नक्षत्र क्रमांक अमान्य/);
});

test('Phase387: AI copy accepts DD/MM/YYYY, DD-MM-YYYY, ISO and displays all five birth-time angas', () => {
  const expected = calculateSankalpInstantAngas(instant,
    calculateDailyPanchang(instant, 28.6139, 77.209, 'Asia/Kolkata'));
  for (const birthDateFormatted of ['24/10/1992','24-10-1992','1992-10-24', '1992-10-24T11:00:00']) {
    const result = formatKundliAiShare({...base, birthDateFormatted}, instant);
    const section = aiPanchangSection(result);
    assert.match(section, /\*\*पंचांग संदर्भ:\*\* जन्मक्षण/);
    assert.match(section, /स्थानीय दिनांक: 1992-10-24/);
    assert.ok(section.includes(expected.vara.hindiName));
    assert.ok(section.includes(expected.tithi.hindiName));
    assert.ok(section.includes(expected.yoga.hindiName));
    assert.ok(section.includes(expected.karana.hindiName));
    assert.doesNotMatch(section, /गणना उपलब्ध नहीं/);
    assert.match(result, /"birthPanchang"/);
    const {ganaHindi,nadiHindi}=getAiAvakahadaGanaNadi(chart.planets.find(p=>p.id==='moon')!.nakshatraIndex);
    assert.ok(result.includes(`**गण:** ${ganaHindi} | **नाड़ी:** ${nadiHindi}`));
  }
});

test('Phase387: exact UTC instant recovers missing/invalid displayed DOB; valid date+time resolves without UTC', () => {
  for (const payload of [
    {...base, birthDateFormatted: ''},
    {...base, birthDateFormatted: 'wrong-date'},
    {...base, birthDateFormatted: '24/10/1992', parsedBirthDate: undefined},
  ]) {
    const result = formatKundliAiShare(payload, instant);
    assert.match(aiPanchangSection(result), /स्थानीय दिनांक: 1992-10-24/);
    assert.match(aiPanchangSection(result), /पंचांग संदर्भ:\*\* जन्मक्षण/);
  }
});

test('Phase387: invalid calendar dates, inconsistent birth instants and ambiguous DST fail safely', () => {
  assert.throws(() => formatKundliAiShare({ ...base, birthDateFormatted: '29/02/2023', parsedBirthDate: undefined }), /जन्मतिथि.*प्रारूप/);
  assert.throws(() => formatKundliAiShare({ ...base, birthDateFormatted: '23/10/1992' }), /जन्मतिथि.*अलग/);
  assert.throws(() => formatKundliAiShare({
    ...base, birthDateFormatted: '03/11/2024', birthTime: '01:30',
    timezoneId: 'America/New_York', timezoneOffset: -5, parsedBirthDate: undefined,
  }), /AMBIGUOUS_LOCAL_TIME/);
});
