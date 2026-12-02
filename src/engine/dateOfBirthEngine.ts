/**
 * Production-Ready Date of Birth (जन्म तारीख) Formatting, Masking, Validation
 * and Timezone-Safe Conversion Engine.
 *
 * Enforces strict "DD/MM/YYYY" display and input validation across the application
 * while converting safely to canonical "YYYY-MM-DD" for astronomical and storage engines
 * without any Date/Timezone +/- 1 day drift.
 */

export const DOB_VALIDATION_ERROR_MESSAGE =
  'कृपया जन्म तारीख DD/MM/YYYY format में दर्ज करें।';

export interface DateOfBirthValidationResult {
  isValid: boolean;
  isoDate: string | null;
  formattedDdMmYyyy: string | null;
  errorMessage: string | null;
  errorCode:
    | null
    | 'EMPTY'
    | 'INCOMPLETE_OR_FORMAT'
    | 'INVALID_DAY'
    | 'INVALID_MONTH'
    | 'INVALID_YEAR'
    | 'INVALID_CALENDAR_DATE';
}

export interface MaskedDateInputResult {
  value: string;
  cursor: number;
}

/**
 * Checks whether a 4-digit year is a Gregorian leap year.
 */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Returns exact number of days in a given month (1-12) and 4-digit year.
 * Uses pure integer arithmetic so browser/device timezones never affect the result.
 */
export function getDaysInMonth(dayMonth: number, year: number): number {
  switch (dayMonth) {
    case 1:
    case 3:
    case 5:
    case 7:
    case 8:
    case 10:
    case 12:
      return 31;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    case 2:
      return isLeapYear(year) ? 29 : 28;
    default:
      return 0;
  }
}

/**
 * Safely formats a canonical ISO date ("YYYY-MM-DD") or valid "DD/MM/YYYY" string
 * into "DD/MM/YYYY" for UI display.
 * Uses pure string extraction — never `new Date()` local methods — so timezone offsets
 * can never shift the date by +/- 1 day.
 */
export function formatIsoToDdMmYyyy(
  dateInput: string,
  fallback: string = ''
): string {
  const trimmed = (dateInput || '').trim();
  if (!trimmed) return fallback;

  // Case 1: Already valid DD/MM/YYYY
  const ddmmyyyyMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (ddmmyyyyMatch) {
    const iso = parseDdMmYyyyToIso(trimmed);
    if (iso) {
      return trimmed;
    }
  }

  // Case 2: Canonical YYYY-MM-DD (or YYYY-MM-DDTHH:mm...)
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})(?:$|T|\s)/.exec(trimmed);
  if (isoMatch) {
    const [, yyyy, mm, dd] = isoMatch;
    const candidate = `${dd}/${mm}/${yyyy}`;
    if (parseDdMmYyyyToIso(candidate)) {
      return candidate;
    }
  }

  return fallback;
}

/**
 * Strictly validates a "DD/MM/YYYY" string and converts it to canonical "YYYY-MM-DD".
 * Rejects:
 * - "21/09197" (missing second slash / malformed)
 * - "1/9/1997" (single-digit day or month)
 * - "21/9/97" (single-digit month / 2-digit year)
 * - "21/09/199" (3-digit year / incomplete)
 * - "32/01/1997" (day > 31)
 * - "21/13/1997" (month > 12)
 * - "29/02/2023" (non-leap year Feb 29)
 * - "31/04/1997" (30-day month with day 31)
 */
export function parseDdMmYyyyToIso(ddmmyyyy: string): string | null {
  return validateDateOfBirthDdMmYyyy(ddmmyyyy).isoDate;
}

/**
 * Full validation of a Date of Birth string in strict "DD/MM/YYYY" format.
 */
