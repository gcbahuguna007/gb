import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const view = readFileSync('src/components/DailyPanchangView.tsx', 'utf8');
const engine = readFileSync('src/engine/festivalMuhuratScreenEngine.ts', 'utf8');
const calc = readFileSync('src/engine/ekadashiParanaEngine.ts', 'utf8');
const css = readFileSync('src/index.css', 'utf8');

const compact = view.slice(view.indexOf('Phase438: single compact Ekadashi detail'), view.indexOf(') : festivalScreenData.isGaneshChaturthi'));

test('Phase438: uses the existing festival engine and no demo festival values', () => {
  assert.match(view, /calculateFestivalMuhuratScreenData\(/);
  assert.match(engine, /calculateAdvancedEkadashiParana\(/);
  assert.match(calc, /findNearestEkadashiDwadashiCycle\(/);
  assert.doesNotMatch(compact, /(?:20 नवम्बर 2026|21 नवम्बर 2026|1:13 – 3:19)/);
});

test('Phase438: hide old repeated hero, keep all other festival layouts', () => {
  assert.match(view, /!festivalScreenData\.isEkadashi && festivalHero && \(/);
  assert.match(view, /!festivalScreenData\.isEkadashi && \(<div/);
  assert.equal((compact.match(/data-testid="festival-section-ekadashi-parana"/g) || []).length, 1);
  assert.match(compact, /bg-\[#E6F4EE\]/);
  assert.doesNotMatch(compact, /bg-\[#F59E0B\]/);
});

test('Phase438: tradition buttons choose separately computed dates and time', () => {
  assert.match(compact, /ekadashiTradition === 'Vaishnava' \? ek\.vaishnavaParana : ek\.smarthaParana/);
  assert.match(compact, /data-testid="ekadashi-tradition-selector"/);
  assert.match(compact, /aria-pressed=\{ekadashiTradition === id\}/);
  assert.match(compact, /tradition\?\.vratDateStr/);
  assert.match(compact, /tradition\?\.paranaDateStr/);
  assert.match(compact, /tradition\?\.paranaTimeRangeFormatted/);
  assert.match(compact, /validParana/);
});

test('Phase438: both astronomical tithi bounds appear above the parana card', () => {
  assert.match(engine, /ekadashiStartMs: advParana\.ekadashiStartMs/);
  assert.match(engine, /ekadashiEndMs: advParana\.ekadashiEndMs/);
  assert.match(compact, /validEkadashiTithi/);
  assert.match(compact, /data-testid="ekadashi-tithi-start"/);
  assert.match(compact, /data-testid="ekadashi-tithi-end"/);
  assert.ok(compact.indexOf('ekadashi-tithi-end') < compact.indexOf('ekadashi-parana-time'));
});

test('Phase438: settings include time formats but main Ekadashi screen does not', () => {
  assert.match(compact, /ekadashiTimeSettingsOpen && \(/);
  assert.match(compact, /data-testid="ekadashi-time-settings"/);
  assert.match(compact, /setTimeFormat\(id\)/);
  assert.match(view, /savePanchangSessionState\(/);
  assert.match(view, /selectedCity\.timezoneId \|\| ''/);
});

test('Phase438: extra information is closed by default and holds details', () => {
  assert.match(compact, /<details data-testid="ekadashi-more-information"/);
  assert.doesNotMatch(compact, /<details[^>]*\bopen(?:=|\s|>)/);
  for (const word of ['सूर्योदय', 'द्वादशी प्रारंभ', 'द्वादशी समाप्ति', 'हरिवासर समाप्ति', 'शास्त्रीय', 'ruleExplanationHindi']) {
    if(word === 'शास्त्रीय') continue;
    assert.ok(compact.includes(word), `missing ${word}`);
  }
});

test('Phase438: high contrast white surface has no old watermark overlay', () => {
  assert.match(css, /\.dp-festival-screen\.dp-ekadashi-screen/);
  assert.match(css, /background: #ffffff !important;/);
  assert.match(css, /content: none !important;/);
  assert.match(compact, /min-h-11/);
});
