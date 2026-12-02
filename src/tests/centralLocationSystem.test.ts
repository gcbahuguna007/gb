import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDefaultLocation,
  setDefaultLocation,
  subscribeToDefaultLocation,
  DEFAULT_LOCATION_STORAGE_KEY
} from '../engine/timezoneEngine.ts';
import {
  getRecentLocations,
  recordRecentLocation,
  clearRecentLocations,
  searchSmartLocations,
  formatCityPlaceStateLine,
  areSameRecentLocation,
  MAX_RECENT_LOCATIONS,
  RECENT_LOCATIONS_STORAGE_KEY
} from '../engine/smartLocationSearchEngine.ts';
import { OFFLINE_CITIES, CityLocation } from '../engine/citiesData.ts';
import {
  saveKundliRecord,
  getSavedKundlis,
  getSavedKundliById
} from '../engine/kundliStorageEngine.ts';
import {
  calculateMonthlyHinduCalendar,
  calculateCompleteDailyPanchangDetail
} from '../engine/hinduCalendarPanchangEngine.ts';
import { calculateFestivalMuhuratScreenData } from '../engine/festivalMuhuratScreenEngine.ts';
import { calculateAuspiciousMuhurats, calculateInauspiciousTimings } from '../engine/muhuratEngine.ts';
import { calculateDailyPanchang } from '../engine/astronomy.ts';

/**
 * Mock browser localStorage + CustomEvent in Node test environment
 * to verify offline persistence across simulated app restarts.
 */
function setupMockBrowserStorage() {
  const store = new Map<string, string>();
  const listeners = new Map<string, Set<EventListener>>();

  const localStorageMock: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    }
  };

  (globalThis as any).localStorage = localStorageMock;
  (globalThis as any).window = {
    localStorage: localStorageMock,
    addEventListener(type: string, cb: EventListener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(cb);
    },
    removeEventListener(type: string, cb: EventListener) {
      listeners.get(type)?.delete(cb);
    },
    dispatchEvent(event: Event) {
      const set = listeners.get(event.type);
      if (set) {
        for (const fn of set) {
          fn(event);
        }
      }
      return true;
    }
  };

  return { store, localStorageMock };
}

test('1 & 2. Default Location Service persists in Settings and automatically applies to Panchang, Muhurat, Festivals & Puja timings', () => {
  setupMockBrowserStorage();

  const ujjain = OFFLINE_CITIES.find(c => c.name === 'Ujjain') || OFFLINE_CITIES[0];
  const dehradun = OFFLINE_CITIES.find(c => c.name === 'Dehradun') || OFFLINE_CITIES[4];

  let notifiedCity: CityLocation | null = null;
  const unsubscribe = subscribeToDefaultLocation(city => {
    notifiedCity = city;
  });

  setDefaultLocation(dehradun);
  const active = getDefaultLocation();
  assert.equal(active.name, dehradun.name);
  assert.ok(Math.abs(active.latitude - dehradun.latitude) < 0.01);
  assert.ok(Math.abs(active.longitude - dehradun.longitude) < 0.01);
  assert.equal(notifiedCity?.name, dehradun.name);

  // Verify persisted in localStorage
  const rawStored = globalThis.localStorage.getItem(DEFAULT_LOCATION_STORAGE_KEY);
  assert.ok(rawStored, 'Default Location must be saved in offline storage');

  // Verify Panchang, Muhurat, Festival & Puja timings use the selected Default Location
  const panchangDehradun = calculateCompleteDailyPanchangDetail('2026-11-08', active);
  const panchangUjjain = calculateCompleteDailyPanchangDetail('2026-11-08', ujjain);
  assert.notEqual(
    panchangDehradun.timelineChart.sunriseLabel,
    panchangUjjain.timelineChart.sunriseLabel,
    'Sunrise in Dehradun vs Ujjain must reflect the active Default Location coordinates'
  );

  const diwaliDehradun = calculateFestivalMuhuratScreenData('2026-11-08', active, null, 'दीपावली');
  const diwaliUjjain = calculateFestivalMuhuratScreenData('2026-11-08', ujjain, null, 'दीपावली');
  assert.notEqual(
    diwaliDehradun.pradoshSection.mainPujaTimeRangeHindi,
    diwaliUjjain.pradoshSection.mainPujaTimeRangeHindi,
    'Puja Muhurat timings must automatically adjust to the Default Location'
  );

  const dailyAstro = calculateDailyPanchang('2026-11-08', active.latitude, active.longitude, active.timezone, active.timezoneId);
  const shubh = calculateAuspiciousMuhurats(dailyAstro);
  const ashubh = calculateInauspiciousTimings(dailyAstro);
  assert.ok(shubh.abhijitMuhurat.length > 0);
  assert.ok(ashubh.rahuKaal.length > 0);

  const monthlyCal = calculateMonthlyHinduCalendar(2026, 11, active, 'Purnimanta', '2026-11-08');
  assert.equal(monthlyCal.cells.find(cell => cell.dateStr === '2026-11-08')?.tithiNumberAtSunrise, dailyAstro.tithi.number);

  unsubscribe();
});