export function validateDateOfBirthDdMmYyyy(
  rawInput: string
): DateOfBirthValidationResult {
  const cleaned = (rawInput || '').trim();

  if (!cleaned) {
    return {
      isValid: false,
      isoDate: null,
      formattedDdMmYyyy: null,
      errorMessage: DOB_VALIDATION_ERROR_MESSAGE,
      errorCode: 'EMPTY'
    };
  }

  // Must strictly match 2-digit Day, '/', 2-digit Month, '/', 4-digit Year
  const strictFormatMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(cleaned);
  if (!strictFormatMatch) {
    return {
      isValid: false,
      isoDate: null,
      formattedDdMmYyyy: null,
      errorMessage: DOB_VALIDATION_ERROR_MESSAGE,
      errorCode: 'INCOMPLETE_OR_FORMAT'
    };
  }

  const [, ddStr, mmStr, yyyyStr] = strictFormatMatch;
  const day = Number(ddStr);
  const month = Number(mmStr);
  const year = Number(yyyyStr);

  if (!Number.isInteger(year) || year < 1000 || year > 2999) {
    return {
      isValid: false,
      isoDate: null,
      formattedDdMmYyyy: null,
      errorMessage: `${DOB_VALIDATION_ERROR_MESSAGE} (वर्ष 4 अंकों का होना चाहिए, जैसे 1997)`,
      errorCode: 'INVALID_YEAR'
    };
  }

  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return {
      isValid: false,
      isoDate: null,
      formattedDdMmYyyy: null,
      errorMessage: `${DOB_VALIDATION_ERROR_MESSAGE} (माह 01 से 12 के बीच होना चाहिए)`,
      errorCode: 'INVALID_MONTH'
    };
  }

  if (!Number.isInteger(day) || day < 1 || day > 31) {
    return {
      isValid: false,
      isoDate: null,
      formattedDdMmYyyy: null,
      errorMessage: `${DOB_VALIDATION_ERROR_MESSAGE} (दिन 01 से 31 के बीच होना चाहिए)`,
      errorCode: 'INVALID_DAY'
    };
  }

  const maxDays = getDaysInMonth(month, year);
  if (day > maxDays) {
    return {
      isValid: false,
      isoDate: null,
      formattedDdMmYyyy: null,
      errorMessage: `${DOB_VALIDATION_ERROR_MESSAGE} (${mmStr}/${yyyyStr} में अधिकतम ${maxDays} दिन मान्य हैं)`,
      errorCode: 'INVALID_CALENDAR_DATE'
    };
  }

  const isoDate = `${yyyyStr}-${mmStr}-${ddStr}`;
  const formattedDdMmYyyy = `${ddStr}/${mmStr}/${yyyyStr}`;

  return {
    isValid: true,
    isoDate,
    formattedDdMmYyyy,
    errorMessage: null,
    errorCode: null
  };
}

/**
 * Automatic Date Formatting / Masking for "DD/MM/YYYY" input fields.
 *
 * Fixes the root-cause bug where typing after the first auto-inserted slash
 * ("21/0" -> "21/09197") skipped the second slash because `rawVal.includes('/')` was true.
 *
 * Behavior:
 * 1. If user types or pastes "21091997" (or types digit-by-digit: "2" -> "21" -> "21/0" ->
 *    "21/09" -> "21/09/1" -> ... -> "21/09/1997"), automatically inserts '/' after DD and MM.
 * 2. If user selects or pastes an ISO date "YYYY-MM-DD" (e.g. "1997-09-21"), converts it
 *    immediately to "21/09/1997".
 * 3. Preserves in-place edits inside an existing date (e.g., changing Day in "15/08/1985"
 *    from "15" -> "1" -> "12" keeps "/08/1985" intact without shifting month digits into day).
 * 4. Smoothly handles Backspace/Delete over slashes without trapping the cursor.
 * 5. Computes the exact cursor position (`cursor`) so mobile & desktop keyboards never jump.
 */
