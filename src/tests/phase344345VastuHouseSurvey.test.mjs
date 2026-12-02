import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SURVEY_DIRECTIONS_8, SURVEY_ZONES_16, SURVEY_LOCATION_OPTIONS,
  evaluateHouseSurvey, getSurveyDirection, readSurveyList, validateSurvey, writeSurveyList
} from '../engine/vastuHouseSurveyEngine.ts';

const emptyHouse = () => ({
  id: 'house-1', title: 'परीक्षण घर', clientName: 'टेस्ट', centerDescription: 'नक्शे का केंद्र',
  centerConfirmed: true, northVerified: true, createdAt: '2026-11-15T10:00:00.000Z',
  updatedAt: '2026-11-15T10:00:00.000Z', placements: []
});
const room = (overrides={}) => ({
  id: 'room-1', floor: 'भूतल', label: 'टॉयलेट', type: 'toilet',
  angleDeg: 0, method: 'manual_8', northReference: 'unspecified', notes: '', savedAt: '2026-11-15', ...overrides
});

test('8 directions and 16 zones are available for selecting from a floor plan', () => {
  assert.equal(SURVEY_DIRECTIONS_8.length, 8);
  assert.equal(SURVEY_ZONES_16.length, 16);
  assert.ok(SURVEY_LOCATION_OPTIONS.some(o => o.key === 'toilet'));
  assert.ok(SURVEY_LOCATION_OPTIONS.some(o => o.key === 'kitchen'));
  assert.equal(getSurveyDirection(0).code, 'N');
  assert.equal(getSurveyDirection(90).code, 'E');
});

test('a verified north toilet is traditionally flagged while a SE kitchen is favorable', () => {
  const h = emptyHouse();
  h.placements.push(room());
  h.placements.push(room({ id: 'room-2', label: 'किचन', type: 'kitchen', angleDeg: 135 }));
  const report = evaluateHouseSurvey(h);
  assert.equal(report.doshaCount, 1);
  assert.equal(report.favorableCount, 1);
  assert.equal(report.pendingCount, 0);
  assert.equal(report.isComplete, true);
  assert.equal(report.evaluations[0].classicalVerdict, 'dosha');
  assert.equal(report.evaluations[1].classicalVerdict, 'favorable');
  assert.equal(report.evaluations[0].zone16, null, '8-sector manual input must NOT imply a 16-zone measurement');
});

test('unconfirmed centre and north do not produce definitive dosha conclusion', () => {
  const h = emptyHouse(); h.centerConfirmed = false; h.northVerified = false;
  h.placements.push(room());
  const report = evaluateHouseSurvey(h);
  assert.equal(report.doshaCount, 0);
  assert.equal(report.pendingCount, 1);
  assert.equal(report.isComplete, false);
  assert.match(report.warningsHindi.join(' '), /केंद्र/);
});

test('16-zone survey gives distinct transparent classical and zone verdicts', () => {
  const h = emptyHouse();
  h.placements.push(room({ method: 'manual_16', type: 'kitchen', angleDeg: 135, label: 'रसोई' }));
  const e = evaluateHouseSurvey(h).evaluations[0];
  assert.equal(e.dir8, 'SE');
  assert.equal(e.zone16, 'SE');
  assert.equal(e.zone16Verdict, 'favorable');
  assert.ok(e.sourceHindi.includes('स्वतंत्र रूप से प्रमाणित नहीं'));
});

test('magnetic-only live heading needs true-north review even if checkboxes are set', () => {
  const h = emptyHouse();
  h.placements.push(room({ method: 'center_bearing', northReference: 'magnetic' }));
  assert.equal(evaluateHouseSurvey(h).evaluations[0].classicalVerdict, 'pending');
});

test('unsupported room type prompts review rather than invented rule', () => {
  const h = emptyHouse();
  h.placements.push(room({ type: 'main_entrance', label: 'मुख्य द्वार' }));
  assert.equal(evaluateHouseSurvey(h).evaluations[0].classicalVerdict, 'pending');
});

test('offline room records support multiple rooms and different floors', () => {
  const h = emptyHouse(); h.placements = [room(), room({id:'room-2',floor:'प्रथम तल',label:'दूसरा शौचालय'})];
  let saved = '';
  const storage = { setItem(_key, value){saved=value;}, getItem(){return saved || null;} };
  writeSurveyList(storage, 'account-scoped-key', [h]);
  const next = readSurveyList(storage, 'account-scoped-key');
  assert.equal(next.length,1); assert.equal(next[0].placements.length, 2);
  assert.equal(next[0].placements[1].floor, 'प्रथम तल');
});

test('corrupt imported angles, duplicate ids, and unsafe photos are rejected or stripped', () => {
  const h = emptyHouse(); h.placements.push(room({ angleDeg: -2 }));
  assert.equal(validateSurvey(h), null);
  h.placements[0].angleDeg = 0;
  h.placements.push(room());
  assert.equal(validateSurvey(h), null);
  h.placements.pop(); h.placements[0].photoDataUrl = 'javascript:alert(1)';
  assert.equal(validateSurvey(h).placements[0].photoDataUrl, undefined);
});

test('UI is mounted in original compass, preserving old direction sensor UI', () => {
  const compass = readFileSync(new URL('../components/DishaYantraView.tsx', import.meta.url),'utf8');
  const surveyUI = readFileSync(new URL('../components/VastuHouseSurveyView.tsx', import.meta.url),'utf8');
  assert.match(compass, /jgb-open-vastu-house-survey/);
  assert.match(compass, /headingDeg=\{hasFreshSensor && !isManualMode \? activeLiveHeading : null\}/);
  assert.match(surveyUI,/JSON बैकअप/);
  assert.match(surveyUI,/Save as PDF/);
  assert.match(surveyUI,/photoDataUrl/);
});
