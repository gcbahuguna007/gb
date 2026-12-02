/**
 * BPHS Ch. 27 Abda/Masa lords from a caller-supplied verified Ahargana.
 * Year: floor(Ahargana/360)*3 + 1; month: floor(Ahargana/30)*2 + 1.
 * Remainder modulo seven: 1=Sunday, 2=Monday, ..., 6=Friday, 0=Saturday.
 * This function DOES NOT establish the epoch/offset of a civil-date Ahargana;
 * that is a separate calendrical input provenance requirement.
 */
export const SHADBALA_AHARGANA_METHOD='BPHS-27-ABDA-MASA-360-30-V1';
const GRAHAS_BY_WEEKDAY=['sun','moon','mars','mercury','jupiter','venus','saturn'];
export function calculateAharganaAbdaMasaLords(ahargana) {
  if (!Number.isSafeInteger(ahargana) || ahargana < 0) {
    throw new RangeError('Abda/Masa lord needs a verified nonnegative integer Ahargana.');
  }
  const remainderToWeekday=(r)=>(r+6)%7;
  const yearRemainder=((Math.floor(ahargana/360)*3+1)%7);
  const monthRemainder=((Math.floor(ahargana/30)*2+1)%7);
  const varshaWeekday=remainderToWeekday(yearRemainder);
  const masaWeekday=remainderToWeekday(monthRemainder);
  return {
    varshaLordId:GRAHAS_BY_WEEKDAY[varshaWeekday],
    masaLordId:GRAHAS_BY_WEEKDAY[masaWeekday],
    varshaWeekday,
    masaWeekday,
    method:SHADBALA_AHARGANA_METHOD
  };
}

/**
 * Phase400: Consistent sunrise-anchored Kali Ahargana for Abda/Masa lords.
 *
 * The number 588465.5 is the conventional Kali-epoch Julian Date at
 * astronomical midnight.  This is a *calendar-model choice*, NOT proof that
 * the selected sidereal/savana year begins on a particular historical epoch.
 * We explicitly use a proleptic-Gregorian civil-day label at the observed
 * sunrise, with the birth-place UTC offset supplied for that sunrise.
 *
 * A birth before sunrise belongs to the preceding sunrise's day, even if the
 * UTC midnight has passed.  For DST, the offset MUST correspond to sunrise,
 * not an arbitrarily sampled later birth moment.
 */
export const SHADBALA_KALI_EPOCH_JD_PHASE400 = 588465.5;
export const SHADBALA_UNIX_MIDNIGHT_JD_PHASE400 = 2440587.5;
export const SHADBALA_AHARGANA_DATE_METHOD_PHASE400 = 'SAVANA_SUNRISE_CIVIL_DATE_KALI_JD_PROLEPTIC_GREGORIAN_REVIEW';
const MILLIS_PER_DAY = 86400000;

export function calculateSunriseAnchoredAharganaPhase400({
  birthUtc,
  sunriseUtc,
  nextSunriseUtc,
  sunriseUtcOffsetHours,
  offsetSource = 'VERIFIED_FOR_SUNRISE'
}) {
  for (const [name, value] of [
    ['birthUtc', birthUtc], ['sunriseUtc', sunriseUtc], ['nextSunriseUtc', nextSunriseUtc]
  ]) {
    if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
      throw new RangeError(`Ahargana requires real ${name}.`);
    }
  }
  const birthMs = birthUtc.getTime();
  const sunriseMs = sunriseUtc.getTime();
  const nextSunriseMs = nextSunriseUtc.getTime();
  if (!(sunriseMs <= birthMs && birthMs < nextSunriseMs &&
      nextSunriseMs > sunriseMs && nextSunriseMs - sunriseMs < 48 * 3600000)) {
    throw new RangeError('Ahargana needs the observed Savana sunrise containing birth.');
  }
  if (!Number.isFinite(sunriseUtcOffsetHours) ||
      sunriseUtcOffsetHours < -12 || sunriseUtcOffsetHours > 14) {
    throw new RangeError('Ahargana needs the real UTC offset at the sunrise (between -12 and +14 hours).');
  }
  if (!['VERIFIED_FOR_SUNRISE', 'BIRTH_OFFSET_ASSUMED_AT_SUNRISE', 'LONGITUDE_ESTIMATE_UNVERIFIED'].includes(offsetSource)) {
    throw new RangeError('Unknown Ahargana timezone evidence source.');
  }

  // Convert UTC instant to the *civil date of its preceding local sunrise*.
  // floor((UTC + local offset)/day) gives the date's proleptic Gregorian
  // midnight day number relative to 1970-01-01.  No JD rounding at noon,
  // and no silent rollover at UTC midnight or at local midnight.
  const localSunriseMs = sunriseMs + Math.round(sunriseUtcOffsetHours * 3600000);
  const civilDayNumber = Math.floor(localSunriseMs / MILLIS_PER_DAY);
  const ahargana = civilDayNumber +
    (SHADBALA_UNIX_MIDNIGHT_JD_PHASE400 - SHADBALA_KALI_EPOCH_JD_PHASE400);
  if (!Number.isSafeInteger(ahargana) || ahargana < 0) {
    throw new RangeError('Kali Ahargana is outside the supported nonnegative safe-integer calendar interval.');
  }
  const localDate = new Date(civilDayNumber * MILLIS_PER_DAY);
  if (!Number.isFinite(localDate.getTime())) {
    throw new RangeError('Sunrise civil date cannot be represented.');
  }
  const sunriseCivilDate = localDate.toISOString().slice(0, 10);
  return {
    ahargana,
    sunriseCivilDate,
    sunriseUtc: sunriseUtc.toISOString(),
    sunriseUtcOffsetHours,
    offsetSource,
    dateMethod: SHADBALA_AHARGANA_DATE_METHOD_PHASE400,
    // The arithmetic is checked; epoch, original era & Julian/Gregorian
    // adoption are NOT independently proven for all historical charts.
    sourceStatus: 'EPOCH_HISTORICAL_REVIEW_REQUIRED'
  };
}
