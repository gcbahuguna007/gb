/** SamvatResolver. Distinct civil-year boundaries; no date is manufactured. */
import type { PanchangInfo } from './astronomy.ts';
import type { CalendarProfile } from './calendarProfile.ts';
import { computeSolarVikramSamvat } from './solarCalendarEngine.ts';

export interface SamvatResolution {
  value: number;
  tradition: CalendarProfile['vikramTradition'];
  solarYearStartIsoDate?: string;
  confidence: 'engine-calculated' | 'regionally-specified-model';
  ruleHindi: string;
}

export function resolveSamvat(
  p: PanchangInfo, isoDate: string, profile: CalendarProfile,
  solarYearStartIsoDate?: string
): SamvatResolution {
  if (profile.vikramTradition === 'Chaitradi' || profile.vikramTradition === 'GujaratiKartikadi') {
    const value = profile.vikramTradition === 'Chaitradi'
      ? p.samvat?.vikramSamvat : p.samvat?.gujaratiVikramSamvat;
    if (!Number.isInteger(value) || typeof value !== 'number') throw new Error('विक्रम संवत् गणना उपलब्ध नहीं है।');
    return { value, tradition:profile.vikramTradition,
      confidence:'engine-calculated',
      ruleHindi:profile.vikramTradition === 'Chaitradi' ? 'चैत्र शुक्ल प्रतिपदा-आधारित' : 'गुजराती कार्तिक शुक्ल प्रतिपदा-आधारित' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate) || !solarYearStartIsoDate ||
      !/^\d{4}-\d{2}-\d{2}$/.test(solarYearStartIsoDate) ||
      solarYearStartIsoDate.slice(0,4) !== isoDate.slice(0,4)) {
    throw new Error('पंजाबी देसी संवत् के लिए वास्तविक सौर नववर्ष प्रवेश की गणना उपलब्ध नहीं है।');
  }
  const value = computeSolarVikramSamvat(isoDate, solarYearStartIsoDate);
  return { value, tradition:'PunjabiDesiSolar', solarYearStartIsoDate,
    confidence:'regionally-specified-model',
    ruleHindi:`पंजाबी देसी सौर संवत् (${profile.punjabiYearStart === 'Chet' ? 'चेत संगरांद' : 'बैसाख संगरांद'} को वर्षारम्भ)। प्रादेशिक परम्पराओं में अंतर संभव है।` };
}
