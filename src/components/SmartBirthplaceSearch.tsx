/**
 * Smart Offline Birthplace Search Component (स्मार्ट जन्मस्थान खोज — Full-Screen Page)
 * Central Shared Location Picker for:
 * - Settings Default Location ("डिफ़ॉल्ट स्थान")
 * - New Kundli Birthplace ("जन्मस्थान")
 * - Kundli Matchmaking Groom & Bride Birthplace ("वर / वधू जन्मस्थान")
 * - Panchang, Muhurat & Sankalp Location Selection
 *
 * Key Capabilities:
 * - Opens a dedicated Full-Screen "जन्मस्थान खोजें" page on click
 * - Displays "हाल में चुने गए स्थान" (last 10 distinct locations) directly below the search box
 * - Each Recent Location row renders on a single line ("स्थान, राज्य") with strict 40–44px row height (42px)
 * - Instant auto-fill of Birthplace, Latitude, Longitude & Timezone and immediate return to form on selection
 * - Offline multilingual search in Hindi, English & Hinglish
 * - Only records actually selected locations (never typed or searched strings)
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useFullscreenDialogFocus } from '../hooks/useFullscreenDialogFocus.ts';
import { CityLocation } from '../engine/citiesData.ts';
import {
  searchSmartLocations,
  recordRecentLocation,
  getRecentLocations,
  subscribeToRecentLocations,
  formatCityPlaceStateLine,
  areSameRecentLocation,
  MAX_RECENT_LOCATIONS,
  RankedLocationResult
} from '../engine/smartLocationSearchEngine.ts';
import {
  getCurrentDeviceLocation,
  validateCoordinates
} from '../engine/timezoneEngine.ts';
import { getIndianStatesList, getIndianDistrictsForState } from '../engine/locationDatabase.ts';
import { getPunjabDistrictPlaces, convertPunjabBirthplace } from '../engine/punjabBirthplaces.ts';
import { searchBundledIndiaBirthplaces, type IndiaBirthplaceMatch } from '../engine/indiaBundledBirthplaces.ts';
import { searchInternationalBirthplaces, type InternationalBirthplaceMatch } from '../engine/internationalBundledBirthplaces.ts';
import {
  BIRTHPLACE_COUNTRIES, convertIndiaBirthplace, convertInternationalBirthplace,
  getBirthplaceHierarchyManifest, getBirthplaceRegions, matchesBirthplaceRegion,
  matchesGeoNamesDistrict, normalizeBirthplaceForSelection,
  type BirthplaceCountryCode, type BirthplaceHierarchyManifest
} from '../engine/birthplaceHierarchyEngine.ts';
import {
  MapPin,
  Search,
  Navigation,
  SlidersHorizontal,
  Check,
  X,
  Clock
} from 'lucide-react';

export interface SmartBirthplaceSearchProps {
  selectedCity: CityLocation;
  onSelectCity: (city: CityLocation) => void;
  searchText?: string;
  onSearchTextChange?: (val: string) => void;
  selectedCleanLabel?: string;
  resultsTestId?: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  testIdPrefix?: string;
  placeholder?: string;
  compactTrigger?: boolean;
  pageTitle?: string;
  hideTrigger?: boolean;
}

/**
 * Resolves authoritative latitude, longitude, and timezone for any selected city
 * and verifies that coordinates are within valid geographic bounds (-90..90, -180..180).
 */
function verifyAndResolveCoordinates(city: CityLocation): CityLocation {
  // Fail closed. Never replace an invalid place with Ujjain's coordinates or India's timezone.
  return normalizeBirthplaceForSelection(city);
}

type ExpandedBirthplaceResult = {
  city: CityLocation;
  districtCode: string;
  source: 'curated' | 'geonames';
};

function birthplaceContext(city: CityLocation, districtCode = ''): string {
  const parts = [
    city.districtHindi || city.district || (districtCode ? `जिला कोड ${districtCode} (GeoNames)` : 'जिला उपलब्ध नहीं'),
    city.stateHindi || city.state || 'राज्य की पुष्टि करें',
    city.countryHindi || city.country || 'देश की पुष्टि करें'
  ];
  return parts.join(' · ');
}

