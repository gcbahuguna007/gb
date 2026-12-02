import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  parse24HourTimeTo12Hour,
  format12HourTo24Hour,
  getClockHandAngle,
  resolveDialPointerToValue
} from '../utils/analogClockTimeUtils.ts';
import { autoSaveMatchmakingCoupleKundlis } from '../components/KundliMatchmakingView.tsx';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import { getSavedKundlis } from '../engine/kundliStorageEngine.ts';

test('AnalogClockTimePicker Utils: accurately converts between 24-hour and 12-hour AM/PM formats', () => {
  assert.deepEqual(parse24HourTimeTo12Hour('00:00'), { hour12: 12, minute: 0, period: 'AM' });
  assert.deepEqual(parse24HourTimeTo12Hour('00:30'), { hour12: 12, minute: 30, period: 'AM' });
  assert.deepEqual(parse24HourTimeTo12Hour('07:30'), { hour12: 7, minute: 30, period: 'AM' });
  assert.deepEqual(parse24HourTimeTo12Hour('12:00'), { hour12: 12, minute: 0, period: 'PM' });
  assert.deepEqual(parse24HourTimeTo12Hour('12:45'), { hour12: 12, minute: 45, period: 'PM' });
  assert.deepEqual(parse24HourTimeTo12Hour('14:45:00'), { hour12: 2, minute: 45, period: 'PM' });
  assert.deepEqual(parse24HourTimeTo12Hour('23:59'), { hour12: 11, minute: 59, period: 'PM' });

  assert.equal(format12HourTo24Hour(12, 0, 'AM'), '00:00');
  assert.equal(format12HourTo24Hour(7, 30, 'AM'), '07:30');
  assert.equal(format12HourTo24Hour(12, 0, 'PM'), '12:00');
  assert.equal(format12HourTo24Hour(2, 45, 'PM'), '14:45');
  assert.equal(format12HourTo24Hour(11, 59, 'PM'), '23:59');
});

test('AnalogClockTimePicker Utils: computes dial angles and resolves pointer coordinates to hour/minute', () => {
  assert.equal(getClockHandAngle('hour', 12), 0);
  assert.equal(getClockHandAngle('hour', 3), 90);
  assert.equal(getClockHandAngle('hour', 6), 180);
  assert.equal(getClockHandAngle('hour', 9), 270);

  assert.equal(getClockHandAngle('minute', 0), 0);
  assert.equal(getClockHandAngle('minute', 15), 90);
  assert.equal(getClockHandAngle('minute', 30), 180);
  assert.equal(getClockHandAngle('minute', 45), 270);

  // Pointer relative to center (100, 100)
  assert.equal(resolveDialPointerToValue('hour', 100, 20, 100, 100), 12); // top
  assert.equal(resolveDialPointerToValue('hour', 180, 100, 100, 100), 3); // right
  assert.equal(resolveDialPointerToValue('hour', 100, 180, 100, 100), 6); // bottom
  assert.equal(resolveDialPointerToValue('hour', 20, 100, 100, 100), 9); // left

  assert.equal(resolveDialPointerToValue('minute', 100, 20, 100, 100), 0); // top
  assert.equal(resolveDialPointerToValue('minute', 180, 100, 100, 100), 15); // right
  assert.equal(resolveDialPointerToValue('minute', 100, 180, 100, 100), 30); // bottom
  assert.equal(resolveDialPointerToValue('minute', 20, 100, 100, 100), 45); // left
});

test('autoSaveMatchmakingCoupleKundlis: automatically saves both Groom and Bride Kundlis', () => {
  const res = autoSaveMatchmakingCoupleKundlis({
    groomName: 'आयुष नेगी',
    groomDate: '1996-11-10',
    groomTime: '08:20',
    groomCity: OFFLINE_CITIES[4], // Dehradun
    brideName: 'प्रिया सेमवाल',
    brideDate: '1999-08-25',
    brideTime: '16:30',
    brideCity: OFFLINE_CITIES[3] // Haridwar
  });

  assert.ok(res.groomKundli, 'Groom Kundli must be saved');
  assert.ok(res.brideKundli, 'Bride Kundli must be saved');
  assert.equal(res.groomKundli.personName, 'आयुष नेगी');
  assert.equal(res.groomKundli.birthTime, '08:20');
  assert.equal(res.brideKundli.personName, 'प्रिया सेमवाल');
  assert.equal(res.brideKundli.birthTime, '16:30');

  const allSaved = getSavedKundlis();
  assert.ok(allSaved.some(k => k.id === res.groomKundli!.id));
  assert.ok(allSaved.some(k => k.id === res.brideKundli!.id));
});

test('KundliManagerView and KundliMatchmakingView integrate AnalogClockTimePicker and remove Gender from Matchmaking', () => {
  const managerSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx'),
    'utf8'
  );
  const matchmakingSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/KundliMatchmakingView.tsx'),
    'utf8'
  );

  // Clock picker present in Kundli Nirman
  assert.ok(managerSrc.includes('AnalogClockTimePicker'));
  assert.ok(managerSrc.includes('buttonTestId="kundli-tob-clock-btn"'));

  // Clock picker present in Kundli Milan for both Groom and Bride
  assert.ok(matchmakingSrc.includes('AnalogClockTimePicker'));
  assert.ok(matchmakingSrc.includes('buttonTestId="groom-tob-clock-btn"'));
  assert.ok(matchmakingSrc.includes('buttonTestId="bride-tob-clock-btn"'));

  // Gender select inputs removed from Kundli Milan Groom and Bride cards
  assert.ok(!matchmakingSrc.includes('data-testid="groom-input-gender"'));
  assert.ok(!matchmakingSrc.includes('data-testid="bride-input-gender"'));
  assert.ok(!matchmakingSrc.includes('id="groom-field-gender"'));
  assert.ok(!matchmakingSrc.includes('id="bride-field-gender"'));

  // Auto-save hooked into matchmaking
  assert.ok(matchmakingSrc.includes('autoSaveMatchmakingCoupleKundlis'));
});
