/**
 * Phase404 — BTR timezone provenance gate. Longitude is never a timezone.
 * Historical IANA rules take priority over a city's present-day UTC offset.
 * Explicit fixed-offset-only calculations cannot certify historical DST.
 */
export type BtrTimezoneEvidence = {
  method: 'IANA_HISTORICAL' | 'EXPLICIT_FIXED_OFFSET';
  timezoneId?: string;
  offsetHours: number;
  warningsHindi: string[];
  historicalRulesVerified: boolean;
};

export function isValidBtrIanaZone(timezoneId: unknown): boolean {
  if (typeof timezoneId !== 'string' || !timezoneId.trim()) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezoneId.trim() });
    return true;
  } catch {
    return false;
  }
}

/**
 * Offset accurate to one historical second, including fractional-hour zones.
 * A date must be an actual UTC instant; the IANA database determines its rules.
 */
export function historicalBtrOffsetHours(instantUtc: Date, timezoneId: string): number {
  if (!(instantUtc instanceof Date) || !Number.isFinite(instantUtc.getTime())) {
    throw new Error('BTR: अमान्य UTC जन्मक्षण।');
  }
  if (!isValidBtrIanaZone(timezoneId)) {
    throw new Error('BTR: अमान्य IANA समय-क्षेत्र; कृपया जन्मस्थान का वास्तविक समय-क्षेत्र चुनें।');
  }
  const dateTimeFormat = new Intl.DateTimeFormat('en-US', {
    timeZone: timezoneId.trim(),
    timeZoneName: 'longOffset'
  });
  const offsetText = dateTimeFormat.formatToParts(instantUtc).find(p => p.type === 'timeZoneName')?.value;
  if (offsetText === 'GMT' || offsetText === 'UTC') return 0;
  const match = /^GMT([+-])(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?$/.exec(offsetText || '');
  if (!match) throw new Error('BTR: IANA से ऐतिहासिक UTC ऑफसेट नहीं मिला; अनुमान निषिद्ध है।');
  const hours = Number(match[2]);
  const minutes = Number(match[3] ?? '0');
  const seconds = Number(match[4] ?? '0');
  const offset = (match[1] === '-' ? -1 : 1) * (hours + minutes / 60 + seconds / 3600);
  if (minutes >= 60 || seconds >= 60 || !Number.isFinite(offset) || offset < -14 || offset > 14) {
    throw new Error('BTR: ऐतिहासिक UTC ऑफसेट अमान्य है।');
  }
  return offset;
}

export function resolveBtrTimezoneEvidence(input: {
  date: Date;
  timezoneId?: string;
  timezoneOffsetHours?: number;
}): BtrTimezoneEvidence {
  const { date, timezoneId, timezoneOffsetHours } = input;
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) {
    throw new Error('BTR: अमान्य UTC जन्मक्षण।');
  }
  if (timezoneOffsetHours !== undefined &&
      (!Number.isFinite(timezoneOffsetHours) || timezoneOffsetHours < -14 || timezoneOffsetHours > 14)) {
    throw new Error('BTR: अमान्य समय क्षेत्र (UTC offset)।');
  }
  // Nonempty but invalid identifiers must never fall back to a numeric offset.
  if (timezoneId !== undefined && typeof timezoneId === 'string' && timezoneId.trim()) {
    const cleanId = timezoneId.trim();
    const historicalOffset = historicalBtrOffsetHours(date, cleanId);
    const warningsHindi: string[] = [];
    if (timezoneOffsetHours !== undefined && Math.abs(historicalOffset - timezoneOffsetHours) > 1 / 3600 + 1e-8) {
      warningsHindi.push('जन्म के ऐतिहासिक IANA UTC ऑफसेट और दर्ज स्थिर ऑफसेट में अंतर है; जन्म-तिथि का IANA नियम लागू किया गया है।');
    }
    return {
      method: 'IANA_HISTORICAL', timezoneId: cleanId,
      offsetHours: historicalOffset, warningsHindi, historicalRulesVerified: true
    };
  }
  if (timezoneId !== undefined && typeof timezoneId !== 'string') {
    throw new Error('BTR: समय-क्षेत्र पहचान अमान्य है।');
  }
  if (timezoneOffsetHours === undefined) {
    throw new Error('BTR: IANA समय-क्षेत्र अथवा स्पष्ट दर्ज UTC ऑफसेट आवश्यक है; देशांतर से समय-क्षेत्र नहीं निकाला जाएगा।');
  }
  return {
    method: 'EXPLICIT_FIXED_OFFSET', offsetHours: timezoneOffsetHours,
    historicalRulesVerified: false,
    warningsHindi: ['केवल स्पष्ट UTC ऑफसेट उपलब्ध है; जन्म-स्थान के ऐतिहासिक DST/समय-क्षेत्र नियम सत्यापित नहीं हैं। इसलिए BTR का निश्चित निष्कर्ष प्रमाणित नहीं माना जाएगा।']
  };
}
