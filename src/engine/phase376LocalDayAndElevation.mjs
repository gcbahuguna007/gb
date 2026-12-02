/**
 * Phase376: exact first UTC instant of an IANA civil date, including days with
 * DST shifts. No implicit device timezone and no assumption of a 24-hour day.
 * Pure helpers: may be tested without the astronomy-engine npm dependency.
 */
const HOUR_MS = 3_600_000;

export function resolveLocalCivilDayStartUtc(year, month, day, timezoneId) {
  if (![year, month, day].every(Number.isInteger)) {
    throw new RangeError('स्थानीय दिनांक में वर्ष, माह और दिन पूर्णांक होने चाहिए।');
  }
  const anchor = new Date(0);
  anchor.setUTCFullYear(year, month - 1, day);
  anchor.setUTCHours(0, 0, 0, 0);
  if (year < 1 || year > 9999 || anchor.getUTCFullYear() !== year ||
      anchor.getUTCMonth() + 1 !== month || anchor.getUTCDate() !== day) {
    throw new RangeError('अमान्य स्थानीय कैलेंडर दिनांक।');
  }
  if (typeof timezoneId !== 'string' || !timezoneId.trim()) {
    throw new RangeError('स्थानीय दिन की गणना के लिए मान्य IANA समय-क्षेत्र आवश्यक है।');
  }
  // Intl validates IANA zone IDs. The Gregorian calendar and Latin digits
  // prevent locale-dependent parsing when the device language changes.
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezoneId.trim(), calendar: 'gregory', numberingSystem: 'latn',
    year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const localDateKey = utcMs => {
    const parts = formatter.formatToParts(new Date(utcMs));
    const num = field => Number(parts.find(p => p.type === field)?.value);
    return num('year') * 10000 + num('month') * 100 + num('day');
  };
  const targetKey = year * 10000 + month * 100 + day;
  const wallMidnight = anchor.getTime();
  // Offset range is at most UTC-12 to UTC+14. Bracket by 40h on either side.
  // The local calendar date remains nondecreasing as UTC time advances,
  // even if wall-clock hour repeats during a fall-back transition.
  let lower = wallMidnight - 40 * HOUR_MS;
  let upper = wallMidnight + 40 * HOUR_MS;
  if (localDateKey(lower) >= targetKey || localDateKey(upper) < targetKey) {
    throw new RangeError('स्थानीय दिन की सीमा समय-क्षेत्र से निर्धारित नहीं हुई।');
  }
  while (upper - lower > 1) {
    const middle = Math.floor((lower + upper) / 2);
    if (localDateKey(middle) >= targetKey) upper = middle;
    else lower = middle;
  }
  // If a whole civil date was skipped in a timezone reform (e.g. Apia
  // 2011-12-30), fail closed: a birth cannot be assigned to that local date.
  if (localDateKey(upper) !== targetKey) {
    throw new RangeError(`समय-क्षेत्र ${timezoneId} में ${year}-${month}-${day} का स्थानीय दिन अस्तित्व में नहीं है।`);
  }
  return upper;
}

/**
 * Default sea-level convention is preserved for existing callers.
 * An elevation is used only when explicitly provided, never guessed from
 * a city name. Elevation is NOT the dip/obstruction of the local horizon.
 */
export function resolveObserverElevationMeters(elevationMeters) {
  if (elevationMeters === undefined) {
    return { meters: 0, source: 'unspecified-sea-level-assumption' };
  }
  if (typeof elevationMeters !== 'number' || !Number.isFinite(elevationMeters) ||
      elevationMeters < -500 || elevationMeters > 9000) {
    throw new RangeError('पर्यवेक्षक की ऊँचाई -500 से 9000 मीटर के बीच होनी चाहिए।');
  }
  return { meters: elevationMeters, source: 'explicit-user-value' };
}
