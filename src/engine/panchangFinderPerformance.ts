/** Phase 456: finder-only bounded *in-memory* caches and streamed result merging.
 * A new Worker owns a cache per search, so location/profile/search changes cannot
 * reuse previous astronomical evidence. No data is fabricated or persisted.
 */
import type { PanchangDateSearchResult } from './panchangDateSearchEngine.ts';

export interface FinderCacheStats { hits:number; misses:number; evictions:number; entries:number; }

export class FinderBoundedCache<T> {
  private readonly entries = new Map<string,T>();
  private hits = 0;
  private misses = 0;
  private evictions = 0;
  readonly capacity:number;
  constructor(capacity: number) {
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 2048) {
      throw new Error('पंचांग खोजक की कैश-सीमा अमान्य है।');
    }
    this.capacity=capacity;
  }
  getOrCalculate(key:string, calculate:()=>T):T {
    if (this.entries.has(key)) {
      const saved = this.entries.get(key)!;
      this.entries.delete(key);
      this.entries.set(key,saved);
      this.hits++;
      return saved;
    }
    this.misses++;
    // Failed astronomy must never be cached as positive evidence.
    const value=calculate();
    if (this.entries.size >= this.capacity) {
      const oldest=this.entries.keys().next().value;
      if (oldest!==undefined) { this.entries.delete(oldest); this.evictions++; }
    }
    this.entries.set(key,value);
    return value;
  }
  get stats():FinderCacheStats {
    return {hits:this.hits,misses:this.misses,evictions:this.evictions,entries:this.entries.size};
  }
}

/** Merge retransmitted chunks by actual search-result identity, not by date.
 * One civil date can have many legitimate calendar-profile/tithi matches.
 */
export function mergeFinderResultChunks(
  existing:readonly PanchangDateSearchResult[],
  incoming:readonly PanchangDateSearchResult[]
):PanchangDateSearchResult[] {
  if (!incoming.length) return [...existing];
  const ids=new Set(existing.map(item=>item.id));
  const next=[...existing];
  for(const item of incoming){
    if (!ids.has(item.id)) {ids.add(item.id);next.push(item);}
  }
  return next;
}

/** UI renders limited groups per page, without changing or dropping match data. */
export const FINDER_GROUP_PAGE_SIZE = 20;
export const FINDER_STREAM_INTERVAL_DAYS = 12;

/** Gregorian civil weekday 0=Sunday, 6=Saturday, independent of device zone.
 * This is only a negative prefilter: passing candidates MUST still be checked
 * against the actual local Hindu sunrise weekday and astronomical evidence.
 * No user query is changed, and an unknown weekday never filters anything.
 */
export function civilWeekdayMatches(isoDate: string, weekday: number | null): boolean {
  if (weekday === null) return true;
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
    throw new Error('वार ०–६ में होना चाहिए।');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) throw new Error('अंग्रेज़ी तारीख का स्वरूप अमान्य है।');
  const ms=Date.parse(`${isoDate}T12:00:00.000Z`);
  if (!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==isoDate) {
    throw new Error('अंग्रेज़ी तारीख अमान्य है।');
  }
  return new Date(ms).getUTCDay()===weekday;
}
