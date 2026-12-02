/** Strict, offline-safe validation before astronomical calculations. */
export type AstroInputIssue = { field: 'date' | 'time' | 'latitude' | 'longitude' | 'timezoneId' | 'utcOffset'; code: string; message: string };
export type AstroInput = { date: string; time: string; latitude: number; longitude: number; timezoneId?: string; utcOffset?: number };

export function validateAstroInput(input: AstroInput): AstroInputIssue[] {
  const issues: AstroInputIssue[] = [];
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.date);
  if (!dateMatch) issues.push({ field: 'date', code: 'INVALID_FORMAT', message: 'Use YYYY-MM-DD.' });
  else {
    const year = Number(dateMatch[1]), month = Number(dateMatch[2]), day = Number(dateMatch[3]);
    const probe = new Date(0);
    probe.setUTCFullYear(year, month - 1, day);
    probe.setUTCHours(0, 0, 0, 0);
    if (month < 1 || month > 12 || day < 1 || probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day)
      issues.push({ field: 'date', code: 'INVALID_CALENDAR_DATE', message: 'Date does not exist in the Gregorian calendar.' });
  }
  const tm = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(input.time);
  if (!tm || Number(tm[1]) > 23 || Number(tm[2]) > 59 || Number(tm[3] ?? 0) > 59)
    issues.push({ field: 'time', code: 'INVALID_TIME', message: 'Use a valid 24-hour HH:mm[:ss] time.' });
  if (!Number.isFinite(input.latitude) || input.latitude < -90 || input.latitude > 90)
    issues.push({ field: 'latitude', code: 'OUT_OF_RANGE', message: 'Latitude must be between -90 and 90.' });
  if (!Number.isFinite(input.longitude) || input.longitude < -180 || input.longitude > 180)
    issues.push({ field: 'longitude', code: 'OUT_OF_RANGE', message: 'Longitude must be between -180 and 180.' });
  if (input.utcOffset !== undefined && (!Number.isFinite(input.utcOffset) || input.utcOffset < -12 || input.utcOffset > 14))
    issues.push({ field: 'utcOffset', code: 'OUT_OF_RANGE', message: 'UTC offset must be between -12 and +14 hours.' });
  if (input.timezoneId !== undefined) {
    try { new Intl.DateTimeFormat('en-US', { timeZone: input.timezoneId }); }
    catch { issues.push({ field: 'timezoneId', code: 'UNKNOWN_TIMEZONE', message: 'Unknown IANA timezone identifier.' }); }
  }
  if (!input.timezoneId && input.utcOffset === undefined)
    issues.push({ field: 'timezoneId', code: 'MISSING_TIMEZONE', message: 'Supply an IANA timezone or explicit UTC offset; never assume IST.' });
  return issues;
}
