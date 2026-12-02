import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DOB_VALIDATION_ERROR_MESSAGE,
  formatIsoToDdMmYyyy,
  parseDdMmYyyyToIso,
  validateDateOfBirthDdMmYyyy,
  maskDateOfBirthInput,
  normalizeStoredBirthDateToIso
} from '../engine/dateOfBirthEngine.ts';
import { localTimeToUtc, utcToLocalDetails } from '../engine/timezoneEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';

describe('Date of Birth (जन्म तारीख) Validation, Masking & Timezone-Safe Conversion', () => {
  it('1, 2, 3 & 14. validates all required valid and invalid DD/MM/YYYY test cases', () => {
    // Required valid cases
    const v1 = validateDateOfBirthDdMmYyyy('21/09/1997');
    assert.equal(v1.isValid, true);
    assert.equal(v1.isoDate, '1997-09-21');
    assert.equal(v1.formattedDdMmYyyy, '21/09/1997');
    assert.equal(v1.errorMessage, null);

    const v2 = validateDateOfBirthDdMmYyyy('01/01/2000');
    assert.equal(v2.isValid, true);
    assert.equal(v2.isoDate, '2000-01-01');
    assert.equal(v2.formattedDdMmYyyy, '01/01/2000');

    const v3 = validateDateOfBirthDdMmYyyy('29/02/2024'); // Leap year 2024
    assert.equal(v3.isValid, true);
    assert.equal(v3.isoDate, '2024-02-29');
    assert.equal(v3.formattedDdMmYyyy, '29/02/2024');

    // Required invalid & incomplete cases
    const invalidCases = [
      '29/02/2023', // non-leap year Feb 29
      '32/01/1997', // day > 31
      '00/09/1997', // day < 01
      '31/04/1997', // April has 30 days
      '31/09/1997', // September has 30 days
      '21/13/1997', // month > 12
      '21/00/1997', // month < 01
      '21/09197',   // screenshot bug: missing second slash & incomplete year
      '1/9/1997',   // single-digit day & month
      '21/9/97',    // single-digit month & 2-digit year
      '21/09/199',  // incomplete 3-digit year
      '21/09/',     // incomplete date
      '21/09',      // incomplete date
      '21',         // incomplete date
      '',           // empty
      '1997-09-21'  // raw ISO instead of DD/MM/YYYY in display validator
    ];

    for (const badInput of invalidCases) {
      const res = validateDateOfBirthDdMmYyyy(badInput);
      assert.equal(
        res.isValid,
        false,
        `Expected "${badInput}" to be rejected as invalid`
      );
      assert.equal(
        parseDdMmYyyyToIso(badInput),
        null,
        `parseDdMmYyyyToIso("${badInput}") must return null`
      );
      assert.ok(
        res.errorMessage && res.errorMessage.includes(DOB_VALIDATION_ERROR_MESSAGE),
        `Error message for "${badInput}" must include "${DOB_VALIDATION_ERROR_MESSAGE}", got: ${res.errorMessage}`
      );
    }
  });

  it('4. automatically formats "21091997" into "21/09/1997" both when typed character-by-character and when pasted', () => {
    // 1. Pasted or typed all at once
    const pasted = maskDateOfBirthInput('21091997', '');
    assert.equal(pasted.value, '21/09/1997');
    assert.equal(pasted.cursor, 10);

    // 2. Typed character-by-character sequentially (reproducing the exact user keystroke sequence)
    const digits = '21091997';
    let currentDisplay = '';
    const history: string[] = [];

    for (const ch of digits) {
      const rawNext = currentDisplay + ch;
      const masked = maskDateOfBirthInput(rawNext, currentDisplay, rawNext.length);
      currentDisplay = masked.value;
      history.push(currentDisplay);
    }

    assert.deepEqual(history, [
      '2',
      '21',
      '21/0',
      '21/09',
      '21/09/1',
      '21/09/19',
      '21/09/199',
      '21/09/1997'
    ]);
    assert.equal(currentDisplay, '21/09/1997');
    assert.equal(parseDdMmYyyyToIso(currentDisplay), '1997-09-21');
  });

  it('5, 6 & 7. formats native date picker selections to DD/MM/YYYY, preserves existing date values on in-place edits, and tracks cursor accurately', () => {
    // Date picker selection ("YYYY-MM-DD" -> "DD/MM/YYYY")
    assert.equal(formatIsoToDdMmYyyy('1997-09-21'), '21/09/1997');
    assert.equal(formatIsoToDdMmYyyy('2000-01-01'), '01/01/2000');
    assert.equal(formatIsoToDdMmYyyy('2024-02-29'), '29/02/2024');

    const fromIsoPicker = maskDateOfBirthInput('1997-09-21', '15/08/1985');
    assert.equal(fromIsoPicker.value, '21/09/1997');

    // In-place edit: user has "15/08/1985", deletes '5' -> "1/08/1985", then types '2' at index 2 -> "12/08/1985"
    const afterDeleteDayDigit = maskDateOfBirthInput('1/08/1985', '15/08/1985', 1);
    assert.equal(afterDeleteDayDigit.value, '1/08/1985');
    assert.equal(afterDeleteDayDigit.cursor, 1);

    const afterInsertDayDigit = maskDateOfBirthInput('12/08/1985', '1/08/1985', 2);
    assert.equal(afterInsertDayDigit.value, '12/08/1985');
    assert.equal(afterInsertDayDigit.cursor, 2);
    assert.equal(parseDdMmYyyyToIso(afterInsertDayDigit.value), '1985-08-12');

    // Smooth Backspace across auto-inserted slashes
    const backFromYearFirstDigit = maskDateOfBirthInput('21/09/', '21/09/1', 6);
    assert.equal(backFromYearFirstDigit.value, '21/09');

    const backFromMonthFirstDigit = maskDateOfBirthInput('21/', '21/0', 3);
    assert.equal(backFromMonthFirstDigit.value, '21');
  });

  it('11. converts DD/MM/YYYY to YYYY-MM-DD and UTC without any +/- 1 day timezone shift across midnight and global timezones', () => {
    const testDates = [
      { ddmmyyyy: '21/09/1997', expectedIso: '1997-09-21' },
      { ddmmyyyy: '01/01/2000', expectedIso: '2000-01-01' },
      { ddmmyyyy: '29/02/2024', expectedIso: '2024-02-29' },
      { ddmmyyyy: '31/12/1985', expectedIso: '1985-12-31' }
    ];

    const delhi = OFFLINE_CITIES[0];
    const times = ['00:00', '00:05', '06:30', '23:55'];

    for (const td of testDates) {
      const iso = parseDdMmYyyyToIso(td.ddmmyyyy)!;
      assert.equal(iso, td.expectedIso);
      assert.equal(formatIsoToDdMmYyyy(iso), td.ddmmyyyy);
      assert.equal(normalizeStoredBirthDateToIso(td.ddmmyyyy), td.expectedIso);
      assert.equal(normalizeStoredBirthDateToIso(td.expectedIso), td.expectedIso);

      for (const t of times) {
        const utc = localTimeToUtc(iso, t, delhi);
        const localBack = utcToLocalDetails(utc, delhi.timezoneId, delhi.timezone);
        assert.equal(
          localBack.formattedDate,
          td.expectedIso,
          `Local date must remain ${td.expectedIso} at time ${t} without +/- 1 day shift`
        );
      }
    }
  });
});
