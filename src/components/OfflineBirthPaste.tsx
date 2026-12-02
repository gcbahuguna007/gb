import React, { useMemo, useRef, useState } from 'react';
import {
  parseOfflineBirthText,
  resolveOfflineBirthPlace,
  suggestGenderFromName
} from '../engine/offlineBirthTextParser.ts';
import type { CityLocation } from '../engine/citiesData.ts';
import { AnalogClockTimePicker } from './AnalogClockTimePicker.tsx';
import { SmartBirthplaceSearch } from './SmartBirthplaceSearch.tsx';
import { getDefaultLocation } from '../engine/timezoneEngine.ts';
import { formatIsoToDdMmYyyy } from '../engine/dateOfBirthEngine.ts';
import { getSingleBirthQuickFill, getUnambiguousPasteCity } from '../engine/birthPasteQuickFill.ts';
import { validateMatchmakingBirthDetails } from '../engine/matchmakingBirthValidation.ts';

export interface BirthPasteValue {
  name: string;
  date: string;
  time: string;
  city: CityLocation;
  gender: 'पुरुष' | 'स्त्री' | 'अन्य';
}

function getCityKey(c: CityLocation, idx: number): string {
  return c.locationId || `${c.name}-${c.state}-${idx}`;
}

export function OfflineBirthPaste({ onApply }: { onApply: (v: BirthPasteValue) => void }) {
  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState('');
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [place, setPlace] = useState('');
  const [gender, setGender] = useState<'पुरुष' | 'स्त्री' | 'अन्य' | ''>('');
  const [genderSource, setGenderSource] = useState<'explicit' | 'name_suggestion' | 'manual' | 'unknown'>('unknown');
  const [cityId, setCityId] = useState('');
  const [verifiedCity, setVerifiedCity] = useState<CityLocation | null>(null);
  const [placePickerOpen, setPlacePickerOpen] = useState(false);
  const [showExample, setShowExample] = useState(false);
  const [parsed, setParsed] = useState(false);
  const [autoFilledNotice, setAutoFilledNotice] = useState(false);
  const [pasteHint, setPasteHint] = useState('');
  const [readingClipboard, setReadingClipboard] = useState(false);
  const [autoSelectedPlace, setAutoSelectedPlace] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const clipboardRequestRef = useRef(0);

  const analysis = useMemo(() => parseOfflineBirthText(raw), [raw]);
  const placeResolution = useMemo(() => resolveOfflineBirthPlace(place), [place]);
  const cities = placeResolution.candidateCities;

  // CRITICAL: Only select a city if `cityId` is explicitly set (either via an exact_city resolution or user selection).
  // NEVER fall back to `cities[0]` when `cityId` is empty (prevents auto-picking Rishikesh when only "उत्तराखंड" is given).
  const selected = useMemo(() => {
    // The shared full-screen picker can verify settlements that do not occur in
    // the short legacy parser candidates. Never guess from a typed name.
    if (verifiedCity) return verifiedCity;
    if (!cityId || !cities.length) return undefined;
    return cities.find((c, i) => getCityKey(c, i) === cityId);
  }, [cities, cityId, verifiedCity]);

  const dateValid =
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(Date.parse(date + 'T00:00:00Z')) &&
    new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) === date;

  const timeValid = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time);

  // Compute active warnings dynamically based on current field states
  const activeWarnings = useMemo(() => {
    if (!parsed) return [];
    const list: string[] = [];
    if (!name.trim()) {
      list.push(
        analysis.warnings.find(w => w.includes('नाम')) || 'नाम नहीं मिला।'
      );
    }
    if (!dateValid) {
      list.push(
        analysis.warnings.find(w => w.includes('जन्मतिथि') || w.includes('दिनांक')) ||
          'जन्मतिथि नहीं मिली या एक से अधिक मिली।'
      );
    }
    if (!timeValid) {
      list.push(
        analysis.warnings.find(w => w.includes('जन्मसमय')) || 'जन्मसमय स्पष्ट नहीं है।'
      );
    }
    // Explain contradictory or unreadable explicit gender values in the preview.
    if (genderSource === 'unknown' && analysis.warnings.some(w => w.includes('लिंग'))) {
      list.push('पेस्ट किए विवरण में लिंग स्पष्ट नहीं है। कृपया नीचे सही विकल्प चुनें।');
    }
    if (!place.trim()) {
      list.push('जन्मस्थान नहीं मिला।');
    } else if (!selected) {
      if (placeResolution.message) {
        list.push(placeResolution.message);
      } else if (cities.length === 0) {
        list.push(`"${place.trim()}" के लिए ऑफलाइन डेटाबेस में कोई स्थान नहीं मिला।`);
      } else {
        list.push('कृपया ऑफलाइन डेटाबेस से सही शहर चुनें।');
      }
    }
    return list;
  }, [parsed, name, dateValid, timeValid, place, selected, placeResolution.message, cities.length, genderSource, analysis.warnings]);

  const handleIdentify = (textToIdentify: string = raw) => {
    if (textToIdentify.length > 12000) {
      setPasteHint('विवरण बहुत लंबा है। केवल नाम, जन्मतिथि, जन्मसमय और जन्मस्थान वाला हिस्सा पेस्ट करें।');
      setParsed(false);
      return false;
    }
    const fresh = parseOfflineBirthText(textToIdentify);
    const nextName = (fresh.name || '').trim();
    const nextDate = (fresh.date || '').trim();
    const nextTime = (fresh.time || '').trim();
    const nextPlace = (fresh.place || '').trim();

    const automaticallySelectedCity = getUnambiguousPasteCity(fresh.placeResolution);
    setAutoSelectedPlace(Boolean(automaticallySelectedCity));
    setName(nextName);
    setVerifiedCity(automaticallySelectedCity);
    setDate(nextDate);
    setTime(nextTime);
    setPlace(nextPlace);
    setGender(fresh.gender || '');
    setGenderSource(fresh.genderSource || 'unknown');
    setParsed(true);

    // Only exact and unique matched cities are eligible for automatic selection.
    setCityId(automaticallySelectedCity ? getCityKey(automaticallySelectedCity, 0) : '');
    // One click: fill the original Kundli form immediately when every fact is verified.
    const quickFill = getSingleBirthQuickFill(fresh);
    if (quickFill) {
      onApply(quickFill);
      setAutoFilledNotice(true);
      setOpen(false);
      setPasteHint('');
      return true;
    }
    setAutoFilledNotice(false);
    return false;
  };

  const handleCitySelectChange = (newKey: string) => {
    setVerifiedCity(null);
    setAutoSelectedPlace(false);
    setCityId(newKey);
    setAutoFilledNotice(false);
  };

  const readBirthDetailsFromClipboard = async () => {
    const request = ++clipboardRequestRef.current;
    setOpen(true);
    setPasteHint('');
    setReadingClipboard(true);
    try {
      // Android WebView may deny programmatic reads; keep a manual-paste path.
      if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
        throw new Error('clipboard-read-unavailable');
      }
      const clipboardText = await navigator.clipboard.readText();
      if (request !== clipboardRequestRef.current) return;
      if (clipboardText.length > 12000) {
        setPasteHint('क्लिपबोर्ड में बहुत लंबा टेक्स्ट है। केवल जन्म-विवरण कॉपी करें।');
        return;
      }
      if (!clipboardText.trim()) {
        setPasteHint('क्लिपबोर्ड खाली है। जन्म विवरण कॉपी करें या नीचे बॉक्स में पेस्ट करें।');
        textareaRef.current?.focus();
        return;
      }
      setRaw(clipboardText);
      const filled = handleIdentify(clipboardText);
      if (!filled) setPasteHint('विवरण पहचाना गया है। केवल अधूरी या अस्पष्ट जानकारी की पुष्टि करें।');
    } catch {
      if (request !== clipboardRequestRef.current) return;
      setPasteHint('क्लिपबोर्ड पढ़ने की अनुमति नहीं मिली। नीचे बॉक्स पर देर तक दबाकर “पेस्ट” चुनें, फिर “विवरण पहचानें” दबाएँ।');
      textareaRef.current?.focus();
    } finally {
      if (request === clipboardRequestRef.current) setReadingClipboard(false);
    }
  };

  const apply = () => {
    if (!name.trim() || !dateValid || !timeValid || !selected || !gender ||
        validateMatchmakingBirthDetails(name, date, time, selected)) return;
    onApply({ name: name.trim(), date, time, city: selected, gender });
    setAutoFilledNotice(true);
    setOpen(false);
  };

  return (
    <div className="contents text-xs">
      <button
        type="button"
        onClick={() => {
          if (open) {
            ++clipboardRequestRef.current;
            setReadingClipboard(false);
            setOpen(false);
          } else {
            void readBirthDetailsFromClipboard();
          }
        }}
        aria-expanded={open}
        aria-controls="offline-birth-paste-panel"
        data-testid="offline-birth-paste-toggle"
        className="rounded-lg border border-[#B7D2CB] px-3 py-2 font-semibold text-[#0F766E]"
      >
        विवरण पेस्ट करें
      </button>
      {autoFilledNotice && !open && <p role="status" className="order-last basis-full text-xs font-semibold text-emerald-700">✓ जन्म विवरण फॉर्म में भर दिया गया है।</p>}
      {open && (
        <div id="offline-birth-paste-panel" data-testid="offline-birth-paste-panel" className="order-last basis-full w-full min-w-0 mt-2 rounded-2xl border border-[#D3E1DC] bg-white p-3 sm:p-4 space-y-3 text-[#163B39] shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-[#163B39]">जन्म विवरण जल्दी भरें</h3>
              
            </div>
            <button type="button" aria-label="पेस्ट पैनल बंद करें" onClick={() => setOpen(false)}
              className="shrink-0 rounded-lg border border-[#D3E1DC] bg-white min-h-10 px-3 text-[#0F766E] font-semibold">बंद</button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="offline-birth-paste-text" className="font-semibold text-sm">कॉपी किए जन्म विवरण</label>
            <button
              type="button"
              onClick={() => { void readBirthDetailsFromClipboard(); }}
              disabled={readingClipboard}
              data-testid="offline-birth-clipboard-read"
              className="min-h-11 rounded-xl border border-[#B7D2CB] px-3 py-2 font-semibold text-[#0F766E] disabled:opacity-50"
            >
              {readingClipboard ? 'क्लिपबोर्ड पढ़ रहे हैं…' : 'क्लिपबोर्ड से पेस्ट करें'}
            </button>
          </div>
          {pasteHint && <p role="status" className="text-xs text-[#225450]">{pasteHint}</p>}
          <textarea
            id="offline-birth-paste-text"
            ref={textareaRef}
            data-testid="offline-birth-paste-textarea"
            aria-label="कॉपी किए जन्म विवरण"
            value={raw}
            onChange={e => {
              ++clipboardRequestRef.current;
              setReadingClipboard(false);
              setRaw(e.target.value);
              setParsed(false);
              setCityId('');
              setVerifiedCity(null);
              setAutoSelectedPlace(false);
              setGender('');
              setGenderSource('unknown');
              setAutoFilledNotice(false);
              setPasteHint('');
            }}
            rows={5}
            placeholder={'जन्म समय: 14:20\nजन्मतिथि: १५/१२/१९९७\nName: Rahul Sharma\nजन्मस्थान: दिल्ली\nलिंग: पुरुष'}
            className="w-full rounded-xl border border-[#B7D2CB] p-3 text-sm leading-relaxed focus:border-[#0F766E] outline-none"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setShowExample(v => !v)}
              aria-expanded={showExample}
              className="min-h-10 rounded-xl border border-[#D3E1DC] px-3 py-2 text-xs font-bold text-[#0F766E]">
              {showExample ? 'उदाहरण छिपाएँ' : 'सही फॉर्मेट का उदाहरण'}
            </button>
            <button type="button" data-testid="offline-birth-paste-clear" onClick={() => {
              ++clipboardRequestRef.current;
              setRaw(''); setName(''); setDate(''); setTime(''); setPlace('');
              setGender(''); setGenderSource('unknown'); setCityId('');
              setVerifiedCity(null); setAutoSelectedPlace(false); setParsed(false); setPasteHint('');
              setAutoFilledNotice(false);
            }} className="min-h-10 rounded-xl border border-[#D3E1DC] px-3 py-2 text-xs font-bold text-[#526B67]">
              साफ करें
            </button>
          </div>
          {showExample && (
            <p className="rounded-xl border border-[#D3E1DC] bg-[#F7FCFA] p-3 text-xs leading-6 text-[#375D58]">उदाहरण: राहुल शर्मा, 15/12/1998, 12:00 AM, समाना (पंजाब)। इससे कोई विवरण फॉर्म में नहीं भरा जाएगा।</p>
          )}
          <button
            type="button"
            onClick={() => { handleIdentify(); }}
            disabled={!raw.trim()}
            data-testid="offline-birth-paste-identify"
            className="w-full min-h-12 rounded-xl bg-[#0F766E] px-4 py-2 text-white text-sm font-bold disabled:opacity-40"
          >
            विवरण पहचानें और सुरक्षित होने पर स्वतः भरें
          </button>
          {parsed && (
            <div className="space-y-3" data-testid="offline-birth-paste-review">
              {activeWarnings.map((w, i) => (
                <p key={i} className="text-amber-700 font-medium">
                  {w}
                </p>
              ))}
              <label className="block">
                नाम
                <input
                  aria-label="पुष्टि नाम"
                  value={name}
                  onChange={e => {
                    const editedName = e.target.value;
                    setName(editedName);
                    if (genderSource === 'name_suggestion' || genderSource === 'unknown') {
                      const nextGender = suggestGenderFromName(editedName);
                      setGender(nextGender.gender || '');
                      setGenderSource(nextGender.source);
                    }
                    setAutoFilledNotice(false);
                  }}
                  className="w-full rounded border p-2"
                />
              </label>
              <label className="block">
                लिंग (सही विकल्प की पुष्टि करें)
                <select
                  aria-label="पुष्टि लिंग"
                  data-testid="offline-birth-paste-gender"
                  value={gender}
                  onChange={e => {
                    setGender(e.target.value as 'पुरुष' | 'स्त्री' | 'अन्य' | '');
                    setGenderSource('manual');
                    setAutoFilledNotice(false);
                  }}
                  className="w-full rounded border p-2"
                >
                  <option value="">लिंग चुनें (अनिवार्य)</option>
                  <option value="पुरुष">पुरुष</option>
                  <option value="स्त्री">स्त्री</option>
                  <option value="अन्य">अन्य</option>
                </select>
              </label>
              <p role="status" className="text-xs text-[#4A6B68]" data-testid="offline-birth-gender-source">
                {genderSource === 'explicit'
                  ? 'लिंग विवरण में स्पष्ट लिखा था; आवेदन से पहले पुष्टि करें।'
                  : genderSource === 'name_suggestion'
                    ? 'यह केवल नाम के आधार पर सुझाव है, निश्चित पहचान नहीं। सही लिंग की पुष्टि करें।'
                    : genderSource === 'manual'
                      ? 'लिंग आपने स्वयं चुना है।'
                      : 'नाम से लिंग निश्चित नहीं हो सकता। कृपया सही विकल्प स्वयं चुनें।'}
              </p>
              <label className="block">
                जन्मतिथि (कैलेंडर से चुनें)
                <input
                  aria-label="पुष्टि जन्मतिथि"
                  type="date"
                  value={date}
                  onChange={e => {
                    setDate(e.target.value);
                    setAutoFilledNotice(false);
                  }}
                  className="w-full min-h-11 rounded-xl border border-[#B7D2CB] p-2"
                />
                {dateValid && <span className="block mt-1 text-xs font-semibold text-[#0F766E]">चुनी गई तारीख: {formatIsoToDdMmYyyy(date, date)}</span>}
              </label>
              <label className="block">
                जन्मसमय
                <div className="flex items-center gap-1.5 mt-0.5">
                  <input
                    aria-label="पुष्टि जन्मसमय"
                    type="time"
                    step="1"
                    value={time}
                    onChange={e => {
                      setTime(e.target.value);
                      setAutoFilledNotice(false);
                    }}
                    className="flex-1 min-w-0 rounded border p-2"
                  />
                  <AnalogClockTimePicker
                    value={time}
                    onChange={val => {
                      setTime(val);
                      setAutoFilledNotice(false);
                    }}
                    buttonTestId="paste-preview-tob-clock-btn"
                    modalTitle="जन्म समय चुनें"
                    ariaLabel="घड़ी से जन्म समय चुनें"
                  />
                </div>
              </label>
              <label className="block">
                जन्मस्थान खोजें
                <input
                  aria-label="पुष्टि जन्मस्थान"
                  value={place}
                  onChange={e => {
                    const nextP = e.target.value;
                    setVerifiedCity(null);
                    setAutoSelectedPlace(false);
                    setPlace(nextP);
                    const nextRes = resolveOfflineBirthPlace(nextP);
                    const uniqueCity = getUnambiguousPasteCity(nextRes);
                    setVerifiedCity(uniqueCity);
                    setAutoSelectedPlace(Boolean(uniqueCity));
                    setCityId(uniqueCity ? getCityKey(uniqueCity, 0) : '');
                    setAutoFilledNotice(false);
                  }}
                  className="w-full rounded border p-2"
                />
              </label>
              <div className="rounded-xl border border-[#D3E1DC] bg-[#F7FCFA] p-3 space-y-2">
                
                <button type="button" data-testid="offline-birth-paste-full-location"
                  onClick={() => setPlacePickerOpen(true)}
                  className="w-full min-h-12 rounded-xl bg-[#E5F5F1] border border-[#99D5CB] px-3 py-2 text-sm font-bold text-[#0F766E]">
                  पूरा जन्मस्थान डेटाबेस खोलें
                </button>
                {verifiedCity && (
                  <p role="status" data-testid="offline-birth-paste-verified-place"
                    className="text-xs font-semibold text-[#0F766E]">✓ {autoSelectedPlace ? 'अपने आप चुना गया' : 'चुना गया'}: {verifiedCity.hindiName || verifiedCity.name}, {verifiedCity.districtHindi || verifiedCity.district || verifiedCity.stateHindi || verifiedCity.state}, {verifiedCity.stateHindi || verifiedCity.state}</p>
                )}
              </div>
              <SmartBirthplaceSearch
                selectedCity={selected || getDefaultLocation()}
                isOpen={placePickerOpen}
                onOpenChange={setPlacePickerOpen}
                hideTrigger
                testIdPrefix="birth-paste-place"
                pageTitle="पेस्ट किए विवरण का जन्मस्थान"
                onSelectCity={(city) => {
                  setVerifiedCity(city);
                  setAutoSelectedPlace(false);
                  setCityId('');
                  setPlace(city.hindiName || city.name);
                  setAutoFilledNotice(false);
                }}
              />
              {!verifiedCity && <select
                aria-label="ऑफलाइन जन्मस्थान चुनें"
                value={selected ? getCityKey(selected, cities.indexOf(selected)) : ''}
                onChange={e => handleCitySelectChange(e.target.value)}
                className="w-full rounded border p-2"
              >
                <option value="">
                  {placeResolution.status === 'state_only' && placeResolution.matchedStateHindi
                    ? `${placeResolution.matchedStateHindi} से सही शहर/जनपद चुनें (अनिवार्य)`
                    : 'स्थान चुनें (अनिवार्य)'}
                </option>
                {cities.map((c, i) => {
                  const key = getCityKey(c, i);
                  return (
                    <option key={key} value={key}>
                      {c.hindiName && c.hindiName !== c.name
                        ? `${c.hindiName} (${c.name}), ${c.stateHindi || c.state}`
                        : `${c.name}, ${c.state}, ${c.country}`}
                    </option>
                  );
                })}
              </select>}
              <p className="text-xs text-[#4A6B68]">भरने से पहले विवरण जाँचें।</p>
              <button
                type="button"
                disabled={!name.trim() || !dateValid || !timeValid || !selected || !gender || Boolean(selected && validateMatchmakingBirthDetails(name, date, time, selected))}
                data-testid="offline-birth-paste-apply"
                onClick={apply}
                className="w-full min-h-12 rounded-xl bg-[#0F766E] px-4 py-2.5 text-white text-sm font-bold disabled:opacity-40"
              >
                पुष्टि करके भरें
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
