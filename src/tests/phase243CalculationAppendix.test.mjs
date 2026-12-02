import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildVimshottariAppendix, VIMSHOTTARI_APPENDIX_PAGE_COUNT } from '../engine/vimshottariAppendix.mjs';

const syntheticDasha = (firstAntarCount = 9) => Array.from({ length: 9 }, (_, m) => ({
  lord: `M${m}`, hindiLord: `महा${m + 1}`, startFormatted: `m${m}start`, endFormatted: `m${m}end`,
  subPeriods: Array.from({ length: m === 0 ? firstAntarCount : 9 }, (_, a) => ({
    lord: `A${a}`, hindiLord: `अन्तर${a + 1}`, startFormatted: `m${m}a${a}start`, endFormatted: `m${m}a${a}end`,
    subPeriods: Array.from({ length: m === 0 && a === 0 ? 5 : 9 }, (_, p) => ({
      hindiLord: `प्रत्यन्तर${p + 1}`, startFormatted: `${m}-${a}-${p}begin`, endFormatted: `${m}-${a}-${p}end`
    }))
  }))
}));

test('extended appendix has exactly 27 nonempty sequential pages after the 18 core pages', () => {
  assert.equal(VIMSHOTTARI_APPENDIX_PAGE_COUNT, 27);
  for (const firstAntarCount of [1, 2, 5, 9]) {
    const src = syntheticDasha(firstAntarCount);
    const appendix = buildVimshottariAppendix(src);
    assert.equal(appendix.ready, true);
    assert.equal(appendix.pages.length, 27);
    assert.deepEqual(appendix.pages.map(p => p.number), Array.from({length:27}, (_, i)=>i + 19));
    assert.ok(appendix.pages.every(p => p.entries.length >= 2 && p.entries.length <= 3));
    const flat = appendix.pages.flatMap(p => p.entries);
    assert.equal(flat.length, 72 + firstAntarCount);
    assert.deepEqual(flat.map(e => e.sequence), Array.from({length:flat.length}, (_,i)=>i+1));
    assert.equal(new Set(flat.map(e => `${e.mahaIndex}-${e.antar.startFormatted}`)).size, flat.length);
    assert.equal(appendix.mahadashas.length, 9);
    assert.equal(appendix.mahadashas.reduce((sum,g)=>sum+g.antarCount,0),flat.length);
    assert.equal(appendix.pratyantarCount, 5 + 9*(flat.length-1));
    assert.equal(src[0].subPeriods.length, firstAntarCount); // no input mutation or padding
  }
});

test('missing/incomplete saved hierarchies fail closed; do not print fake 46 pages', () => {
  assert.equal(buildVimshottariAppendix(undefined).ready, false);
  assert.equal(buildVimshottariAppendix([]).ready, false);
  for (const mutation of [
    d => d.pop(),
    d => d[3].subPeriods.pop(),
    d => d[4].subPeriods[1].subPeriods = [],
    d => d[5].subPeriods[4].endFormatted = '',
    d => d[0].subPeriods = [],
  ]) {
    const data = syntheticDasha(); mutation(data);
    const appendix = buildVimshottariAppendix(data);
    assert.equal(appendix.ready,false);
    assert.equal(appendix.pages.length,0);
    assert.ok(appendix.reason.length > 0);
  }
});

test('18/46 UI, native print and summary use computed records and never revive old predictive templates', () => {
  const studio = readFileSync('src/components/AdminPDFStudio.tsx','utf8');
  const preview = readFileSync('src/components/Kundli46PageDocument.tsx','utf8');
  const java = readFileSync('android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/NativePdfPrintPlugin.java','utf8');
  const bridge = readFileSync('src/engine/capacitorBridge.ts','utf8');
  assert.match(studio,/activeTotalPages = extendedMode && dashaAppendix\.ready \? 46 : 18/);
  assert.match(studio,/disabled=\{!dashaAppendix\.ready\}/);
  assert.match(studio,/length !== activeTotalPages/);
  assert.match(studio,/Array\.from\(\{ length: activeTotalPages \}/);
  assert.match(studio,/Save as PDF/);
  assert.match(preview,/appendix\.pages\[pageNumber - 19\]/);
  assert.match(preview,/pageNumber === 46/);
  assert.match(preview,/antar\.subPeriods \|\| \[\]/);
  assert.doesNotMatch(preview,/रत्न धारण विधि|साढ़ेसाती के उपाय|जीवन रत्न/);
  assert.match(java,/response\.put\("printSource", "web-preview"\)/);
  assert.match(bridge,/result\.printSource !== 'web-preview'/);
});
