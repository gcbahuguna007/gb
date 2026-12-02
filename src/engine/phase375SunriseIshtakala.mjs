/**
 * Phase375: verified sunrise-based civil-day and elapsed Ishtakala rules.
 * This pure module never fabricates an astronomical event. The actual solar
 * crossings must come from the shared Astronomy Engine, not a fixed clock.
 */
const DAY_MS = 86_400_000;

export function isEventOnLocalCivilDate(eventUtcMs, year, month, day, timezoneId, fallbackOffsetHours) {
  if (![eventUtcMs, year, month, day].every(Number.isFinite)) return false;
  const actual = new Date(eventUtcMs);
  if (Number.isNaN(actual.getTime())) return false;
  if (typeof timezoneId === 'string' && timezoneId.trim()) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezoneId, year: 'numeric', month: 'numeric', day: 'numeric'
      }).formatToParts(actual);
      const get = key => Number(parts.find(p => p.type === key)?.value);
      return get('year') === year && get('month') === month && get('day') === day;
    } catch { return false; /* invalid explicit IANA timezone is not a license to guess */ }
  }
  if (!Number.isFinite(fallbackOffsetHours) || Math.abs(fallbackOffsetHours) > 14) return false;
  const local = new Date(eventUtcMs + fallbackOffsetHours * 3_600_000);
  return local.getUTCFullYear() === year && local.getUTCMonth() + 1 === month && local.getUTCDate() === day;
}

/** Safe Gregorian calendar increment; does not assume that civil days have 24 hours. */
export function adjacentCivilDate(year, month, day, increment) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day + increment);
  date.setUTCHours(12, 0, 0, 0);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

/**
 * Calculation convention: 1 ghati=24 min, 1 pala=24 s, 1 vipala=0.4 s.
 * Use exact event UTC milliseconds. Report unavailability instead of using
 * today's sunrise minus 24h, midnight, or an artificial 06:00 sunrise.
 */
export function resolveVerifiedIshtakala({
  birthUtcMs, sunriseUtcMs, previousSunriseUtcMs,
  sunriseObserved, previousSunriseObserved
}) {
  const unavailable = reasonHindi => ({
    verified: false, reasonHindi, referenceSunriseUtcMs: null,
    elapsedMs: null, ghati: null, pala: null, vipala: null, beforeSunrise: null
  });
  if (!Number.isFinite(birthUtcMs)) return unavailable('जन्म का UTC समय उपलब्ध नहीं है।');
  if (sunriseObserved !== true || !Number.isFinite(sunriseUtcMs)) {
    return unavailable('इस स्थानीय दिन का वास्तविक सूर्योदय उपलब्ध नहीं है; इष्टकाल और हिंदू वार अनिर्णीत हैं।');
  }
  const beforeSunrise = birthUtcMs < sunriseUtcMs;
  if (beforeSunrise && (previousSunriseObserved !== true || !Number.isFinite(previousSunriseUtcMs))) {
    return unavailable('जन्म सूर्योदय से पहले है, लेकिन वास्तविक पिछले सूर्योदय का प्रमाण नहीं मिला।');
  }
  const referenceSunriseUtcMs = beforeSunrise ? previousSunriseUtcMs : sunriseUtcMs;
  if (referenceSunriseUtcMs > birthUtcMs || (
    beforeSunrise && (previousSunriseUtcMs >= sunriseUtcMs || sunriseUtcMs - previousSunriseUtcMs > 2 * DAY_MS)
  )) return unavailable('सूर्योदय क्रम या अंतराल अमान्य है।');
  const elapsedMs = birthUtcMs - referenceSunriseUtcMs;
  // A standard sunrise-to-sunrise savana day should never have a gap >= 48h.
  if (elapsedMs >= 2 * DAY_MS) return unavailable('पिछले सूर्योदय से जन्म का अंतराल असामान्य है; इष्टकाल की पुष्टि आवश्यक है।');
  const roundedVipalas = Math.round(elapsedMs / 400);
  const ghati = Math.floor(roundedVipalas / 3600);
  const pala = Math.floor((roundedVipalas % 3600) / 60);
  const vipala = roundedVipalas % 60;
  return { verified: true, reasonHindi: null, referenceSunriseUtcMs,
    elapsedMs, ghati, pala, vipala, beforeSunrise };
}
