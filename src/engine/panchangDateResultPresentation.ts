/**
 * Phase 455: presentation-only helpers for the Panchang Date Finder.
 * No date calculation or calendar convention is inferred here. All displayed
 * profiles originate from search results already evaluated by the Worker.
 */
import type { PanchangDateSearchResult } from './panchangDateSearchEngine.ts';
import { toHindiDigits } from './panchangDateFinderEngine.ts';

export interface PanchangSearchDateGroup {
  isoDate: string;
  weekday: string;
  matches: PanchangDateSearchResult[];
}

/** Stable date grouping: never merge distinct profile/tithi evidence. */
export function groupPanchangSearchResults(
  results: readonly PanchangDateSearchResult[]
): PanchangSearchDateGroup[] {
  const groups = new Map<string, PanchangSearchDateGroup>();
  const seen = new Set<string>();
  for (const item of results) {
    // Ignore exact retransmission duplicates, but not valid profile alternatives.
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    let group = groups.get(item.isoDate);
    if (!group) {
      group = { isoDate: item.isoDate, weekday: item.weekday, matches: [] };
      groups.set(item.isoDate, group);
    }
    group.matches.push(item);
  }
  return [...groups.values()].sort((a, b) => a.isoDate.localeCompare(b.isoDate));
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

/** Local civil date and time derived from the same IANA zone as the result. */
export function formatPanchangLocalInstant(utcMs: number, timezoneId: string): string {
  if (!Number.isFinite(utcMs) || !timezoneId.trim()) return 'स्थानीय समय उपलब्ध नहीं';
  try {
    let formatter = formatterCache.get(timezoneId);
    if (!formatter) {
      const options: Intl.DateTimeFormatOptions = {
        timeZone: timezoneId, calendar: 'gregory', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
      };
      // Some older Android WebViews lack shortOffset. Local civil time must
      // still work there; IANA zone name is printed independently.
      try { formatter = new Intl.DateTimeFormat('en-GB', { ...options, timeZoneName: 'shortOffset' }); }
      catch { formatter = new Intl.DateTimeFormat('en-GB', options); }
      formatterCache.set(timezoneId, formatter);
    }
    const parts = Object.fromEntries(formatter.formatToParts(new Date(utcMs))
      .filter(part => part.type !== 'literal').map(part => [part.type, part.value]));
    if (!parts.day || !parts.month || !parts.year || !parts.hour || !parts.minute) {
      return 'स्थानीय समय उपलब्ध नहीं';
    }
    const civil = `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`;
    // Some runtimes do not emit a zone abbreviation; the IANA ID is still explicit.
    const offset = parts.timeZoneName?.replace(/^GMT/, 'UTC') ?? '';
    return `${toHindiDigits(civil)} ${toHindiDigits(offset)} (${timezoneId})`.trim();
  } catch {
    return 'स्थानीय समय उपलब्ध नहीं';
  }
}

/** Display-only explanation; does not change a user's chosen tithi basis. */
export function alternativeTithiBasisLabel(basis: string): string | null {
  if (basis === 'sunrise') return 'सूर्योदय-दिवस में व्याप्त तिथि से पुनः खोजें';
  if (basis === 'sunriseDay') return 'निश्चित स्थानीय समय पर खोजें';
  return null;
}
