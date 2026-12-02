import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import { calculateVedicPlanets } from '../engine/astronomy.ts';
import { localTimeToUtc, utcToLocalDetails } from '../engine/timezoneEngine.ts';
import { resolveSpecialChakraChartInput } from '../engine/specialChakraInputEngine.ts';
import type { KundliTabSessionState } from '../engine/tabSessionStore.ts';
import { assembleAuthoritativePdfPayload, buildReportContentBlocks } from '../engine/pdfGeneratorEngine.ts';
import { createOmniExampleInput } from '../components/OmniEngineSynthesisView.tsx';
import { computeOmniEngineSynthesis } from '../engine/omniEngineSynthesis.ts';

const city = OFFLINE_CITIES[0];
const birthDate = '1994-03-18';
const birthTime = '07:42';

test('Special Chakra refuses fictional birth chart when no source is present', () => {
  assert.equal(resolveSpecialChakraChartInput(undefined, undefined, null), null);
  assert.equal(resolveSpecialChakraChartInput(undefined, undefined, {
    isKundliGenerated: false, selectedCity: city
  } as KundliTabSessionState), null);
  assert.equal(resolveSpecialChakraChartInput([], undefined, null), null);
  assert.equal(resolveSpecialChakraChartInput(undefined, 2, null), null);
  const component = fs.readFileSync('src/components/SpecialChakraView.tsx', 'utf8');
  assert.doesNotMatch(component, /23\.1765|75\.7885|calculateVedicPlanets\(new Date\(/);
  assert.match(component, /special-chakra-needs-birth-chart/);
});

test('Special Chakra uses current birth UTC, ayanamsha, house and Rahu settings', () => {
  const session = {
    isKundliGenerated: true,
    birthDate, birthTime, selectedCity: city,
    ayanamsha: 'Raman', houseSystem: 'Equal', nodeMode: 'True'
  } as KundliTabSessionState;
  const expectedUtc = localTimeToUtc(birthDate, birthTime, city);
  const expected = calculateVedicPlanets(expectedUtc, city.latitude, city.longitude,
    'Raman', { houseSystem: 'Equal', nodeMode: 'True' });
  const actual = resolveSpecialChakraChartInput(undefined, undefined, session);
  assert.equal(actual?.source, 'active-kundli');
  assert.equal(actual?.birthUtc, expectedUtc.toISOString());
  assert.equal(actual?.ascendantSign, expected.ascendant.signIndex);
  assert.deepEqual(actual?.planets.map(p => p.longitude), expected.planets.map(p => p.longitude));
});

test('PDF captures current instant instead of old 2026-01-01 when caller gives no reference', () => {
  const start = Date.now();
  const report = assembleAuthoritativePdfPayload({
    personName: 'परीक्षण', birthDate, birthTime, city,
    includeVargas: false, includeShadbala: false,
    includeAshtakavarga: false, includeKP: false,
    includeJaimini: true, includePanchang: false, includeMuhurat: false
  });
  assert.ok(report.generatedAtIso);
  assert.ok(new Date(report.generatedAtIso).getTime() >= start);
  assert.ok(new Date(report.generatedAtIso).getTime() <= Date.now());
  const section = buildReportContentBlocks(report).find(b => b.section === 'jaimini');
  assert.ok(section?.lines.some(x => x.includes('गोचर गुरु:')));
});

test('PDF honors explicitly chosen transit instant and changes its overlay', () => {
  const make = (generatedAtIso: string) => assembleAuthoritativePdfPayload({
    personName: 'परीक्षण', birthDate, birthTime, city, generatedAtIso,
    includeVargas: false, includeShadbala: false,
    includeAshtakavarga: false, includeKP: false,
    includeJaimini: true, includePanchang: false, includeMuhurat: false
  });
  const first = make('2000-01-01T00:00:00.000Z');
  const second = make('2040-06-01T00:00:00.000Z');
  assert.equal(first.generatedAtIso, '2000-01-01T00:00:00.000Z');
  const overlay = (p: typeof first) => buildReportContentBlocks(p)
    .find(b => b.section === 'jaimini')?.lines.find(s => s.includes('गोचर गुरु:'));
  assert.notEqual(overlay(first), overlay(second));
});

test('PDF Jaimini Chara Dasha begins from the actual birth date, not 2000', () => {
  const report = assembleAuthoritativePdfPayload({
    personName: 'दशा परीक्षण', birthDate, birthTime, city,
    includeVargas: false, includeShadbala: false,
    includeAshtakavarga: false, includeKP: false,
    includeJaimini: true, includePanchang: false, includeMuhurat: false
  });
  const expected = localTimeToUtc(birthDate, birthTime, city);
  assert.equal(report.jaimini?.charaDasha.periods[0].startDate.toISOString(), expected.toISOString());
});

test('16-engine example starts at current place-local target date, not an old static day', () => {
  const now = new Date('2026-11-07T20:30:00.000Z');
  const example = createOmniExampleInput(now);
  const local = utcToLocalDetails(now, example.city.timezoneId, example.city.timezone);
  assert.equal(example.targetDate,
    `${local.year}-${String(local.month).padStart(2, '0')}-${String(local.day).padStart(2, '0')}`);
  const view = fs.readFileSync('src/components/OmniEngineSynthesisView.tsx', 'utf8');
  assert.match(view, /omni-example-data-warning/);
  assert.match(view, /useState<OmniEngineInput \| null>\(null\)/);
});

test('Hindi name never substitutes the acharya name for Chaldean numerology', () => {
  const report = computeOmniEngineSynthesis({
    personName: 'अनामिका', gotra: '', gender: 'Female', birthDate, birthTime,
    targetDate: '2026-11-07', targetTime: '09:30', city,
    ayanamsha: 'Lahiri', calculationOptions: { houseSystem: 'WholeSign', nodeMode: 'Mean' }
  });
  assert.equal(report.numerologySummary.chaldeanCompound, null);
  assert.equal(report.numerologySummary.chaldeanRoot, null);
});
