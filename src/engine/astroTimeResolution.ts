/** Offline local civil-time resolution. Never silently select a DST fold or gap. */
import { validateAstroInput, type AstroInput } from './astroInputValidation.ts';
export type TimeResolution =
  | { status: 'RESOLVED'; utcISO: string; offsetMinutes: number; method: 'IANA' | 'FIXED_OFFSET' }
  | { status: 'INVALID_INPUT' | 'AMBIGUOUS_LOCAL_TIME' | 'NONEXISTENT_LOCAL_TIME' | 'UNSUPPORTED_DATE'; candidates: readonly string[]; issues: readonly string[] };

const formatterCache = new Map<string, Intl.DateTimeFormat>();
function civilParts(date: Date, zone: string) {
  let formatter = formatterCache.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    });
    formatterCache.set(zone, formatter);
  }
  const p = Object.fromEntries(formatter.formatToParts(date)
    .filter(x => x.type !== 'literal').map(x => [x.type, x.value]));
  return p;
}
function civilString(date: Date, zone: string): string {
  const p = civilParts(date, zone);
  return `${p.year.padStart(4, '0')}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
}
function offsetSeconds(utc: number, zone: string): number {
  const p = civilParts(new Date(utc), zone);
  const civil = new Date(0);
  civil.setUTCFullYear(Number(p.year), Number(p.month) - 1, Number(p.day));
  civil.setUTCHours(Number(p.hour), Number(p.minute), Number(p.second), 0);
  const civilAsUtc = civil.getTime();
  return Math.round((civilAsUtc - utc) / 1000);
}
export function resolveBirthTimeUTC(input: AstroInput): TimeResolution {
  const errors=validateAstroInput(input);
  if(errors.length) return {status:'INVALID_INPUT',candidates:[],issues:errors.map(x=>`${x.field}:${x.code}`)};
  const local=`${input.date}T${input.time.length===5?input.time+':00':input.time}`;
  const base=Date.parse(local+'Z');
  if(!Number.isFinite(base)) return {status:'UNSUPPORTED_DATE',candidates:[],issues:['Local date is outside supported range']};
  if(!input.timezoneId) {
    const utc=base-input.utcOffset!*3600000;
    return {status:'RESOLVED',utcISO:new Date(utc).toISOString(),offsetMinutes:input.utcOffset!*60,method:'FIXED_OFFSET'};
  }
  // Derive actual offsets from the installed IANA timezone database, not a
  // 15-minute grid: historical offsets can include seconds (e.g. Kolkata).
  // Sample both sides of nearby transitions to detect DST folds and gaps.
  const offsets = new Set<number>();
  for (let hour = -48; hour <= 48; hour += 2) {
    offsets.add(offsetSeconds(base + hour * 3600000, input.timezoneId));
  }
  const matches: string[] = [];
  for (const seconds of offsets) {
    const utc = base - seconds * 1000;
    if (civilString(new Date(utc), input.timezoneId) === local) {
      matches.push(new Date(utc).toISOString());
    }
  }
  matches.sort();
  if(!matches.length)return {status:'NONEXISTENT_LOCAL_TIME',candidates:[],issues:['No matching UTC instant; DST gap or unsupported timezone transition']};
  if(matches.length>1)return {status:'AMBIGUOUS_LOCAL_TIME',candidates:matches,issues:['Multiple UTC instants; select DST fold explicitly']};
  const utcISO=matches[0];
  return {status:'RESOLVED',utcISO,offsetMinutes:(base-Date.parse(utcISO))/60000,method:'IANA'};
}
