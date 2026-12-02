import { CityLocation } from './citiesData.ts';
import type { PanchangTimeFormat } from './hinduCalendarPanchangEngine.ts';
import type { SamvatsaraConvention } from './astronomy.ts';
import { getActiveUser } from './authSystem.ts';

export interface KundliTabSessionState {
  isKundliGenerated: boolean;
  personName: string;
  birthDate: string;
  birthDateDisplay: string;
  birthTime: string;
  gender: 'पुरुष' | 'स्त्री' | 'अन्य';
  selectedCity: CityLocation;
  placeSearchText: string;
  /** Only true after the user selects or explicitly confirms this birthplace. */
  birthPlaceConfirmed?: boolean;
  ayanamsha: 'Lahiri' | 'Raman' | 'KP';
  houseSystem?: 'WholeSign' | 'Placidus' | 'Equal';
  nodeMode?: 'Mean' | 'True';
  firstScreenMode: 'new' | 'open' | 'prashna';
  savedKundliSearchQuery: string;
  activeKundliId: string | null;
  activeTab: string;
  activeChartTab: string;
  selectedDivision: number;
  activeDashaSystem: 'Vimshottari' | 'Yogini';
}

export interface PanchangTabSessionState {
  selectedCity: CityLocation;
  selectedDate: string;
  /** A user-selected historical date must stay fixed; 'आज' follows the local date. */
  followToday?: boolean;
  calendarYear: number;
  calendarMonth: number;
  viewMode: 'calendar' | 'detail';
  lunarMonthSystem: 'Purnimanta' | 'Amanta';
  timeFormat: PanchangTimeFormat;
  samvatsaraConvention: SamvatsaraConvention;
}

const scrollPositionMap = new Map<string, number>();
let kundliSessionState: KundliTabSessionState | null = null;
let kundliSessionOwnerId: string | null = null;
let panchangSessionState: PanchangTabSessionState | null = null;

const getCurrentKundliSessionOwner = (): string => getActiveUser()?.id ?? 'guest_local';

export function saveTabScrollPosition(screenKey: string, scrollTop: number): void {
  if (!screenKey) return;
  scrollPositionMap.set(screenKey, Math.max(0, Math.round(scrollTop || 0)));
}

export function getTabScrollPosition(screenKey: string): number {
  if (!screenKey) return 0;
  return scrollPositionMap.get(screenKey) ?? 0;
}

export function saveKundliSessionState(state: KundliTabSessionState): void {
  kundliSessionState = { ...state };
  kundliSessionOwnerId = getCurrentKundliSessionOwner();
}

export function getKundliSessionState(): KundliTabSessionState | null {
  if (kundliSessionOwnerId !== getCurrentKundliSessionOwner()) return null;
  return kundliSessionState ? { ...kundliSessionState } : null;
}

/**
 * Enter Kundli from an explicit Home/module click as a fresh chart view while keeping
 * the birth data and selected saved Kundli intact. The screen can then
 * recompute the same authoritative chart using the retained calculation options.
 */
export function resetKundliViewForFreshEntry(): void {
  if (!kundliSessionState || kundliSessionOwnerId !== getCurrentKundliSessionOwner()) return;
  kundliSessionState = {
    ...kundliSessionState,
    activeTab: 'Charts',
    activeChartTab: 'paramparik',
    selectedDivision: 1,
    activeDashaSystem: 'Vimshottari',
    savedKundliSearchQuery: '',
    firstScreenMode: kundliSessionState.isKundliGenerated
      ? kundliSessionState.firstScreenMode
      : 'new'
  };
}

export function savePanchangSessionState(state: PanchangTabSessionState): void {
  panchangSessionState = { ...state };
}

export function getPanchangSessionState(): PanchangTabSessionState | null {
  return panchangSessionState ? { ...panchangSessionState } : null;
}

export function clearAllTabSessions(): void {
  scrollPositionMap.clear();
  kundliSessionState = null;
  kundliSessionOwnerId = null;
  panchangSessionState = null;
}

export function syncDefaultLocationInTabSessions(newDefaultCity: CityLocation, cleanPlaceLabel?: string): void {
  if (!newDefaultCity) return;
  if (panchangSessionState) {
    panchangSessionState = {
      ...panchangSessionState,
      selectedCity: newDefaultCity
    };
  }
  if (getKundliSessionState() && kundliSessionState && !kundliSessionState.activeKundliId && !kundliSessionState.isKundliGenerated) {
    kundliSessionState = {
      ...kundliSessionState,
      selectedCity: newDefaultCity,
      placeSearchText: cleanPlaceLabel || newDefaultCity.hindiName || newDefaultCity.name,
      birthPlaceConfirmed: false
    };
  }
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('jyotish_default_location_changed', (e: Event) => {
    const customEvent = e as CustomEvent<CityLocation>;
    if (customEvent?.detail) {
      syncDefaultLocationInTabSessions(customEvent.detail);
    }
  });
}