test('4, 5, 6, 7 & 8. Recent Locations Manager: MRU ordering, zero duplicates, max 10 cap, single-line Place/State format, and Offline Persistence across restart', () => {
  const { store } = setupMockBrowserStorage();
  clearRecentLocations();

  // Select 12 distinct cities sequentially
  const sampleCities = OFFLINE_CITIES.slice(0, 12);
  assert.ok(sampleCities.length === 12, 'Need at least 12 offline cities for cap test');

  for (const city of sampleCities) {
    recordRecentLocation(city);
  }

  const recentAfter12 = getRecentLocations(MAX_RECENT_LOCATIONS);
  assert.equal(
    recentAfter12.length,
    10,
    'Recent List must keep at most 10 locations'
  );

  // Last selected city (index 11 in sampleCities) must be at the top (index 0)
  assert.ok(
    areSameRecentLocation(recentAfter12[0], sampleCities[11]),
    'Most recently selected location must be at index 0 (top of Recent List)'
  );

  // Re-selecting an already-present location (e.g. sampleCities[5]) must move it to index 0 without creating a duplicate
  const reselected = sampleCities[5];
  const updatedList = recordRecentLocation(reselected);
  assert.equal(updatedList.length, 10, 'Re-selecting an existing city must not increase count beyond 10');
  assert.ok(
    areSameRecentLocation(updatedList[0], reselected),
    'Re-selected city must move to the top (index 0)'
  );
  const occurrences = updatedList.filter(item => areSameRecentLocation(item, reselected)).length;
  assert.equal(occurrences, 1, 'Duplicate entries must never be created in Recent List');

  // Verify single-line "स्थान, राज्य" formatting for every item in Recent List
  for (const loc of updatedList) {
    const line = formatCityPlaceStateLine(loc);
    assert.ok(line.length > 0, 'Formatted location line must not be empty');
    assert.ok(!line.includes('\n'), 'Formatted location line must be a single line');
    assert.ok(line.includes(','), `Formatted location "${line}" must show "स्थान, राज्य" separated by comma`);
    assert.ok(Number.isFinite(loc.latitude) && Number.isFinite(loc.longitude), 'Latitude and Longitude must be valid numbers');
    assert.ok(Number.isFinite(loc.timezone), 'Timezone offset must be a valid number');
  }

  // Verify Offline Storage persistence across simulated App Restart
  const rawPersisted = store.get(RECENT_LOCATIONS_STORAGE_KEY);
  assert.ok(rawPersisted, 'Recent List must be saved in persistent offline storage');
  const parsedAfterRestart = JSON.parse(rawPersisted!);
  assert.equal(parsedAfterRestart.length, 10);
  assert.ok(areSameRecentLocation(parsedAfterRestart[0], reselected));
});

