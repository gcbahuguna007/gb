/**
 * Phase373: inspect date shifts from explicit Dasha-year conventions.
 * This is an audit/comparison utility; the live application continues to use
 * the independently declared DASHA_YEAR_CONVENTION (365.2425 days) until the
 * user intentionally chooses and validates a different policy.
 *
 * UTC instants are calculated from the birth instant; formatted civil labels
 * must subsequently be converted to the birthplace's historical time zone.
 */
const MILLISECONDS_PER_DAY = 86_400_000;

export const DASHA_YEAR_BASIS_CHOICES = Object.freeze([
  Object.freeze({id:'SAVANA_360', days:360, labelHindi:'सावन/360-दिवसीय वर्ष'}),
  Object.freeze({id:'MEAN_GREGORIAN_365_2425', days:365.2425, labelHindi:'औसत ग्रेगोरियन वर्ष'}),
  Object.freeze({id:'JULIAN_365_25', days:365.25, labelHindi:'जूलियन वर्ष'})
]);
export const DASHA_DEFAULT_YEAR_BASIS_ID = 'MEAN_GREGORIAN_365_2425';
const referenceYearDays=DASHA_YEAR_BASIS_CHOICES.find(x=>x.id===DASHA_DEFAULT_YEAR_BASIS_ID).days;

/**
 * Compare the UTC date of any number of period boundaries, supplied as the
 * nominal dasha years after birth. A caller can supply Mahadasha/Antardasha/
 * Pratyantar end offsets without rerunning the Moon/nakshatra calculations.
 *
 * @param {Date} birthInstant valid, already resolved UTC instant
 * @param {number[]} nominalYearOffsets nonnegative year offsets since birth
 */
export function compareDashaYearBases(birthInstant,nominalYearOffsets){
  if(!(birthInstant instanceof Date)||!Number.isFinite(birthInstant.getTime()))
    throw new RangeError('Valid UTC birth instant required.');
  if(!Array.isArray(nominalYearOffsets)||nominalYearOffsets.some(y=>!Number.isFinite(y)||y<0))
    throw new RangeError('Nominal dasha-year offsets must be a finite nonnegative array.');
  const birthMs=birthInstant.getTime();
  const referenceDates=nominalYearOffsets.map(years=>birthMs+years*referenceYearDays*MILLISECONDS_PER_DAY);
  return DASHA_YEAR_BASIS_CHOICES.map(choice=>({
    id:choice.id,
    daysPerYear:choice.days,
    labelHindi:choice.labelHindi,
    boundaries:nominalYearOffsets.map((years,i)=>{
      const utcMs=birthMs+years*choice.days*MILLISECONDS_PER_DAY;
      const date=new Date(utcMs);
      if(!Number.isFinite(date.getTime()))throw new RangeError('Dasha boundary outside the Date range.');
      return {
        nominalYearsAfterBirth:years,
        instantUTC:date.toISOString(),
        deltaFromDefaultDays:(utcMs-referenceDates[i])/MILLISECONDS_PER_DAY
      };
    })
  }));
}