export function maskDateOfBirthInput(
  rawVal: string,
  prevVal: string = '',
  selectionStart?: number | null
): MaskedDateInputResult {
  const input = rawVal || '';

  // Direct ISO paste or native picker value ("YYYY-MM-DD")
  const isoPasteMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
  if (isoPasteMatch) {
    const [, yyyy, mm, dd] = isoPasteMatch;
    const formattedIso = `${dd}/${mm}/${yyyy}`;
    return { value: formattedIso, cursor: formattedIso.length };
  }

  const rawCursor =
    typeof selectionStart === 'number' && selectionStart >= 0
      ? Math.min(selectionStart, input.length)
      : input.length;

  const isDeleting = input.length < prevVal.length;

  // If the user just pressed Backspace to delete a slash from prevVal (e.g. "21/09/" -> "21/09"
  // or "15/08/1985" where a slash was removed between segments), detect if they deleted a trailing slash.
  const sanitized = input.replace(/[^0-9/]/g, '');

  // Count how many digits exist before the user's cursor in the raw input
  const prefixBeforeCursor = input.slice(0, rawCursor);
  const digitsBeforeCursor = prefixBeforeCursor.replace(/\D/g, '').length;
  const endsWithManualSlash = prefixBeforeCursor.endsWith('/');

  const rawSegments = sanitized.split('/');
  let formatted = '';

  if (rawSegments.length === 1) {
    // No slashes present: pure digit stream (e.g., "21091997" or "210")
    const digits = rawSegments[0].slice(0, 8);
    if (digits.length > 4) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
    } else if (digits.length > 2) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}`;
    } else {
      formatted = digits;
    }
  } else if (rawSegments.length === 2) {
    // 1 slash present: [seg0, seg1]
    const seg0 = rawSegments[0];
    const seg1 = rawSegments[1];

    if (seg0.length > 2) {
      // User typed extra digits into day segment or deleted first slash
      const allDigits = (seg0 + seg1).slice(0, 8);
      if (allDigits.length > 4) {
        formatted = `${allDigits.slice(0, 2)}/${allDigits.slice(2, 4)}/${allDigits.slice(4, 8)}`;
      } else if (allDigits.length > 2) {
        formatted = `${allDigits.slice(0, 2)}/${allDigits.slice(2, 4)}`;
      } else {
        formatted = allDigits;
      }
    } else if (seg1.length > 2) {
      // CRITICAL FIX: User had "21/09" and typed the 5th digit -> "21/091" (or "21/091997")
      // Split seg1 into MM (2 digits) + '/' + YYYY (up to 4 digits)
      const mm = seg1.slice(0, 2);
      const yyyy = seg1.slice(2, 6);
      formatted = `${seg0}/${mm}/${yyyy}`;
    } else {
      // seg0 has 0..2 digits, seg1 has 0..2 digits (e.g. "21/0", "21/09", "1/9")
      if (isDeleting && seg1.length === 0) {
        // Cleanly remove trailing slash when backspacing the first digit of month
        formatted = seg0;
      } else {
        formatted = `${seg0}/${seg1}`;
      }
    }
  } else {
    // 2 or more slashes present: [seg0, seg1, seg2, ...]
    const seg0 = rawSegments[0];
    const seg1 = rawSegments[1];
    const seg2 = rawSegments.slice(2).join('');

    if (seg0.length > 2 && seg1.length < 2) {
      const carry = seg0.slice(2);
      const nextSeg0 = seg0.slice(0, 2);
      const combinedSeg1 = (carry + seg1).slice(0, 2);
      const nextSeg2 = seg2.slice(0, 4);
      formatted = `${nextSeg0}/${combinedSeg1}/${nextSeg2}`;
    } else if (seg1.length > 2 && seg2.length < 4) {
      const nextSeg0 = seg0.slice(0, 2);
      const nextSeg1 = seg1.slice(0, 2);
      const carry = seg1.slice(2);
      const nextSeg2 = (carry + seg2).slice(0, 4);
      formatted = `${nextSeg0}/${nextSeg1}/${nextSeg2}`;
    } else if (isDeleting && seg2.length === 0) {
      // Cleanly remove trailing second slash when backspacing the first digit of year
      formatted = `${seg0.slice(0, 2)}/${seg1.slice(0, 2)}`;
    } else {
      const nextSeg0 = seg0.slice(0, 2);
      const nextSeg1 = seg1.slice(0, 2);
      const nextSeg2 = seg2.slice(0, 4);
      formatted = `${nextSeg0}/${nextSeg1}/${nextSeg2}`;
    }
  }

  // Calculate accurate cursor position corresponding to `digitsBeforeCursor`
  let nextCursor = 0;
  if (digitsBeforeCursor === 0) {
    nextCursor = endsWithManualSlash && formatted.startsWith('/') ? 1 : 0;
  } else {
    let seenDigits = 0;
    for (let i = 0; i < formatted.length; i++) {
      if (/\d/.test(formatted[i])) {
        seenDigits++;
        if (seenDigits === digitsBeforeCursor) {
          nextCursor = i + 1;
          // If the user explicitly typed '/' right after this digit, keep cursor after '/'
          if (endsWithManualSlash && formatted[nextCursor] === '/') {
            nextCursor += 1;
          }
          break;
        }
      }
    }
    if (seenDigits < digitsBeforeCursor) {
      nextCursor = formatted.length;
    }
  }

  return {
    value: formatted,
    cursor: Math.max(0, Math.min(formatted.length, nextCursor))
  };
}

/**
 * Safely normalizes any stored or incoming birthDate ("YYYY-MM-DD" or "DD/MM/YYYY")
 * into canonical "YYYY-MM-DD" without timezone conversion drift.
 */
export function normalizeStoredBirthDateToIso(
  rawDate: string | undefined | null,
  fallbackIso: string = ''
): string {
  const trimmed = (rawDate || '').trim();
  if (!trimmed) return fallbackIso;

  // Check if valid DD/MM/YYYY
  const fromDdMmYyyy = parseDdMmYyyyToIso(trimmed);
  if (fromDdMmYyyy) {
    return fromDdMmYyyy;
  }

  // Check if valid YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const [, yyyy, mm, dd] = isoMatch;
    const validIso = parseDdMmYyyyToIso(`${dd}/${mm}/${yyyy}`);
    if (validIso) {
      return validIso;
    }
  }

  return fallbackIso;
}