test('9 & 10. Multilingual Offline Search (Hindi, English, Hinglish) and Selection-Only Recording (searching never pollutes Recent List)', () => {
  setupMockBrowserStorage();
  clearRecentLocations();

  const initialCity = OFFLINE_CITIES[0]; // Ujjain
  recordRecentLocation(initialCity);
  const beforeSearchRecents = getRecentLocations(10);
  assert.equal(beforeSearchRecents[0].name, initialCity.name);

  // Perform searches in Hindi, English, and Hinglish
  const hindiSearch = searchSmartLocations({ query: 'उत्तरकाशी', limit: 10 });
  assert.ok(hindiSearch.length > 0, 'Hindi search for उत्तरकाशी must return results');
  assert.ok(
    hindiSearch.some(r => r.city.name.toLowerCase().includes('uttarkashi') || (r.city.hindiName || '').includes('उत्तरकाशी')),
    'Hindi search must match Uttarkashi'
  );

  const englishSearch = searchSmartLocations({ query: 'Dehradun', limit: 10 });
  assert.ok(englishSearch.length > 0, 'English search for Dehradun must return results');
  assert.ok(englishSearch.some(r => r.city.name.toLowerCase().includes('dehradun')));

  const hinglishSearch = searchSmartLocations({ query: 'banaras', limit: 10 });
  assert.ok(hinglishSearch.length > 0, 'Hinglish search for banaras must return Varanasi');
  assert.ok(
    hinglishSearch.some(r => r.city.name.toLowerCase().includes('varanasi') || (r.city.hindiName || '').includes('वाराणसी'))
  );

  // Verify that typing/searching alone NEVER added Uttarkashi, Dehradun, or Varanasi to Recent List
  const afterSearchRecents = getRecentLocations(10);
  assert.equal(
    afterSearchRecents[0].name,
    initialCity.name,
    'Searching or typing must NEVER add unselected cities to the top of Recent List'
  );

  // Only when actually selected via recordRecentLocation does it move to top of Recent List
  const selectedFromSearch = hindiSearch[0].city;
  const afterSelectRecents = recordRecentLocation(selectedFromSearch);
  assert.ok(
    areSameRecentLocation(afterSelectRecents[0], selectedFromSearch),
    'Actually selected location must move to index 0 of Recent List'
  );
});

test('11. Changing Default Location in Settings never mutates previously saved Kundlis', () => {
  setupMockBrowserStorage();

  const ujjain = OFFLINE_CITIES.find(c => c.name === 'Ujjain') || OFFLINE_CITIES[0];
  const varanasi = OFFLINE_CITIES.find(c => c.name === 'Varanasi') || OFFLINE_CITIES[1];
  const mumbai = OFFLINE_CITIES.find(c => c.name === 'Mumbai') || OFFLINE_CITIES[3];

  // Set initial Default Location to Ujjain
  setDefaultLocation(ujjain);

  // Save two Kundlis with their own specific birthplaces (Ujjain and Varanasi)
  const saved1 = saveKundliRecord({
    personName: 'गणेश बहुगुणा',
    birthDate: '1990-05-15',
    birthTime: '08:30',
    city: ujjain,
    coordinates: { latitude: ujjain.latitude, longitude: ujjain.longitude },
    timezoneId: ujjain.timezoneId,
    timezoneOffset: ujjain.timezone,
    ayanamsha: 'Lahiri'
  });
  assert.ok(saved1.success && saved1.kundli);

  const saved2 = saveKundliRecord({
    personName: 'आदित्य शर्मा',
    birthDate: '1995-10-20',
    birthTime: '14:15',
    city: varanasi,
    coordinates: { latitude: varanasi.latitude, longitude: varanasi.longitude },
    timezoneId: varanasi.timezoneId,
    timezoneOffset: varanasi.timezone,
    ayanamsha: 'Lahiri'
  });
  assert.ok(saved2.success && saved2.kundli);

  // Now change Default Location in Settings to Mumbai
  setDefaultLocation(mumbai);
  assert.equal(getDefaultLocation().name, mumbai.name);

  // Verify previously saved Kundlis still have their original birthplaces untouched!
  const reloaded1 = getSavedKundliById(saved1.kundli!.id);
  const reloaded2 = getSavedKundliById(saved2.kundli!.id);
  assert.ok(reloaded1 && reloaded2);
  assert.equal(reloaded1!.city.name, ujjain.name, 'Saved Kundli 1 birthplace must remain Ujjain');
  assert.equal(reloaded1!.coordinates.latitude, ujjain.latitude);
  assert.equal(reloaded2!.city.name, varanasi.name, 'Saved Kundli 2 birthplace must remain Varanasi');
  assert.equal(reloaded2!.coordinates.latitude, varanasi.latitude);

  const allSaved = getSavedKundlis();
  assert.equal(allSaved.length, 2);
});
