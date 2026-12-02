/**
 * Phase403: life-event precision is evidence, not a license to invent a date.
 * A supplied civil DATE without a local timezone represents a range of UTC
 * instants. The global UTC+14 ... UTC-12 civil-offset envelope is intentionally
 * conservative: a Dasha is credited only if its lords are stable everywhere.
 */

export interface BTREventCalendarInput {
  approxYear: number;
  month?: number;
  day?: number;
}

export type BTRDateEvidence =
  | { status: 'exact_day'; utcStart: Date; utcEndExclusive: Date; label: string }
  | { status: 'partial'; label: string; reasonHindi: string }
  | { status: 'invalid'; label: string; reasonHindi: string };

const HOUR_MS = 60 * 60 * 1000;

export function resolveBtrEventDateEvidence(event: BTREventCalendarInput): BTRDateEvidence {
  const { approxYear: year, month, day } = event;
  if (!Number.isInteger(year) || year < 1851 || year > 9999) {
    return { status: 'invalid', label: String(year), reasonHindi: 'घटना का वर्ष अमान्य है।' };
  }
  if (month === undefined && day === undefined) {
    return { status: 'partial', label: `${year}`, reasonHindi: 'घटना का माह और दिन ज्ञात नहीं है।' };
  }
  if (month === undefined) {
    return { status: 'invalid', label: `${year}`, reasonHindi: 'माह के बिना घटना का दिन मान्य नहीं है।' };
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return { status: 'invalid', label: `${year}`, reasonHindi: 'घटना का माह 1 से 12 के बीच होना चाहिए।' };
  }
  if (day === undefined) {
    return { status: 'partial', label: `${year}-${String(month).padStart(2, '0')}`, reasonHindi: 'घटना का दिन ज्ञात नहीं है।' };
  }
  if (!Number.isInteger(day) || day < 1 || day > 31) {
    return { status: 'invalid', label: `${year}-${month}`, reasonHindi: 'घटना का दिन 1 से 31 के बीच होना चाहिए।' };
  }
  const civilUtc = Date.UTC(year, month - 1, day);
  const d = new Date(civilUtc);
  if (d.getUTCFullYear() !== year || d.getUTCMonth() + 1 !== month || d.getUTCDate() !== day) {
    return { status: 'invalid', label: `${year}-${month}-${day}`, reasonHindi: 'घटना की कैलेंडर-तिथि अमान्य है।' };
  }
  const nextCivilUtc = Date.UTC(year, month - 1, day + 1);
  // Earliest possible UTC instant of the given local day: UTC+14.
  // Latest possible UTC instant: UTC-12. No event time or zone is inferred.
  return {
    status: 'exact_day',
    utcStart: new Date(civilUtc - 14 * HOUR_MS),
    utcEndExclusive: new Date(nextCivilUtc + 12 * HOUR_MS),
    label: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  };
}

export interface BTRDashaSegment {
  lord: string;
  hindiLord: string;
  startDate: Date;
  endDate: Date;
  subPeriods?: BTRDashaSegment[];
}

export type BTRStableEventDasha =
  | { status: 'stable'; maha: BTRDashaSegment; antar?: BTRDashaSegment; pratyantar?: BTRDashaSegment }
  | { status: 'partial' | 'invalid' | 'boundary' | 'unavailable'; reasonHindi: string };

function dashaAtInstant(dashas: BTRDashaSegment[], at: Date) {
  const t = at.getTime();
  const contains = (p: BTRDashaSegment) =>
    t >= p.startDate.getTime() && t < p.endDate.getTime();
  const maha = dashas.find(contains);
  const antar = maha?.subPeriods?.find(contains);
  const pratyantar = antar?.subPeriods?.find(contains);
  return { maha, antar, pratyantar };
}

/** No single representative noon, mid-month or mid-year date is ever generated. */
export function resolveStableBtrDashaAtEvent(
  dashas: BTRDashaSegment[], event: BTREventCalendarInput
): BTRStableEventDasha {
  const evidence = resolveBtrEventDateEvidence(event);
  if (evidence.status !== 'exact_day') {
    return { status: evidence.status, reasonHindi: evidence.reasonHindi };
  }
  const first = dashaAtInstant(dashas, evidence.utcStart);
  const last = dashaAtInstant(dashas, new Date(evidence.utcEndExclusive.getTime() - 1));
  if (!first.maha || !last.maha) {
    return { status: 'unavailable', reasonHindi: 'पूरी संभावित घटना-अवधि में महादशा उपलब्ध नहीं है।' };
  }
  if (first.maha !== last.maha) {
    return {
      status: 'boundary', reasonHindi: 'घटना-अवधि में महादशा की सीमा है; निश्चित दशानाथ नहीं चुना जा सकता।'
    };
  }
  if (!first.antar || !last.antar) {
    return { status: 'unavailable', reasonHindi: 'पूरी संभावित घटना-अवधि में अन्तर्दशा उपलब्ध नहीं है।' };
  }
  if (first.antar !== last.antar) {
    return {
      status: 'boundary', reasonHindi: 'घटना-अवधि में अन्तर्दशा की सीमा है; निश्चित दशानाथ नहीं चुना जा सकता।'
    };
  }
  if (!first.pratyantar || !last.pratyantar) {
    return { status: 'unavailable', reasonHindi: 'पूरी संभावित घटना-अवधि में प्रत्यन्तर्दशा उपलब्ध नहीं है।' };
  }
  if (first.pratyantar !== last.pratyantar) {
    return {
      status: 'boundary', reasonHindi: 'घटना के पूरे दिन/अज्ञात समयक्षेत्र में प्रत्यन्तर्दशा की सीमा आती है; निश्चित दशानाथ नहीं चुना जा सकता।'
    };
  }
  // All three layers are present and unchanged across the time envelope.
  return { status: 'stable', maha: first.maha, antar: first.antar, pratyantar: first.pratyantar };
}
