/** Phase397: pure, independently testable day/night classification and local Hindu weekday.
 * Astronomical event times are supplied by the calling ephemeris. This module
 * does not silently invent sunrise, sunset or local timezone information.
 */
export interface UpagrahaDayNightInterval {
  previousSunriseMs: number;
  sunsetMs: number;
  nextSunriseMs: number;
  startMs: number;
  endMs: number;
  isDay: boolean;
}

/** [sunrise, next sunrise) is a half-open Hindu day; sunset belongs to the night. */
export function resolveUpagrahaDayNight(
  birthMs: number, previousSunriseMs: number, sunsetMs: number, nextSunriseMs: number
): UpagrahaDayNightInterval {
  if (![birthMs, previousSunriseMs, sunsetMs, nextSunriseMs].every(Number.isFinite) ||
      !(previousSunriseMs <= birthMs && birthMs < nextSunriseMs) ||
      !(previousSunriseMs < sunsetMs && sunsetMs < nextSunriseMs) ||
      // At high latitudes, some dates do not have one ordinary rise/set cycle.
      // Never label a multi-day polar interval as an ordinary 8-part Hindu day.
      nextSunriseMs - previousSunriseMs > 36 * 3600_000) {
    throw new RangeError('No valid astronomical Hindu day/night interval for birth instant');
  }
  const isDay = birthMs < sunsetMs;
  return {
    previousSunriseMs, sunsetMs, nextSunriseMs,
    startMs: isDay ? previousSunriseMs : sunsetMs,
    endMs: isDay ? sunsetMs : nextSunriseMs,
    isDay
  };
}

export interface SunriseWeekdayResolution {
  weekday: number; // Sunday 0, ... Saturday 6
  basis: 'iana' | 'fixed-offset';
}

/** Weekday is based on the sunrise beginning the Hindu day, not birth's civil date. */
export function resolveSunriseWeekday(
  sunriseMs: number, timezoneId?: string, utcOffsetHours?: number
): SunriseWeekdayResolution | null {
  if (!Number.isFinite(sunriseMs)) return null;
  if (timezoneId) {
    try {
      const label = new Intl.DateTimeFormat('en-US', { timeZone: timezoneId, weekday: 'short' })
        .format(new Date(sunriseMs));
      const weekday = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(label);
      return weekday >= 0 ? { weekday, basis: 'iana' } : null;
    } catch {
      // An invalid requested IANA zone must not silently fall back to a possibly
      // stale country/city offset; the result would be misidentified as exact.
      return null;
    }
  }
  if (Number.isFinite(utcOffsetHours) && Math.abs(utcOffsetHours!) <= 14) {
    return {
      weekday: new Date(sunriseMs + utcOffsetHours! * 3_600_000).getUTCDay(),
      basis: 'fixed-offset'
    };
  }
  return null;
}