export const SmartBirthplaceSearch: React.FC<SmartBirthplaceSearchProps> = ({
  selectedCity,
  onSelectCity,
  isOpen,
  onOpenChange,
  testIdPrefix = 'kundli-first-pob',
  placeholder = 'स्थान खोजें (हिंदी, English, Hinglish)...',
  compactTrigger = false,
  pageTitle = 'जन्मस्थान खोजें',
  hideTrigger = false
}) => {
  const [query, setQuery] = useState<string>('');
  const [recentLocations, setRecentLocations] = useState<CityLocation[]>(() =>
    getRecentLocations(MAX_RECENT_LOCATIONS)
  );
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [gpsErrorMsg, setGpsErrorMsg] = useState<string>('');
  const [showCustomForm, setShowCustomForm] = useState<boolean>(false);
  const [countryCode, setCountryCode] = useState<BirthplaceCountryCode>('ALL');
  const [stateCode, setStateCode] = useState('');
  const [districtSelection, setDistrictSelection] = useState('');
  const [hierarchyManifest, setHierarchyManifest] = useState<BirthplaceHierarchyManifest | null>(null);
  const [bundledIndia, setBundledIndia] = useState<IndiaBirthplaceMatch[]>([]);
  const [bundledInternational, setBundledInternational] = useState<InternationalBirthplaceMatch[]>([]);
  const [bundledLoading, setBundledLoading] = useState(false);
  const [bundledError, setBundledError] = useState('');
  const [selectionError, setSelectionError] = useState('');

  // Custom coordinate state
  const [customName, setCustomName] = useState<string>('');
  const [customPunjabPlace, setCustomPunjabPlace] = useState<{district:string;districtHindi:string}|null>(null);
  const [customLat, setCustomLat] = useState<string>(String(selectedCity.latitude));
  const [customLon, setCustomLon] = useState<string>(String(selectedCity.longitude));
  const [customTz, setCustomTz] = useState<string>(String(selectedCity.timezone));
  const [customError, setCustomError] = useState<string>('');

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const birthplaceDialogRef = useRef<HTMLDivElement | null>(null);
  useFullscreenDialogFocus(isOpen, birthplaceDialogRef, () => onOpenChange(false));

  // Keep Recent List synchronized across all pickers and storage updates
  useEffect(() => {
    setRecentLocations(getRecentLocations(MAX_RECENT_LOCATIONS));
    const unsubscribe = subscribeToRecentLocations((updated) => {
      setRecentLocations(updated.slice(0, MAX_RECENT_LOCATIONS));
    });
    return unsubscribe;
  }, []);

  // Reset search query and refresh Recent List when the full-screen page opens
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setRecentLocations(getRecentLocations(MAX_RECENT_LOCATIONS));
      setShowCustomForm(false);
      setGpsStatus('idle');
      setGpsErrorMsg('');
      setSelectionError('');
      setCustomPunjabPlace(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void getBirthplaceHierarchyManifest().then(manifest => {
      if (active) setHierarchyManifest(manifest);
    });
    return () => { active = false; };
  }, [isOpen]);

  // Escape and focus containment are handled by the shared stacked-dialog hook.

  const trimmedQuery = query.trim();
  const regions = useMemo(() => getBirthplaceRegions(hierarchyManifest, countryCode), [hierarchyManifest, countryCode]);
  const selectedRegion = regions.find(region => region.code === stateCode);
  const selectedStateName = selectedRegion?.name || '';
  const indiaDistrictNames = useMemo(() => {
    if (countryCode !== 'IN' || !selectedStateName) return [];
    const state = getIndianStatesList().find(item => item.stateEn === selectedStateName);
    return getIndianDistrictsForState(state?.stateCode).filter(d => d.state === selectedStateName);
  }, [countryCode, selectedStateName]);

  const punjabDistrict = countryCode==='IN' && selectedStateName==='Punjab' && districtSelection.startsWith('lgd:')
    ? districtSelection.slice(4) : '';
  const punjabDistrictPlaces = useMemo(() => punjabDistrict ? getPunjabDistrictPlaces(punjabDistrict) : [], [punjabDistrict]);

  useEffect(() => {
    if (!isOpen || trimmedQuery.length < 2) {
      setBundledIndia([]);
      setBundledInternational([]);
      setBundledLoading(false);
      return;
    }
    let active = true;
    setBundledLoading(true);
    setBundledError('');
    setBundledIndia([]);
    setBundledInternational([]);
    const timer = window.setTimeout(() => {
      void Promise.all([
        countryCode === 'ALL' || countryCode === 'IN'
          ? searchBundledIndiaBirthplaces(trimmedQuery, countryCode === 'IN' ? selectedStateName : '', 100,
            districtSelection.startsWith('geo:') ? districtSelection.slice(4) : '')
          : Promise.resolve([]),
        countryCode === 'IN' ? Promise.resolve([])
          : searchInternationalBirthplaces(trimmedQuery, countryCode, 100, stateCode,
            districtSelection.startsWith('geo:') ? districtSelection.slice(4) : '')
      ]).then(([india, international]) => {
        if (!active) return;
        setBundledIndia(india);
        setBundledInternational(international);
      }).catch(error => {
        if (!active) return;
        setBundledIndia([]);
        setBundledInternational([]);
        setBundledError(error instanceof Error ? error.message : 'ऑफ़लाइन सूची पढ़ी नहीं जा सकी।');
      }).finally(() => { if (active) setBundledLoading(false); });
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [isOpen, trimmedQuery, countryCode, selectedStateName, stateCode, districtSelection]);

  // Offline search across Hindi, English & Hinglish (never modifies Recent List while typing/searching)
  const rankedSearchResults = useMemo(() => {
    const base = searchSmartLocations({
      query: trimmedQuery,
      limit: 80,
      countryFilter: countryCode === 'IN' ? 'INDIA' : countryCode === 'ALL' ? 'ALL' : 'INTERNATIONAL'
    });
    return base.filter(result => {
      if (districtSelection.startsWith('geo:')) return false;
      return matchesBirthplaceRegion(result.city, countryCode, selectedStateName,
        districtSelection.startsWith('lgd:') ? districtSelection.slice(4) : '');
    }).slice(0, 30);
  }, [trimmedQuery, countryCode, selectedStateName, districtSelection]);

  const expandedResults = useMemo<ExpandedBirthplaceResult[]>(() => {
    const seen = new Set<string>();
    const results: ExpandedBirthplaceResult[] = [];
    const add = (result: ExpandedBirthplaceResult) => {
      const id = result.city.locationId || `${result.city.country}:${result.city.state}:${result.city.name}:${result.city.latitude}:${result.city.longitude}`;
      if (!seen.has(id)) { seen.add(id); results.push(result); }
    };
    rankedSearchResults.forEach(result => add({ city: result.city, districtCode: '', source: 'curated' }));
    if (districtSelection.startsWith('lgd:')) return results;
    bundledIndia.forEach(item => {
      if (countryCode !== 'ALL' && countryCode !== 'IN') return;
      if (selectedStateName && item.stateName !== selectedStateName) return;
      if (!matchesGeoNamesDistrict(item.districtCode, districtSelection)) return;
      add({ city: convertIndiaBirthplace(item), districtCode: item.districtCode, source: 'geonames' });
    });
    bundledInternational.forEach(item => {
      if (countryCode !== 'ALL' && countryCode !== item.countryCode) return;
      if (stateCode && item.admin1Code !== stateCode) return;
      if (!matchesGeoNamesDistrict(item.admin2Code, districtSelection)) return;
      try { add({ city: convertInternationalBirthplace(item), districtCode: item.admin2Code, source: item.source==='curated'?'curated':'geonames' }); }
      catch { /* Invalid timezone/coords never become selectable Kundli places. */ }
    });
    return results.slice(0, 100);
  }, [rankedSearchResults, bundledIndia, bundledInternational, countryCode, selectedStateName, stateCode, districtSelection]);

  const handleChooseCity = (city: CityLocation) => {
    try {
      const finalCity = verifyAndResolveCoordinates(city);
      // Apply the verified selection and return immediately. Updating the
      // "recent places" convenience list must never block a valid selection.
      onSelectCity(finalCity);
      setQuery('');
      onOpenChange(false);
      try {
        setRecentLocations(recordRecentLocation(finalCity));
      } catch {
        // A storage/index failure must not undo the selected birthplace.
      }
    } catch (error) {
      setSelectionError(error instanceof Error ? error.message : 'यह स्थान चुनना सुरक्षित नहीं है।');
    }
  };

  // Missing settlement reference points are NOT replaced with a district centre.
  const handlePunjabAdminWithoutCoordinates = (entry: {name:string;district:string;districtHindi:string}) => {
    setCustomPunjabPlace({district:entry.district,districtHindi:entry.districtHindi});
    setCustomName(entry.name);
    setCustomLat(''); setCustomLon(''); setCustomTz('5.5');
    setCustomError('इस नाम के सटीक संदर्भ निर्देशांक उपलब्ध नहीं हैं। वास्तविक जन्मस्थान का अक्षांश और देशांतर दर्ज करें।');
    setShowCustomForm(true);
  };

  const handleChooseRankedResult = (res: RankedLocationResult) => {
    handleChooseCity(res.city);
  };

  // The user has explicitly chosen this exact row. Its state, district and
  // coordinates are already shown alongside the name; a second confirmation
  // would block the required one-tap return to the birth-details form.
  const handleChooseExpandedResult = (item: ExpandedBirthplaceResult) => {
    setSelectionError('');
    handleChooseCity(item.city);
  };

  const handleDetectGps = async () => {
    setGpsStatus('loading');
    setGpsErrorMsg('');
    try {
      const loc = await getCurrentDeviceLocation();
      setGpsStatus('idle');
      handleChooseCity(loc);
    } catch (err) {
      setGpsStatus('error');
      setGpsErrorMsg(err instanceof Error ? err.message : 'GPS स्थान प्राप्त नहीं हो सका।');
    }
  };

  const handleApplyCustomCoords = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError('');
    const latNum = customLat.trim() ? Number(customLat) : Number.NaN;
    const lonNum = customLon.trim() ? Number(customLon) : Number.NaN;
    const tzNum = customTz.trim() ? Number(customTz) : Number.NaN;

    const check = validateCoordinates(latNum, lonNum);
    if (!check.valid) {
      setCustomError(check.error || 'अमान्य अक्षांश/देशांतर।');
      return;
    }
    if (Math.abs(latNum) < 0.0001 && Math.abs(lonNum) < 0.0001) {
      setCustomError('0°, 0° एक असत्यापित संदर्भ-बिंदु है। वास्तविक जन्मस्थान भरें।');
      return;
    }
    if (!Number.isFinite(tzNum) || tzNum < -14 || tzNum > 14) {
      setCustomError('समय-क्षेत्र -14 से +14 के मध्य होना चाहिए।');
      return;
    }

    const label = customName.trim() || `कस्टम स्थान (${latNum.toFixed(2)}°, ${lonNum.toFixed(2)}°)`;
    const customCity: CityLocation = {
      locationId: `CUSTOM-${latNum.toFixed(4)}-${lonNum.toFixed(4)}`,
      name: label,
      hindiName: label,
      // Explicitly selected Punjab administrative context is known. Do not infer
      // the context for generic custom coordinates chosen without such a selection.
      ...(customPunjabPlace ? {
        district:customPunjabPlace.district,districtHindi:customPunjabPlace.districtHindi,
        state:'Punjab',stateHindi:'पंजाब',country:'India',countryHindi:'भारत'
      } : {state:'User supplied',stateHindi:'स्वयं दर्ज निर्देशांक',country:'User supplied',countryHindi:'स्वयं दर्ज'}),
      latitude: Number(latNum.toFixed(4)),
      longitude: Number(lonNum.toFixed(4)),
      timezone: tzNum,
      // Official IANA zone only when the user explicitly selected Punjab.
      // Generic custom coordinates still retain only the user-entered UTC offset.
      timezoneId: customPunjabPlace ? 'Asia/Kolkata' : '',
      isCustom: true
    };

    handleChooseCity(customCity);
    setShowCustomForm(false);
  };

  const displayTriggerText = formatCityPlaceStateLine(selectedCity);

  // Full-Screen "जन्मस्थान खोजें" Page Content
  const fullScreenSearchPage = isOpen ? (
    <div
      data-testid={`${testIdPrefix}-fullscreen-page`}
      ref={birthplaceDialogRef}
      className="fixed inset-0 z-[9999] bg-[#F4FBF9] flex flex-col w-full h-full overflow-hidden font-devanagari"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      role="dialog"
      aria-modal="true"
      aria-label={pageTitle}
    >
      {/* Top App Bar */}
      <div className="bg-linear-to-r from-[#0B3B38] via-[#0F766E] to-[#115E59] text-white px-3 py-2.5 flex items-center justify-between gap-2 shrink-0 shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            data-testid={`${testIdPrefix}-close-btn`}
            data-dialog-initial-focus
            onClick={() => onOpenChange(false)}
            className="w-11 h-11 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
            aria-label="बंद करें"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h2
              className="text-base sm:text-lg font-extrabold tracking-wide leading-tight truncate text-white"
              style={{ fontWeight: 700 }}
            >
              {pageTitle}
            </h2>
          </div>
        </div>

        {/* GPS & Custom Coordinates Quick Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid={`${testIdPrefix}-gps-btn`}
            onClick={handleDetectGps}
            disabled={gpsStatus === 'loading'}
            className="min-h-11 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
            style={{ fontWeight: 700 }}
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>{gpsStatus === 'loading' ? 'खोज...' : 'GPS (समय-क्षेत्र जाँचें)'}</span>
          </button>

          <button
            type="button"
            data-testid={`${testIdPrefix}-custom-toggle`}
            onClick={() => {
              setCustomPunjabPlace(null);
              setCustomError('');
              setShowCustomForm((prev) => !prev);
              setCustomLat(String(selectedCity.latitude));
              setCustomLon(String(selectedCity.longitude));
              setCustomTz(String(selectedCity.timezone));
            }}
            className={`min-h-11 px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer ${
              showCustomForm
                ? 'bg-[#D97706] text-white'
                : 'bg-white/15 hover:bg-white/25 text-white'
            }`}
            style={{ fontWeight: 700 }}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>अक्षांश</span>
          </button>
        </div>
      </div>

      {/* Top Search Box Bar */}
      <div className="bg-white px-3 py-2.5 border-b border-[#E2ECE8] shrink-0 shadow-2xs">
        <p className="mb-2 text-xs font-semibold text-[#526B67]">शहर या कस्बा खोजें।</p>
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-[#0F766E] absolute left-3.5 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            role="searchbox"
            aria-label="जन्मस्थान खोजें"
            data-testid={`${testIdPrefix}-search-input`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            style={{ fontWeight: 700 }}
            className="w-full min-h-12 pl-10 pr-9 py-2.5 bg-[#F6FBF9] border-2 border-[#0F766E]/40 focus:border-[#0F766E] rounded-xl text-sm font-bold text-[#163B39] placeholder:text-[#688784] outline-hidden transition-colors"
          />
          {query && (
            <button
              type="button"
              aria-label="खोज साफ़ करें"
              data-testid={`${testIdPrefix}-clear-btn`}
              onClick={() => {
                setQuery('');
                searchInputRef.current?.focus();
              }}
              className="absolute right-0 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-lg text-[#4A6B68] hover:text-[#163B39] hover:bg-[#E2ECE8]/60 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Administrative context is applied before searching any bundled shard. */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mt-2" data-testid={`${testIdPrefix}-hierarchy-filters`}>
          <label className="min-w-0 text-[10px] font-bold text-[#4A6B68]">
            देश
            <select data-testid={`${testIdPrefix}-country-filter`} aria-label="देश चुनें" value={countryCode}
              onChange={event => { setCountryCode(event.target.value as BirthplaceCountryCode); setStateCode(''); setDistrictSelection(''); }}
              className="mt-0.5 w-full min-h-11 px-2 py-2 rounded-lg border border-[#99D5CB] bg-[#F6FBF9] text-xs font-bold text-[#163B39]">
              {BIRTHPLACE_COUNTRIES.map(country => <option key={country.code} value={country.code}>{country.label}</option>)}
            </select>
          </label>
          <label className="min-w-0 text-[10px] font-bold text-[#4A6B68]">
            राज्य / प्रान्त
            <select data-testid={`${testIdPrefix}-state-filter`} aria-label="राज्य या प्रान्त चुनें" value={stateCode}
              disabled={countryCode === 'ALL' || !regions.length}
              onChange={event => { setStateCode(event.target.value); setDistrictSelection(''); }}
              className="mt-0.5 w-full min-h-11 px-2 py-2 rounded-lg border border-[#99D5CB] bg-[#F6FBF9] text-xs font-bold text-[#163B39] disabled:opacity-50">
              <option value="">सभी राज्य / प्रान्त</option>
              {regions.map(region => <option key={region.code} value={region.code}>{region.label}</option>)}
            </select>
          </label>
          <label className="min-w-0 text-[10px] font-bold text-[#4A6B68] col-span-2 sm:col-span-1">
            जिला / काउंटी
            <select data-testid={`${testIdPrefix}-district-filter`} aria-label="जिला या काउंटी चुनें" value={districtSelection}
              disabled={!stateCode}
              onChange={event => { setDistrictSelection(event.target.value); }}
              className="mt-0.5 w-full min-h-11 px-2 py-2 rounded-lg border border-[#99D5CB] bg-[#F6FBF9] text-xs font-bold text-[#163B39] disabled:opacity-50">
              <option value="">सभी जिले / काउंटी</option>
              {indiaDistrictNames.map(d => <option key={`${d.stateCode}:${d.name}`} value={`lgd:${d.name}`}>
                {d.hindiName} ({d.name}) — जिला
              </option>)}
              {(selectedRegion?.districts || []).map(code => <option key={`geo:${code}`} value={`geo:${code}`}>
                GeoNames जिला कोड {code}
              </option>)}
            </select>
          </label>
        </div>
        {districtSelection.startsWith('geo:') && (
          <p className="mt-1 text-[10px] text-amber-700">यह GeoNames का जिला-कोड है, भारतीय LGD कोड नहीं। नाम की पुष्टि स्थान चुनते समय करें।</p>
        )}
        {districtSelection.startsWith('lgd:') && (
          null
        )}
        {selectionError && <p role="alert" className="mt-2 rounded-lg bg-red-50 border border-red-200 p-2 text-xs font-bold text-red-700">{selectionError}</p>}
        {/* GPS Error Banner */}
        {gpsStatus === 'error' && gpsErrorMsg && (
          <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-[11px] font-bold text-red-700">
            {gpsErrorMsg}
          </div>
        )}

        {/* Custom Coordinates Collapsible Drawer */}
        {showCustomForm && (
          <div
            data-testid={`${testIdPrefix}-custom-form`}
            className="mt-2 p-2.5 rounded-xl bg-[#F6FBF9] border border-[#0F766E]/30 space-y-2"
          >
            <div className="grid grid-cols-3 gap-1.5">
              <div>
                <label className="block text-[10px] font-bold text-[#4A6B68] mb-0.5">अक्षांश (Lat)</label>
                <input
                  type="number"
                  step="any"
                  data-testid={`${testIdPrefix}-custom-lat`}
                  value={customLat}
                  onChange={(e) => setCustomLat(e.target.value)}
                  className="w-full px-2 py-1 text-xs font-bold bg-white border border-[#E2ECE8] rounded-lg text-[#163B39]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[#4A6B68] mb-0.5">देशांतर (Lon)</label>
                <input
                  type="number"
                  step="any"
                  data-testid={`${testIdPrefix}-custom-lon`}
                  value={customLon}
                  onChange={(e) => setCustomLon(e.target.value)}
                  className="w-full px-2 py-1 text-xs font-bold bg-white border border-[#E2ECE8] rounded-lg text-[#163B39]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[#4A6B68] mb-0.5">UTC ऑफसेट</label>
                <input
                  type="number"
                  step="0.25"
                  data-testid={`${testIdPrefix}-custom-tz`}
                  value={customTz}
                  onChange={(e) => setCustomTz(e.target.value)}
                  className="w-full px-2 py-1 text-xs font-bold bg-white border border-[#E2ECE8] rounded-lg text-[#163B39]"
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                placeholder="कस्टम स्थान का नाम (वैकल्पिक)"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="flex-1 px-2.5 py-1 text-xs font-bold bg-white border border-[#E2ECE8] rounded-lg text-[#163B39]"
              />
              <button
                type="button"
                data-testid={`${testIdPrefix}-custom-apply`}
                onClick={handleApplyCustomCoords}
                className="px-3 py-1 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold cursor-pointer shrink-0"
              >
                लागू करें
              </button>
            </div>
            {customError && (
              <p className="text-[11px] font-bold text-red-600">{customError}</p>
            )}
            <p className="text-[10px] text-amber-800">स्वयं दर्ज UTC ऑफसेट स्थिर है; जिस जन्मतिथि में DST लागू था, उसकी सही ऐतिहासिक गणना के लिए IANA समय-क्षेत्र वाला सूचीबद्ध स्थान चुनें।</p>
          </div>
        )}
      </div>

      {/* Main Scrollable List Area */}
      <div
        role="listbox"
        data-testid={`${testIdPrefix}-dropdown`}
        className="flex-1 overflow-y-auto overscroll-contain bg-white divide-y divide-[#E2ECE8]/70"
      >
        {/* 1. Search Results (shown at top when user types a query in Hindi, English, or Hinglish) */}
        {trimmedQuery.length > 0 && (
          <div data-testid={`${testIdPrefix}-search-results-section`}>
            <div className="px-3 py-1.5 bg-[#F6FBF9] border-b border-[#E2ECE8] flex items-center justify-between">
              <span
                className="text-[11px] font-extrabold text-[#0F766E] tracking-wide"
                style={{ fontWeight: 700 }}
              >
                खोज परिणाम ({expandedResults.length})
              </span>
              <span className="text-[10px] font-bold text-[#4A6B68]">
                हिंदी • English • Hinglish
              </span>
            </div>

            {bundledLoading && <p role="status" className="px-3 py-2 text-xs text-[#0F766E]">भारत एवं विदेश की ऑफ़लाइन स्थान-सूची खोज रहे हैं…</p>}
            {bundledError && <p role="alert" className="px-3 py-2 text-xs text-red-700">{bundledError}</p>}
            {expandedResults.length === 0 && !bundledLoading ? (
              <div className="p-6 text-center space-y-2">
                <p
                  className="text-sm font-bold text-[#4A6B68]"
                  style={{ fontWeight: 700 }}
                >
                  "{trimmedQuery}" से कोई स्थान नहीं मिला।
                </p>
                <button
                  type="button"
                  onClick={() => setShowCustomForm(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#CCFBF1]/60 text-[#0F766E] text-xs font-bold hover:bg-[#CCFBF1] cursor-pointer"
                  style={{ fontWeight: 700 }}
                >
                  + कस्टम अक्षांश/देशांतर दर्ज करें
                </button>
              </div>
            ) : (
              expandedResults.map((res, idx) => {
                const isSelected = areSameRecentLocation(res.city, selectedCity);
                const singleLineText = formatCityPlaceStateLine(res.city);

                return (
                  <button
                    key={
                      res.city.locationId ||
                      `${res.city.name}-${res.city.latitude}-${res.city.longitude}-${idx}`
                    }
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-testid={`${testIdPrefix}-option-${idx}`}
                    data-location-line={singleLineText}
                    onClick={() => handleChooseExpandedResult(res)}
                    className={`w-full px-3 min-h-[60px] py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer border-b border-[#E2ECE8]/50 ${
                      isSelected ? 'bg-[#CCFBF1]/45' : 'hover:bg-[#F6FBF9] active:bg-[#CCFBF1]/30'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                      <MapPin className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                      <span className="min-w-0 flex flex-col gap-0.5">
                        <span className="text-[13px] font-bold text-[#163B39] truncate" style={{ fontWeight: 700 }}>{res.city.hindiName || res.city.name} ({res.city.name})</span>
                        <span className="text-[11px] text-[#4A6B68] truncate">{birthplaceContext(res.city, res.districtCode)}</span>
                        <span className="text-[10px] text-[#4A6B68] truncate">{res.city.latitude.toFixed(4)}°, {res.city.longitude.toFixed(4)}° · {res.city.timezoneId || 'मैनुअल UTC'}{res.source === 'geonames' ? ' · GeoNames' : res.city.locationId?.startsWith('CURATED-WORLD-') ? ' · शहर-केंद्र (अनुमानित)' : ''}</span>
                      </span>
                    </div>
                    {isSelected && (
                      <Check className="w-4 h-4 text-[#0F766E] shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        )}

        {/* Punjab uses the SAME country/state/district filters and existing city-row style.
            No separate page or change to the form's CityLocation contract. */}
        {punjabDistrict && !trimmedQuery && (
          <section data-testid={`${testIdPrefix}-punjab-district-places`} aria-label="पंजाब की तहसीलें, उप-तहसीलें और कस्बे">
            <div className="px-3 py-1.5 bg-[#F6FBF9] border-b border-[#E2ECE8]">
              <span className="text-[11px] font-extrabold text-[#0F766E]">{punjabDistrict} — {punjabDistrictPlaces.length} स्थान · तहसील / उप-तहसील / कस्बे</span>
            </div>
            {punjabDistrictPlaces.map(entry => (
              <button key={`${entry.district}-${entry.name}-${entry.kind}`} type="button" role="option"
                aria-selected={false}
                data-testid={`${testIdPrefix}-punjab-place-${entry.kind}-${entry.name.replace(/[^a-z0-9]/gi,'-').toLowerCase()}`}
                onClick={() => entry.latitude !== undefined && entry.longitude !== undefined
                  ? handleChooseCity(convertPunjabBirthplace(entry))
                  : handlePunjabAdminWithoutCoordinates(entry)}
                className="w-full px-3 min-h-[55px] py-2 text-left flex items-center gap-2 hover:bg-[#F6FBF9] active:bg-[#CCFBF1]/30 border-b border-[#E2ECE8]/50 cursor-pointer">
                <MapPin className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <span className="text-[13px] font-bold text-[#163B39] truncate">{entry.hindiName} ({entry.name})</span>
                  <span className="text-[11px] text-[#4A6B68]">
                    {entry.kind==='tehsil'?'तहसील':entry.kind==='sub-tehsil'?'उप-तहसील':'कस्बा'} · {entry.districtHindi} · पंजाब
                    {entry.latitude === undefined ? ' · निर्देशांक दर्ज करें' : ' · IST +5:30'}
                  </span>
                </span>
              </button>
            ))}
            <p className="px-3 py-2 text-[10px] text-amber-800">स्थान के निर्देशांक बस्ती के संदर्भ-बिंदु हैं, जन्म भवन के नहीं। निर्देशांक न मिलने वाले नामों पर वास्तविक अक्षांश-देशांतर भरें।</p>
          </section>
        )}

        {/* 2. "हाल में चुने गए स्थान" (Recent Locations List — max 10 distinct locations, single line "स्थान, राज्य", 40–44px height) */}
        <div
          data-testid={`${testIdPrefix}-recent-section`}
          className="bg-white"
        >
          <div className="px-3 py-1.5 bg-[#F6FBF9] border-b border-[#E2ECE8] flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
              <span
                data-testid={`${testIdPrefix}-recent-heading`}
                className="text-[12px] font-extrabold text-[#163B39] tracking-wide"
                style={{ fontWeight: 700 }}
              >
                हाल में चुने गए स्थान
              </span>
            </div>
            <span
              data-testid={`${testIdPrefix}-recent-count`}
              className="text-[10.5px] font-bold text-[#0F766E] tabular-nums"
              style={{ fontWeight: 700 }}
            >
              {Math.min(MAX_RECENT_LOCATIONS, recentLocations.length)} / {MAX_RECENT_LOCATIONS}
            </span>
          </div>

          <div
            data-testid={`${testIdPrefix}-recent-list`}
            className="divide-y divide-[#E2ECE8]/60"
          >
            {recentLocations.slice(0, MAX_RECENT_LOCATIONS).map((loc, idx) => {
              const isSelected = areSameRecentLocation(loc, selectedCity);
              const singleLinePlaceState = formatCityPlaceStateLine(loc);

              return (
                <button
                  key={
                    loc.locationId ||
                    `recent-${loc.name}-${loc.latitude}-${loc.longitude}-${idx}`
                  }
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  data-testid={`${testIdPrefix}-recent-item-${idx}`}
                  data-location-line={singleLinePlaceState}
                  onClick={() => handleChooseCity(loc)}
                  style={{ height: '42px', minHeight: '40px', maxHeight: '44px' }}
                  className={`w-full px-3 h-[42px] min-h-[40px] max-h-[44px] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#CCFBF1]/45' : 'hover:bg-[#F6FBF9] active:bg-[#CCFBF1]/30'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                    <MapPin className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                    <span
                      data-testid={`${testIdPrefix}-recent-label-${idx}`}
                      className="text-[14px] font-bold text-[#163B39] truncate whitespace-nowrap leading-none"
                      style={{ fontWeight: 700 }}
                    >
                      {singleLinePlaceState}
                    </span>
                  </div>
                  {isSelected && (
                    <Check className="w-4 h-4 text-[#0F766E] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Offline Database Quick Directory when search query is empty */}
        {trimmedQuery.length === 0 && (
          <div data-testid={`${testIdPrefix}-all-cities-section`}>
            <div className="px-3 py-1.5 bg-[#F6FBF9] border-y border-[#E2ECE8] flex items-center justify-between">
              <span
                className="text-[11px] font-extrabold text-[#4A6B68]"
                style={{ fontWeight: 700 }}
              >
                प्रमुख स्थान (ऑफ़लाइन डेटाबेस)
              </span>
              <span className="text-[10px] font-bold text-[#0F766E]">
                हिंदी / English में खोजें
              </span>
            </div>
            <div className="divide-y divide-[#E2ECE8]/60">
              {rankedSearchResults.map((res, idx) => {
                const isSelected = areSameRecentLocation(res.city, selectedCity);
                const singleLineText = formatCityPlaceStateLine(res.city);

                return (
                  <button
                    key={
                      res.city.locationId ||
                      `dir-${res.city.name}-${res.city.latitude}-${res.city.longitude}-${idx}`
                    }
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-testid={`${testIdPrefix}-option-${idx}`}
                    data-location-line={singleLineText}
                    onClick={() => handleChooseRankedResult(res)}
                    style={{ height: '42px', minHeight: '40px', maxHeight: '44px' }}
                    className={`w-full px-3 h-[42px] min-h-[40px] max-h-[44px] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#CCFBF1]/45' : 'hover:bg-[#F6FBF9] active:bg-[#CCFBF1]/30'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                      <MapPin className="w-3.5 h-3.5 text-[#4A6B68] shrink-0" />
                      <span
                        className="text-[14px] font-bold text-[#163B39] truncate whitespace-nowrap leading-none"
                        style={{ fontWeight: 700 }}
                      >
                        {singleLineText}
                      </span>
                    </div>
                    {isSelected && (
                      <Check className="w-4 h-4 text-[#0F766E] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  ) : null;

  if (hideTrigger) {
    if (!isOpen) return null;
    return typeof document !== 'undefined'
      ? createPortal(fullScreenSearchPage, document.body)
      : fullScreenSearchPage;
  }

  return (
    <div
      data-testid={`${testIdPrefix}-container`}
      className="relative w-full font-devanagari"
    >
      {/* Birthplace Trigger Button — Tapping opens Full-Screen Search Page */}
      <button
        type="button"
        data-testid={`${testIdPrefix}-input`}
        aria-label="जन्मस्थान चुनें"
        onClick={() => onOpenChange(true)}
        style={{ fontWeight: 700 }}
        className={`w-full text-left flex items-center justify-between gap-2 bg-[#F6FBF9] border border-[#E2ECE8] hover:border-[#0F766E] rounded-xl font-bold text-[#163B39] transition-colors cursor-pointer ${
          compactTrigger ? 'px-2.5 py-2 text-xs' : 'px-3 py-2 text-xs sm:text-sm'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <MapPin className="w-4 h-4 text-[#0F766E] shrink-0" />
          <span className="truncate font-bold text-[#163B39]" style={{ fontWeight: 700 }}>
            {displayTriggerText}
          </span>
        </div>
        <span className="px-2 py-0.5 rounded-md bg-[#CCFBF1]/60 text-[#0F766E] text-[10px] font-bold shrink-0">
          बदलें
        </span>
      </button>

      {/* Render Full-Screen Search Page via Portal so it covers the entire screen cleanly */}
      {isOpen && typeof document !== 'undefined'
        ? createPortal(fullScreenSearchPage, document.body)
        : fullScreenSearchPage}
    </div>
  );
};

export default SmartBirthplaceSearch;
