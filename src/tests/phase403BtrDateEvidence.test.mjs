import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveBtrEventDateEvidence, resolveStableBtrDashaAtEvent } from '../engine/btrEventDateEvidence.ts';

const segment = (lord, a, b, subs) => ({ lord, hindiLord: lord, startDate: new Date(a), endDate: new Date(b), subPeriods: subs });
const dasha = [segment('Maha', '2010-01-01T00:00:00Z', '2035-01-01T00:00:00Z', [
  segment('AntarA', '2010-01-01T00:00:00Z', '2022-01-01T00:00:00Z', [
    segment('P1', '2010-01-01T00:00:00Z', '2019-01-01T00:00:00Z'),
    segment('P2', '2019-01-01T00:00:00Z', '2022-01-01T00:00:00Z')
  ]),
  segment('AntarB', '2022-01-01T00:00:00Z', '2035-01-01T00:00:00Z')
])];

test('Phase403 year-only never silently becomes June 15 or any instant', () => {
  const r = resolveBtrEventDateEvidence({ approxYear: 2017 });
  assert.equal(r.status, 'partial');
  assert.ok(!('utcStart' in r));
  assert.equal(resolveStableBtrDashaAtEvent(dasha, { approxYear: 2017 }).status, 'partial');
});
test('Phase403 month-only never silently becomes day 15 or midday', () => {
  const r = resolveBtrEventDateEvidence({ approxYear: 2017, month: 6 });
  assert.equal(r.status, 'partial');
  assert.ok(!('utcStart' in r));
});
test('Phase403 invalid missing month with day is rejected', () => {
  assert.equal(resolveBtrEventDateEvidence({ approxYear: 2017, day: 20 }).status, 'invalid');
});
test('Phase403 leap-year day is real, non-leap February 29 is rejected', () => {
  assert.equal(resolveBtrEventDateEvidence({ approxYear: 2024, month: 2, day: 29 }).status, 'exact_day');
  assert.equal(resolveBtrEventDateEvidence({ approxYear: 2023, month: 2, day: 29 }).status, 'invalid');
  assert.equal(resolveBtrEventDateEvidence({ approxYear: 2024, month: 4, day: 31 }).status, 'invalid');
});
test('Phase403 invalid year/month/day including fractional and zero fail closed', () => {
  for (const e of [
    { approxYear: 2017.5 }, { approxYear: 0 }, { approxYear: 2017, month: 0 },
    { approxYear: 2017, month: 13 }, { approxYear: 2017, month: 7, day: 0 },
    { approxYear: 2017, month: 7, day: 32 }, { approxYear: 2017, month: 7, day: 2.5 }
  ]) assert.equal(resolveBtrEventDateEvidence(e).status, 'invalid');
});
test('Phase403 supplied exact day represents worldwide UTC envelope, not a fabricated noon', () => {
  const r = resolveBtrEventDateEvidence({ approxYear: 2017, month: 6, day: 20 });
  assert.equal(r.status, 'exact_day');
  assert.equal(r.utcStart.toISOString(), '2017-06-19T10:00:00.000Z');
  assert.equal(r.utcEndExclusive.toISOString(), '2017-06-21T12:00:00.000Z');
});
test('Phase403 stable dasha across unknown-timezone envelope is eligible', () => {
  const r = resolveStableBtrDashaAtEvent(dasha, { approxYear: 2017, month: 6, day: 20 });
  assert.equal(r.status, 'stable');
  assert.equal(r.maha.lord, 'Maha');
  assert.equal(r.antar?.lord, 'AntarA');
  assert.equal(r.pratyantar?.lord, 'P1');
});
test('Phase403 exact day near dasha boundary is not assigned a guessed dasa', () => {
  const r = resolveStableBtrDashaAtEvent(dasha, { approxYear: 2019, month: 1, day: 1 });
  assert.equal(r.status, 'boundary');
});
test('Phase403 no dasha covering entire day must not be scored', () => {
  const r = resolveStableBtrDashaAtEvent(dasha, { approxYear: 2040, month: 1, day: 1 });
  assert.equal(r.status, 'unavailable');
});
test('Phase403 inclusive-looking endDate is treated as exclusive', () => {
  const periods = [segment('A','2020-01-01T00:00:00Z','2020-07-02T00:00:00Z'), segment('B','2020-07-02T00:00:00Z','2030-01-01T00:00:00Z')];
  assert.equal(resolveStableBtrDashaAtEvent(periods, { approxYear: 2020, month: 7, day: 1 }).status, 'boundary');
});
test('Phase403 output unaffected by notes and no event time invented', () => {
  const r = resolveBtrEventDateEvidence({ approxYear: 2016, month: 9, day: 2 });
  assert.equal(r.status, 'exact_day');
  assert.equal(r.label, '2016-09-02');
  assert.ok(!('eventTime' in r));
});

test('Phase403 missing subperiods cannot create a high-certainty event match', () => {
  const mahaOnly = [segment('MahaOnly', '2010-01-01T00:00:00Z','2035-01-01T00:00:00Z')];
  assert.equal(resolveStableBtrDashaAtEvent(mahaOnly, { approxYear: 2017, month: 6, day: 20 }).status, 'unavailable');
});
