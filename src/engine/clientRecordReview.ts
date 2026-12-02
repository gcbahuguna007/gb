/**
 * Phase 263 — Client chart registry review (advisory only).
 * A repeated name/date is NOT proof of the same person: never merge or remove
 * records automatically. The owner scope is part of every grouping key.
 */
import type { SavedKundli } from './kundliStorageEngine.ts';

export interface ClientDuplicateGroup {
  ownerId: string;
  recordIds: string[];
  personName: string;
  birthDate: string;
  kind: 'exact-chart-facts' | 'needs-human-review';
}

function cleanName(name: string): string {
  return (name || '').normalize('NFC').trim().toLocaleLowerCase('hi-IN').replace(/\s+/g, ' ');
}

const validIdentityName = (name: string) => Boolean(name && name !== 'अनाम जातक' && name !== 'unknown');

/** Only a strict, full chart-facts match may be described as identical chart data. */
function matchingChartFacts(a: SavedKundli, b: SavedKundli): boolean {
  return a.birthTime === b.birthTime &&
    a.coordinates.latitude === b.coordinates.latitude &&
    a.coordinates.longitude === b.coordinates.longitude &&
    a.timezoneId === b.timezoneId &&
    a.timezoneOffset === b.timezoneOffset &&
    a.ayanamsha === b.ayanamsha &&
    a.calculationSettings.houseSystem === b.calculationSettings.houseSystem &&
    a.calculationSettings.nodeType === b.calculationSettings.nodeType &&
    a.calculationSettings.defaultDivision === b.calculationSettings.defaultDivision;
}

/**
 * Show a possible duplicate only when both the owner and name AND birthdate
 * match. Namesakes, twins and corrected birth information require human review.
 */
export function findClientDuplicateGroups(records: readonly SavedKundli[]): ClientDuplicateGroup[] {
  const groups = new Map<string, SavedKundli[]>();
  for (const item of records) {
    const name = cleanName(item.personName);
    if (!item.id || !item.userId || !validIdentityName(name) || !/^\d{4}-\d{2}-\d{2}$/.test(item.birthDate)) continue;
    const key = JSON.stringify([item.userId, name, item.birthDate]);
    const previous = groups.get(key) || [];
    previous.push(item);
    groups.set(key, previous);
  }
  return [...groups.values()]
    .filter(items => items.length > 1)
    .map(items => ({
      ownerId: items[0].userId,
      personName: items[0].personName,
      birthDate: items[0].birthDate,
      recordIds: items.map(item => item.id),
      kind: items.slice(1).every(item => matchingChartFacts(items[0], item))
        ? 'exact-chart-facts' as const : 'needs-human-review' as const
    }))
    .sort((a, b) => a.personName.localeCompare(b.personName, 'hi'));
}

export function findPotentialClientMatches(
  records: readonly SavedKundli[],
  input: { personName: string; birthDate: string; ownerId: string; excludeId?: string }
): SavedKundli[] {
  const name = cleanName(input.personName);
  if (!validIdentityName(name) || !/^\d{4}-\d{2}-\d{2}$/.test(input.birthDate)) return [];
  return records.filter(record => record.userId === input.ownerId && record.id !== input.excludeId &&
    record.birthDate === input.birthDate && cleanName(record.personName) === name);
}
