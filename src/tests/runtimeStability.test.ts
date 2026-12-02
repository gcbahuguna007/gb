import test from 'node:test';
import assert from 'node:assert/strict';
import { executeAstrologyWorkerTask } from '../engine/astrologyWorker.ts';
import { readPanchangTask } from '../engine/panchangTaskResource.ts';
import { calculateCompleteDailyPanchangDetail, calculateMonthlyHinduCalendar } from '../engine/hinduCalendarPanchangEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';

const city = OFFLINE_CITIES[0];

test('worker monthly task preserves calendar cells and date identity', () => {
  const args = [2026, 11, city, 'Purnimanta', '2026-11-06'] as const;
  const expected = calculateMonthlyHinduCalendar(...args);
  const actual = executeAstrologyWorkerTask({ id: 1, type: 'PANCHANG_MONTH', payload: [...args] });
  assert.deepEqual(actual, expected);
});

test('worker detail task preserves astronomical times', () => {
  const args = ['2026-11-06', city] as const;
  assert.deepEqual(
    executeAstrologyWorkerTask({ id: 2, type: 'PANCHANG_DETAIL', payload: [...args] }),
    calculateCompleteDailyPanchangDetail(...args)
  );
});

test('suspended requests deduplicate and never confuse two dates', async () => {
  const a = ['2026-11-07', city];
  const b = ['2026-11-08', city];
  let pendingA: unknown;
  let pendingAgain: unknown;
  let pendingB: unknown;
  try { readPanchangTask('PANCHANG_DETAIL', a); } catch (value) { pendingA = value; }
  try { readPanchangTask('PANCHANG_DETAIL', a); } catch (value) { pendingAgain = value; }
  try { readPanchangTask('PANCHANG_DETAIL', b); } catch (value) { pendingB = value; }
  assert.ok(pendingA instanceof Promise);
  assert.equal(pendingA, pendingAgain);
  assert.notEqual(pendingA, pendingB);
  await Promise.all([pendingA, pendingB]);
  assert.deepEqual(readPanchangTask('PANCHANG_DETAIL', a), calculateCompleteDailyPanchangDetail('2026-11-07', city));
  assert.deepEqual(readPanchangTask('PANCHANG_DETAIL', b), calculateCompleteDailyPanchangDetail('2026-11-08', city));
});
