/**
 * Panchang & Hindu Monthly Calendar Touch Swipe Navigation Engine
 * (दैनिक पंचांग — कैलेंडर एवं तारीख स्वाइप नेविगेशन इंजन)
 *
 * Pure, deterministic state & gesture functions for:
 * 1. Monthly Calendar Swipe:
 *    - Left Swipe (←, dx < 0)  => Next Month (+1)
 *    - Right Swipe (→, dx > 0) => Previous Month (-1)
 * 2. Daily Panchang Detail Swipe:
 *    - Left Swipe (←, dx < 0)  => Next Day (+1, e.g., 28 Nov -> 29 Nov -> 30 Nov -> 1 Dec)
 *    - Right Swipe (→, dx > 0) => Previous Day (-1)
 * 3. Axis Locking & Anti-Jitter:
 *    - Zero conflict between vertical scrolling and horizontal swiping
 *    - Rapid-swipe cooldown protection (240ms) to prevent duplicate/skipped dates
 *    - Continuous synchronization between Calendar (Year/Month) and Selected Date
 */

export type SwipeAxis = 'x' | 'y' | null;
export type SwipeDirection = 'left' | 'right' | null;
export type SwipeAnimationPhase =
  | 'idle'
  | 'drag-left-sm'
  | 'drag-left-md'
  | 'drag-right-sm'
  | 'drag-right-md'
  | 'enter-from-right'
  | 'enter-from-left';

export const SWIPE_ANIMATION_DURATION_MS = 240;

/**
 * Shifts an ISO date string (YYYY-MM-DD) by `deltaDays` across month and year boundaries.
 * Clamped safely within [1900-01-01, 2100-12-31].
 */
export function shiftIsoDateString(dateStr: string, deltaDays: number): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + deltaDays));
  const y = dt.getUTCFullYear();
  if (y < 1900) return '1900-01-01';
  if (y > 2100) return '2100-12-31';
  return dt.toISOString().slice(0, 10);
}

/**
 * Steps the Monthly Calendar by `deltaMonths` (+1 for Left Swipe next month, -1 for Right Swipe previous month)
 * and keeps `selectedDate` synchronized with the active calendar month.
 */
export function resolveCalendarMonthStep(params: {
  calendarYear: number;
  calendarMonth: number;
  selectedDate: string;
  deltaMonths: number;
  todayDateStr: string;
}): {
  calendarYear: number;
  calendarMonth: number;
  selectedDate: string;
} {
  const { calendarYear, calendarMonth, selectedDate, deltaMonths, todayDateStr } = params;
  const dt = new Date(Date.UTC(calendarYear, calendarMonth - 1 + deltaMonths, 1));
  let nextY = dt.getUTCFullYear();
  let nextM = dt.getUTCMonth() + 1;

  if (nextY < 1900) {
    nextY = 1900;
    nextM = 1;
  } else if (nextY > 2100) {
    nextY = 2100;
    nextM = 12;
  }

  const [tY, tM] = todayDateStr.split('-').map(Number);
  if (nextY === tY && nextM === tM) {
    return {
      calendarYear: nextY,
      calendarMonth: nextM,
      selectedDate: todayDateStr
    };
  }

  // Keep selected day-of-month valid within target month (defaulting to 01 when stepping months)
  const selParts = selectedDate.split('-').map(Number);
  const currentDay = selParts.length === 3 && Number.isFinite(selParts[2]) ? selParts[2] : 1;
  const daysInTargetMonth = new Date(Date.UTC(nextY, nextM, 0)).getUTCDate();
  const syncedDay = currentDay === 1 ? 1 : Math.min(Math.max(1, currentDay), daysInTargetMonth);

  return {
    calendarYear: nextY,
    calendarMonth: nextM,
    selectedDate: `${nextY}-${String(nextM).padStart(2, '0')}-${String(syncedDay).padStart(2, '0')}`
  };
}

/**
 * Steps the Daily Panchang `selectedDate` by `deltaDays` (+1 for Left Swipe next day, -1 for Right Swipe previous day)
 * and returns the synchronized `calendarYear` and `calendarMonth` across month and year boundaries.
 */
