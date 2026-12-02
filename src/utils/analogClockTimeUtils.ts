/**
 * Analog Clock Time Picker Utilities
 * Pure mathematical and time-conversion functions for the interactive 12-hour/24-hour
 * circular analog clock picker used across Kundli Nirman and Kundli Matchmaking.
 */

export type MeridiemPeriod = 'AM' | 'PM';

export interface Parsed12HourTime {
  hour12: number;
  minute: number;
  period: MeridiemPeriod;
}

/**
 * Parses a 24-hour time string ("HH:MM" or "HH:MM:SS") into 12-hour { hour12, minute, period }.
 * Gracefully falls back to 12:00 PM if input is empty or malformed.
 */
export function parse24HourTimeTo12Hour(time24: string): Parsed12HourTime {
  if (typeof time24 !== 'string' || !time24.trim()) {
    return { hour12: 12, minute: 0, period: 'PM' };
  }

  const clean = time24.trim();
  const parts = clean.split(':');
  const rawH = parseInt(parts[0] ?? '12', 10);
  const rawM = parseInt(parts[1] ?? '0', 10);

  const h24 = Number.isFinite(rawH) ? ((rawH % 24) + 24) % 24 : 12;
  const minute = Number.isFinite(rawM) ? Math.max(0, Math.min(59, rawM)) : 0;

  const period: MeridiemPeriod = h24 >= 12 ? 'PM' : 'AM';
  const rem = h24 % 12;
  const hour12 = rem === 0 ? 12 : rem;

  return { hour12, minute, period };
}

/**
 * Formats 12-hour { hour12, minute, period } back into standardized 24-hour "HH:MM" string.
 */
export function format12HourTo24Hour(
  hour12: number,
  minute: number,
  period: MeridiemPeriod
): string {
  const safeH12 = Number.isFinite(hour12) ? Math.max(1, Math.min(12, Math.round(hour12))) : 12;
  const safeMin = Number.isFinite(minute) ? ((Math.round(minute) % 60) + 60) % 60 : 0;

  let h24 = safeH12 % 12;
  if (period === 'PM') {
    h24 += 12;
  }

  return `${String(h24).padStart(2, '0')}:${String(safeMin).padStart(2, '0')}`;
}

/**
 * Computes the clockwise rotation angle in degrees (0..359, where 0° is 12 o'clock top)
 * for the analog clock hand in either 'hour' or 'minute' mode.
 */
export function getClockHandAngle(mode: 'hour' | 'minute', value: number): number {
  const safeVal = Number.isFinite(value) ? value : 0;
  if (mode === 'hour') {
    const normalizedHour = ((Math.round(safeVal) % 12) + 12) % 12;
    return normalizedHour * 30;
  }
  const normalizedMin = ((Math.round(safeVal) % 60) + 60) % 60;
  return normalizedMin * 6;
}

/**
 * Converts a pointer/touch coordinate (clientX, clientY) relative to the dial center (centerX, centerY)
 * into either an hour value (1..12) or a minute value (0..59).
 */
export function resolveDialPointerToValue(
  mode: 'hour' | 'minute',
  clientX: number,
  clientY: number,
  centerX: number,
  centerY: number
): number {
  const dx = clientX - centerX;
  const dy = clientY - centerY;
  const rawAngleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const clockwiseFromTop = (rawAngleDeg + 90 + 360) % 360;

  if (mode === 'hour') {
    const step = Math.round(clockwiseFromTop / 30) % 12;
    return step === 0 ? 12 : step;
  }

  return Math.round(clockwiseFromTop / 6) % 60;
}
