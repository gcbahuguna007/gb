/** Fail-closed, offline birth-entry gate shared by the Kundli form and tests. */
import type { CityLocation } from './citiesData.ts';
import { validateDateOfBirthDdMmYyyy } from './dateOfBirthEngine.ts';
import { validateKundliBirthFacts } from './kundliStorageEngine.ts';
import { isValidBirthplaceLocation } from './birthplaceHierarchyEngine.ts';
import { validateAstroInput } from './astroInputValidation.ts';
import { resolveBirthTimeUTC } from './astroTimeResolution.ts';

export interface KundliBirthEntryInput {
  displayedBirthDate: string;
  birthTime: string;
  city: CityLocation;
  displayedBirthplace: string;
  selectedBirthplaceLabel: string;
  birthplaceConfirmed: boolean;
}

export type KundliBirthEntryValidation =
  | { valid: true; birthDate: string; birthTime: string; utcISO: string; offsetMinutes: number }
  | { valid: false; field: 'date' | 'time' | 'place'; message: string; code: string };

export function validateKundliBirthEntry(input: KundliBirthEntryInput): KundliBirthEntryValidation {
  const date = validateDateOfBirthDdMmYyyy(input.displayedBirthDate);
  if (!date.isValid || !date.isoDate) return {
    valid: false, field: 'date', code: 'INVALID_BIRTH_DATE',
    message: date.errorMessage || 'कृपया वास्तविक जन्मतिथि दर्ज करें।'
  };

  const facts = validateKundliBirthFacts(date.isoDate, input.birthTime);
  if (facts.valid === false) return {
    valid: false, field: 'time', code: 'INVALID_BIRTH_TIME', message: facts.error
  };

  if (!input.birthplaceConfirmed) return {
    valid: false, field: 'place', code: 'UNCONFIRMED_BIRTHPLACE',
    message: 'जन्मस्थान की पुष्टि करें। वर्तमान/डिफॉल्ट स्थान को जन्मस्थान नहीं माना जा सकता।'
  };
  if (!input.displayedBirthplace.trim() ||
      input.displayedBirthplace.trim() !== input.selectedBirthplaceLabel.trim()) return {
    valid: false, field: 'place', code: 'UNSELECTED_BIRTHPLACE',
    message: 'जन्मस्थान की सूची से सही स्थान चुनें; खोज का पहला अनुमान अपने-आप लागू नहीं होगा।'
  };
  if (!input.city || !isValidBirthplaceLocation(input.city)) return {
    valid: false, field: 'place', code: 'INVALID_BIRTHPLACE',
    message: 'जन्मस्थान के अक्षांश, देशांतर या समय-क्षेत्र की पुष्टि नहीं हो सकी।'
  };

  const astroInput = {
    date: facts.birthDate,
    time: facts.birthTime,
    latitude: input.city.latitude,
    longitude: input.city.longitude,
    timezoneId: input.city.timezoneId?.trim() || undefined,
    utcOffset: input.city.timezone
  };
  const issues = validateAstroInput(astroInput);
  if (issues.length) return {
    valid: false, field: issues.some(issue => issue.field === 'time') ? 'time' : 'place',
    code: 'INVALID_ASTRONOMICAL_INPUT',
    message: 'जन्म विवरण, निर्देशांक या समय-क्षेत्र अमान्य हैं। सही जन्मस्थान और समय चुनें।'
  };

  const resolution = resolveBirthTimeUTC(astroInput);
  if (resolution.status === 'AMBIGUOUS_LOCAL_TIME') return {
    valid: false, field: 'time', code: 'DST_AMBIGUOUS_TIME',
    message: 'इस स्थान पर घड़ी बदलने के कारण जन्मसमय दो बार आया था। प्रमाणित UTC offset वाला कस्टम जन्मस्थान चुनकर वास्तविक समय की पुष्टि करें।'
  };
  if (resolution.status === 'NONEXISTENT_LOCAL_TIME') return {
    valid: false, field: 'time', code: 'DST_NONEXISTENT_TIME',
    message: 'घड़ी बदलने के कारण दर्ज किया गया जन्मसमय इस स्थान पर हुआ ही नहीं था। वास्तविक समय जाँचें।'
  };
  if (resolution.status !== 'RESOLVED') return {
    valid: false, field: 'time', code: resolution.status,
    message: 'इस जन्मतिथि, जन्मसमय और समय-क्षेत्र का सही UTC क्षण नहीं मिल सका।'
  };

  return {
    valid: true, birthDate: facts.birthDate, birthTime: facts.birthTime,
    utcISO: resolution.utcISO, offsetMinutes: resolution.offsetMinutes
  };
}