export function resolveDailyPanchangStep(params: {
  selectedDate: string;
  deltaDays: number;
}): {
  selectedDate: string;
  calendarYear: number;
  calendarMonth: number;
} {
  const nextDate = shiftIsoDateString(params.selectedDate, params.deltaDays);
  const [y, m] = nextDate.split('-').map(Number);
  return {
    selectedDate: nextDate,
    calendarYear: Number.isFinite(y) ? y : 2026,
    calendarMonth: Number.isFinite(m) ? m : 11
  };
}

/**
 * Classifies touch/pointer movement into horizontal ('x') or vertical ('y') axis lock.
 * Prevents conflict between vertical page scrolling and horizontal swipe navigation.
 */
export function classifySwipeAxis(
  dx: number,
  dy: number,
  currentAxis: SwipeAxis
): SwipeAxis {
  if (currentAxis !== null) {
    return currentAxis;
  }
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);
  if (absDx < 10 && absDy < 10) {
    return null;
  }
  // Prioritize vertical scroll whenever vertical motion is comparable to or exceeds horizontal motion
  if (absDy >= absDx * 0.85) {
    return 'y';
  }
  // Lock horizontal swipe only when horizontal motion clearly dominates
  if (absDx > absDy * 1.25 && absDx >= 12) {
    return 'x';
  }
  return null;
}

/**
 * Evaluates a completed touch/pointer swipe gesture on release.
 * - Left Swipe (←, dx < 0): direction = 'left', stepDelta = +1 (Next Month / Next Day)
 * - Right Swipe (→, dx > 0): direction = 'right', stepDelta = -1 (Previous Month / Previous Day)
 */
export function evaluateSwipeRelease(params: {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  durationMs: number;
  lockedAxis?: SwipeAxis;
  isCooldownActive?: boolean;
}): {
  triggered: boolean;
  direction: SwipeDirection;
  stepDelta: -1 | 0 | 1;
  axis: SwipeAxis;
} {
  if (params.isCooldownActive) {
    return { triggered: false, direction: null, stepDelta: 0, axis: null };
  }

  const dx = params.endX - params.startX;
  const dy = params.endY - params.startY;
  const absDx = Math.abs(dx);
  const axis = classifySwipeAxis(dx, dy, params.lockedAxis ?? null);

  if (axis !== 'x') {
    return { triggered: false, direction: null, stepDelta: 0, axis };
  }

  const dt = Math.max(1, params.durationMs);
  const velocityPxPerMs = absDx / dt;
  const meetsDistanceOrVelocity =
    absDx >= 44 || (absDx >= 26 && velocityPxPerMs >= 0.32 && dt <= 550);

  if (!meetsDistanceOrVelocity) {
    return { triggered: false, direction: null, stepDelta: 0, axis: 'x' };
  }

  if (dx < 0) {
    // बाएँ स्वाइप (←): अगला महीना / अगला दिन (+1)
    return { triggered: true, direction: 'left', stepDelta: 1, axis: 'x' };
  }

  // दाएँ स्वाइप (→): पिछला महीना / पिछला दिन (-1)
  return { triggered: true, direction: 'right', stepDelta: -1, axis: 'x' };
}

/**
 * Maps current drag offset or enter phase to smooth 200–300ms Tailwind slide animation classes.
 */
export function resolveSwipeAnimationClass(phase: SwipeAnimationPhase): string {
  switch (phase) {
    case 'drag-left-sm':
      return 'transition-transform duration-75 ease-out -translate-x-2 opacity-95';
    case 'drag-left-md':
      return 'transition-transform duration-75 ease-out -translate-x-4 opacity-90';
    case 'drag-right-sm':
      return 'transition-transform duration-75 ease-out translate-x-2 opacity-95';
    case 'drag-right-md':
      return 'transition-transform duration-75 ease-out translate-x-4 opacity-90';
    case 'enter-from-right':
      return 'transition-none translate-x-5 opacity-85';
    case 'enter-from-left':
      return 'transition-none -translate-x-5 opacity-85';
    case 'idle':
    default:
      return 'transition-all duration-250 ease-out translate-x-0 opacity-100';
  }
}
