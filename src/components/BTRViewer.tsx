/**
 * Birth Time Rectification (BTR) Tool View (जन्म समय संशोधन)
 * Multi-System Vedic Rectification: Lagna, Moon, Vimshottari Dasha + Life Events,
 * Vargas (D1/D9/D10/D60), Jaimini (AK/AmK/DK/AL/UL), KP Sub-Lords, BPHS Pranapada, and Kunda.
 */

import React, { useState, useMemo } from 'react';
import {
  BTRInput,
  BTRResult,
  BTREventInput,
  BTREventType
} from '../engine/btrEngine.ts';
import { BTRAyanamshaRankings } from './BTRAyanamshaRankings.tsx';
import { computeBTRCached, getBTRCacheKey } from '../engine/workerClient.ts';
import { resolveBtrEventDateEvidence } from '../engine/btrEventDateEvidence.ts';
import { isValidBtrIanaZone } from '../engine/btrTimezoneEvidence.ts';
import { CityLocation } from '../engine/citiesData.ts';
import {
  localTimeToUtc,
  utcToLocalDetails,
  formatTimezoneOffset,
  getActiveAppLocation,
  setActiveAppLocation
} from '../engine/timezoneEngine.ts';
import { SmartBirthplaceSearch } from './SmartBirthplaceSearch.tsx';
import { DdMmYyyyDateField } from './DdMmYyyyDateField.tsx';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Trash2,
  Award,
  Info
} from 'lucide-react';

interface Props {
  onBack?: () => void;
}

const EVENT_TYPE_OPTIONS: { value: BTREventType; labelHindi: string }[] = [
  { value: 'marriage', labelHindi: 'विवाह / सगाई (Marriage)' },
  { value: 'career', labelHindi: 'नौकरी / पदोन्नति / व्यापार (Career)' },
  { value: 'childbirth', labelHindi: 'संतान प्राप्ति (Childbirth)' },
  { value: 'education', labelHindi: 'उच्च शिक्षा / परीक्षा (Education)' },
  { value: 'property', labelHindi: 'मकान / भूमि / वाहन (Property)' },
  { value: 'relocation', labelHindi: 'विदेश यात्रा / स्थान परिवर्तन (Relocation)' },
  { value: 'health', labelHindi: 'स्वास्थ्य संकट / शल्य चिकित्सा (Health)' },
  { value: 'loss', labelHindi: 'वित्तीय हानि / संकट (Loss)' }
];

/** Never present sample birth data or invented life events as a real rectification. */
export function validateBtrBirthAndEvents(
  dateStr: string, timeStr: string, city: CityLocation, lifeEvents: BTREventInput[],
  confirmedFixedUtcOffset: boolean = false
): string | null {
  if (!dateStr.trim()) return 'कृपया वास्तविक जन्मतिथि दर्ज करें।';
  if (!timeStr.trim()) return 'कृपया वास्तविक जन्मसमय दर्ज करें।';
  if (!Number.isFinite(city.latitude) || Math.abs(city.latitude) > 90 ||
      !Number.isFinite(city.longitude) || Math.abs(city.longitude) > 180) {
    return 'कृपया जन्मस्थान के मान्य निर्देशांक चुनें।';
  }
  const selectedZone = city.timezoneId?.trim() || '';
  if (selectedZone && !isValidBtrIanaZone(selectedZone)) {
    return 'जन्मस्थान का IANA समय-क्षेत्र अमान्य है; कृपया सही समय-क्षेत्र चुनें।';
  }
  if (!selectedZone && !confirmedFixedUtcOffset) {
    return 'IANA समय-क्षेत्र उपलब्ध नहीं है। जन्मतिथि के ऐतिहासिक DST नियम अज्ञात हैं; निश्चित UTC ऑफसेट की व्यक्तिगत पुष्टि आवश्यक है।';
  }
  if (!selectedZone && (!Number.isFinite(city.timezone) || city.timezone < -14 || city.timezone > 14)) {
    return 'निश्चित UTC ऑफसेट अमान्य है; जन्मस्थान का सही समय-क्षेत्र चुनें।';
  }
  try {
    // IANA resolution detects ambiguous/nonexistent historical DST times.
    localTimeToUtc(dateStr, timeStr, city);
  } catch (error) {
    return error instanceof Error ? error.message : 'जन्मतिथि, समय और समय क्षेत्र जाँचें।';
  }
  if (lifeEvents.length < 2) {
    return 'शोधन निष्कर्ष के लिए कम से कम दो वास्तविक जीवन-घटनाएँ जोड़ें।';
  }
  const birthYear = Number(dateStr.slice(0, 4));
  const currentYear = new Date().getFullYear();
  if (lifeEvents.some(event =>
    !event.event.trim() || !Number.isInteger(event.approxYear) ||
    event.approxYear < birthYear || event.approxYear > currentYear ||
    resolveBtrEventDateEvidence(event).status === 'invalid'
  )) {
    return 'जीवन-घटना का वर्ष जन्मवर्ष से वर्तमान वर्ष तक, माह 1–12 और दिन वास्तविक कैलेंडर तिथि के अनुसार होना चाहिए।';
  }
  const distinctEvents = new Set(lifeEvents.map(event =>
    `${event.eventType || event.event.trim()}|${event.approxYear}|${event.month || 0}|${event.day || 0}`));
  if (distinctEvents.size < 2) {
    return 'कृपया दो अलग-अलग वास्तविक जीवन-घटनाएँ दर्ज करें; एक ही घटना की पुनरावृत्ति प्रमाण नहीं है।';
  }
  return null;
}

export const BTRViewer: React.FC<Props> = () => {
  const [dateStr, setDateStr] = useState('');
  const [timeStr, setTimeStr] = useState('');
  const [birthSecond, setBirthSecond] = useState<number>(0);
  const [gender, setGender] = useState<'Male' | 'Female'>('Male');
  const [uncertaintyMinutes, setUncertaintyMinutes] = useState<number>(15);
  const [ayanamsha, setAyanamsha] = useState<'Lahiri' | 'Raman' | 'KP'>('Lahiri');
  const [houseSystem, setHouseSystem] = useState<'Placidus' | 'Equal' | 'WholeSign' | 'Sripati'>('Placidus');
  const [stepSeconds, setStepSeconds] = useState<number>(0); // 0 = automatic adaptive spacing
  const [selectedCity, setSelectedCity] = useState<CityLocation>(() => getActiveAppLocation());
  // Confirmations belong to the selected location only; reset on every change.
  const [confirmedFixedUtcOffset, setConfirmedFixedUtcOffset] = useState(false);
  const [isLocModalOpen, setIsLocModalOpen] = useState(false);

  // User-supplied major life events for authentic Dasha/Varga/KP/Jaimini rectification
  const [lifeEvents, setLifeEvents] = useState<BTREventInput[]>([]);
  const [newEventType, setNewEventType] = useState<BTREventType>('marriage');
  const [newEventYear, setNewEventYear] = useState('');
  const [newEventMonth, setNewEventMonth] = useState<number>(0);
  const [newEventDay, setNewEventDay] = useState('');
  const [eventEntryError, setEventEntryError] = useState('');

  const btrCalculation = useMemo((): {
    input: BTRInput | null; result: BTRResult | null; error: string | null
  } => {
    const preciseBirthTime = timeStr ? `${timeStr.slice(0, 5)}:${String(birthSecond).padStart(2, '0')}` : '';
    const validationError = birthSecond < 0 || birthSecond > 59 || !Number.isInteger(birthSecond)
      ? 'जन्म समय के सेकंड 0–59 के बीच होने चाहिए।'
      : validateBtrBirthAndEvents(dateStr, preciseBirthTime, selectedCity, lifeEvents, confirmedFixedUtcOffset);
    if (validationError) return { input: null, result: null, error: validationError };
    try {
      const parsedUtcDate = localTimeToUtc(dateStr, preciseBirthTime, selectedCity);
      const [h, min] = timeStr.slice(0, 5).split(':').map(Number);
      const sec = birthSecond;
      const actualOffset = utcToLocalDetails(parsedUtcDate, selectedCity.timezoneId, selectedCity.timezone).offsetHours;
      const input: BTRInput = {
        date: parsedUtcDate, gender,
        latitude: selectedCity.latitude, longitude: selectedCity.longitude,
        timezoneOffsetHours: actualOffset, timezoneId: selectedCity.timezoneId,
        localHour: h, localMinute: min, localSecond: sec,
        uncertaintyMinutes, stepSeconds: stepSeconds || undefined,
        ayanamsha, houseSystem, knownLifeEvents: lifeEvents
      };
      return { input, result: computeBTRCached(input), error: null };
    } catch (error) {
      return {
        input: null, result: null,
        error: error instanceof Error ? `शोधन गणना में समस्या: ${error.message}` :
          'जन्म-विवरण से शोधन गणना नहीं हो सकी।'
      };
    }
  }, [dateStr, timeStr, birthSecond, selectedCity, gender, uncertaintyMinutes, ayanamsha, houseSystem, stepSeconds, lifeEvents, confirmedFixedUtcOffset]);
  const btrResult = btrCalculation.result;

  const handleAddEvent = () => {
    const year = Number(newEventYear);
    if (!newEventYear.trim() || !Number.isInteger(year) || year < 1900 ||
        year > new Date().getFullYear() || (dateStr && year < Number(dateStr.slice(0, 4)))) {
      setEventEntryError('वास्तविक घटना-वर्ष भरें; यह जन्मवर्ष से पहले या वर्तमान वर्ष के बाद नहीं हो सकता।');
      return;
    }
    const day = newEventDay.trim() ? Number(newEventDay) : undefined;
    const eventDate = { approxYear: year, month: newEventMonth || undefined, day };
    if (resolveBtrEventDateEvidence(eventDate).status === 'invalid') {
      setEventEntryError('घटना का सही दिन/माह भरें; बिना माह के दिन या अमान्य कैलेंडर-तिथि स्वीकार नहीं होगी।');
      return;
    }
    if (lifeEvents.some(event => event.eventType === newEventType &&
        event.approxYear === year && (event.month || 0) === newEventMonth &&
        (event.day || 0) === (day || 0))) {
      setEventEntryError('यह घटना पहले से दर्ज है। एक अलग वास्तविक घटना जोड़ें।');
      return;
    }
    setEventEntryError('');
    const option = EVENT_TYPE_OPTIONS.find(o => o.value === newEventType);
    setLifeEvents(prev => [
      ...prev,
      {
        event: option ? option.labelHindi.split(' (')[0] : newEventType,
        eventType: newEventType,
        approxYear: year,
        month: newEventMonth || undefined,
        day
      }
    ]);
  };

  const handleRemoveEvent = (index: number) => {
    setLifeEvents(prev => prev.filter((_, idx) => idx !== index));
  };

  const confidenceBadgeColor =
    btrResult?.confidence === 'high'
      ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
      : btrResult?.confidence === 'moderate'
        ? 'bg-[#CCFBF1] text-[#0F766E] border-[#0F766E]/20'
        : 'bg-amber-100 text-amber-900 border-amber-300';

  return (
    <div className="space-y-4 pb-12 animate-fade-in font-devanagari">
      {/* Clean Compact Header Card */}
      <div className="bg-white rounded-2xl p-4 border border-[#E2ECE8] shadow-xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#CCFBF1] text-[#0F766E] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#163B39]">
              जन्म समय शोधन
            </h2>
            
          </div>
        </div>

        <span className={`text-xs font-bold px-3 py-1.5 rounded-xl border ${confidenceBadgeColor}`}>
          {!btrResult ? 'विवरण प्रतीक्षित' : btrResult.confidence === 'high'
            ? 'उच्च प्रामाणिकता'
            : btrResult.confidence === 'moderate'
              ? 'मध्यम प्रामाणिकता'
              : btrResult.confidence === 'insufficient_evidence'
                ? 'अतिरिक्त साक्ष्य अपेक्षित'
                : 'पुनः परीक्षण अपेक्षित'}
        </span>
      </div>

      {/* Input Parameters */}
      <div className="bg-white rounded-2xl p-3 sm:p-4 border border-[#E2ECE8] shadow-xs space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2 sm:gap-3 text-xs">
          <div className="flex items-center gap-2">
            <label className="text-[#4A6B68] font-bold shrink-0 min-w-[65px]">जन्म तिथि:</label>
            <div className="flex-1 min-w-0">
              <DdMmYyyyDateField
                testId="btr-input-dob"
                isoDate={dateStr}
                onValidIsoDateChange={setDateStr}
                ariaLabel="जन्म समय शोधन जन्म तिथि (DD/MM/YYYY)"
                className="px-2.5 py-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl font-bold text-[#163B39] outline-hidden focus:border-[#0F766E]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-[#4A6B68] font-bold shrink-0 min-w-[65px]">जन्म समय:</label>
            <input
              type="time"
              value={timeStr}
              onChange={e => setTimeStr(e.target.value)}
              className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl font-bold text-[#163B39] outline-hidden focus:border-[#0F766E]"
            />
          </div>

          <div className="flex items-center gap-2">
            <label className="text-[#4A6B68] font-bold shrink-0">जन्म सेकंड:</label>
            <input aria-label="जन्म समय सेकंड" type="number" min={0} max={59} step={1}
              value={birthSecond} onChange={e => setBirthSecond(e.target.value === '' ? 0 : Number(e.target.value))}
              className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl font-bold text-[#163B39]"
            />
            <span className="text-[#4A6B68]">(0–59)</span>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[#4A6B68] font-bold shrink-0 min-w-[65px]">अनिश्चितता:</label>
            <select
              value={uncertaintyMinutes}
              onChange={e => setUncertaintyMinutes(Number(e.target.value))}
              className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl font-bold text-[#163B39] outline-hidden focus:border-[#0F766E]"
            >
              <option value={5}>± 5 मिनट (सूक्ष्म)</option>
              <option value={10}>± 10 मिनट</option>
              <option value={15}>± 15 मिनट (मानक)</option>
              <option value={30}>± 30 मिनट</option>
              <option value={60}>± 60 मिनट (विस्तृत)</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-[#4A6B68] font-bold shrink-0">अयनांश:</label>
            <select aria-label="BTR अयनांश" value={ayanamsha}
              onChange={e => setAyanamsha(e.target.value as 'Lahiri' | 'Raman' | 'KP')}
              className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl font-bold text-[#163B39]">
              <option value="Lahiri">लाहिड़ी</option><option value="Raman">रमन</option><option value="KP">KP (संगतता; KP New नहीं)</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[#4A6B68] font-bold shrink-0">भाव पद्धति:</label>
            <select aria-label="BTR भाव पद्धति" value={houseSystem}
              onChange={e => setHouseSystem(e.target.value as 'Placidus' | 'Equal' | 'WholeSign' | 'Sripati')}
              className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl font-bold text-[#163B39]">
              <option value="Placidus">Placidus</option><option value="Equal">Equal</option>
              <option value="WholeSign">Whole Sign</option><option value="Sripati">श्रीपति</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[#4A6B68] font-bold shrink-0">जाँच अंतराल:</label>
            <select aria-label="BTR समय जाँच अंतराल" value={stepSeconds}
              onChange={e => setStepSeconds(Number(e.target.value))}
              className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl font-bold text-[#163B39]">
              <option value={0}>स्वचालित + संधि-सूक्ष्म जाँच</option><option value={15}>15 सेकंड (सघन)</option><option value={30}>30 सेकंड</option>
              <option value={60}>60 सेकंड</option><option value={120}>120 सेकंड</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[#4A6B68] font-bold shrink-0 min-w-[40px]">लिंग:</label>
            <select
              value={gender}
              onChange={e => setGender(e.target.value as 'Male' | 'Female')}
              className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl font-bold text-[#163B39] outline-hidden focus:border-[#0F766E]"
            >
              <option value="Male">पुरुष</option>
              <option value="Female">स्त्री</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-[#4A6B68] font-bold shrink-0 min-w-[40px]">स्थान:</label>
            <button
              type="button"
              onClick={() => setIsLocModalOpen(true)}
              className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#F6FBF9] hover:bg-[#E2ECE8] border border-[#E2ECE8] rounded-xl font-bold text-[#163B39] text-left flex items-center justify-between gap-1 transition-colors"
            >
              <span className="truncate">{selectedCity.hindiName.split(' ')[0]}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[#CCFBF1] text-[#0F766E] font-bold shrink-0">
                UTC{formatTimezoneOffset(selectedCity.timezone)}
              </span>
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-[#E2ECE8] text-xs text-[#4A6B68]" role="note">
          {selectedCity.timezoneId?.trim() ? (
            <span>ऐतिहासिक समय-क्षेत्र: <strong>{selectedCity.timezoneId}</strong> — जन्म की तिथि पर IANA/DST नियम लागू होंगे; ऊपर दिखा UTC ऑफसेट केवल स्थान-रिकॉर्ड का संकेत है।</span>
          ) : (
            <label className="flex gap-2 items-start text-amber-950 bg-amber-50 rounded-xl border border-amber-200 px-3 py-2">
              <input type="checkbox" aria-label="निश्चित UTC ऑफसेट की पुष्टि" checked={confirmedFixedUtcOffset}
                onChange={event => setConfirmedFixedUtcOffset(event.target.checked)} className="mt-0.5" />
              <span>इस स्थान का IANA समय-क्षेत्र नहीं मिला है। मैं पुष्टि करता/करती हूँ कि जन्मतिथि का निश्चित UTC ऑफसेट
                <strong> UTC{formatTimezoneOffset(selectedCity.timezone)}</strong> है। ऐतिहासिक DST की पुष्टि बिना निश्चित BTR निष्कर्ष नहीं मिलेगा।</span>
            </label>
          )}
        </div>

        {/* Life Events Input Bar for Dasha & Varga Verification */}
        <div className="pt-2 border-t border-[#E2ECE8] space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[#163B39]">
              प्रमुख जीवन घटनाएँ (दशा, वर्ग एवं KP सत्यापन हेतु):
            </span>
            
          </div>

          <div className="flex flex-wrap gap-2">
            {lifeEvents.map((ev, idx) => (
              <span
                key={`${ev.event}-${ev.approxYear}-${idx}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] text-[#163B39] font-semibold"
              >
                <span>
                  {ev.event} ({ev.approxYear}{ev.month ? `/${ev.month}` : ' · माह अज्ञात'}{ev.day ? `/${ev.day}` : ' · दिन अज्ञात'})
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveEvent(idx)}
                  className="text-rose-600 hover:text-rose-800 p-0.5"
                  title="घटना हटाएँ"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
            {lifeEvents.length === 0 && (
              <span className="text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-xl">
                कोई वास्तविक जीवन-घटना दर्ज नहीं है — शोधन के लिए कम से कम दो घटनाएँ जोड़ें।
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-1 items-center">
            <div className="flex items-center gap-1.5">
              <span className="text-[#4A6B68] font-bold shrink-0">घटना:</span>
              <select
                value={newEventType}
                onChange={e => setNewEventType(e.target.value as BTREventType)}
                className="flex-1 min-w-0 px-2 py-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl font-bold text-[#163B39]"
              >
                {EVENT_TYPE_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>
                    {opt.labelHindi}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[#4A6B68] font-bold shrink-0">वर्ष:</span>
              <input
                type="number"
                min={1900}
                max={new Date().getFullYear()}
                value={newEventYear}
                onChange={e => { setNewEventYear(e.target.value); setEventEntryError(''); }}
                placeholder="उदा. 2019"
                className="flex-1 min-w-0 px-2 py-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl font-bold text-[#163B39]"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[#4A6B68] font-bold shrink-0">माह:</span>
              <select
                value={newEventMonth}
                onChange={e => { setNewEventMonth(Number(e.target.value)); setNewEventDay(''); setEventEntryError(''); }}
                className="flex-1 min-w-0 px-2 py-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl font-bold text-[#163B39]"
              >
                <option value={0}>माह अज्ञात (केवल वर्ष)</option>
                <option value={1}>जनवरी (माह 1)</option>
                <option value={2}>फ़रवरी (माह 2)</option>
                <option value={3}>मार्च (माह 3)</option>
                <option value={4}>अप्रैल (माह 4)</option>
                <option value={5}>मई (माह 5)</option>
                <option value={6}>जून (माह 6)</option>
                <option value={7}>जुलाई (माह 7)</option>
                <option value={8}>अगस्त (माह 8)</option>
                <option value={9}>सितंबर (माह 9)</option>
                <option value={10}>अक्टूबर (माह 10)</option>
                <option value={11}>नवंबर (माह 11)</option>
                <option value={12}>दिसंबर (माह 12)</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[#4A6B68] font-bold shrink-0">दिन:</span>
              <input
                aria-label="जीवन घटना का दिन"
                type="number"
                min={1}
                max={31}
                value={newEventDay}
                disabled={!newEventMonth}
                onChange={e => { setNewEventDay(e.target.value); setEventEntryError(''); }}
                placeholder={newEventMonth ? '1–31' : 'माह पहले'}
                className="flex-1 min-w-0 px-2 py-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl font-bold text-[#163B39] disabled:opacity-50"
              />
            </div>

            <button
              type="button"
              onClick={handleAddEvent}
              className="px-3 py-1.5 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>घटना जोड़ें</span>
            </button>
          </div>
          {eventEntryError && (
            <p role="alert" className="text-rose-700 text-xs font-semibold">{eventEntryError}</p>
          )}
        </div>
      </div>

      <p className="text-xs text-[#4A6B68] px-1" role="note">
        जन्म सेकंड (0–59) UTC जन्मक्षण में सुरक्षित रहते हैं। जाँच-अंतराल अलग विकल्प है:
        30 सेकंड चुनने पर हर सेकंड नहीं, बल्कि 30-सेकंड के अंतर पर संभावित समय जाँचे जाते हैं।
        KP उपनक्षत्र परीक्षण हमेशा KP अयनांश और Placidus भाव से होगा।
      </p>

      {/* No result is shown until the user supplies real birth details and events. */}
      {!btrResult && (
        <div role="status" data-testid="btr-awaiting-real-data"
          className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-950 flex items-start gap-2">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <div>
            <p className="font-bold">जन्म समय शोधन के लिए आपके वास्तविक विवरण आवश्यक हैं।</p>
            <p className="mt-1">{btrCalculation.error}</p>
            <p className="mt-1 text-xs">बिना वास्तविक जन्म-विवरण और कम से कम दो जीवन-घटनाओं के कोई संभावित समय या प्रामाणिकता स्कोर नहीं दिखाया जाएगा।</p>
          </div>
        </div>
      )}

      {/* Rectification Outcome Card */}
      {btrResult && (
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE8] shadow-xs space-y-4">
        {lifeEvents.some(event => event.month === undefined || event.day === undefined) && (
          <p role="note" className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-950">
            वर्ष के मध्य (जून) का अनुमान अब नहीं लगाया जाता। घटना का दिन या माह अज्ञात होने पर उसे दशा-घटना अंक और प्रामाणिकता की गिनती से बाहर रखा जाएगा।
            सटीक घटना-तिथि मिलने पर घटना हटाकर वास्तविक वर्ष, माह और दिन दर्ज करें।
          </p>
        )}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2ECE8] pb-3">
          <div>
            <span className="text-xs text-[#4A6B68] block">मूल दर्ज समय:</span>
            <strong className="text-lg sm:text-xl font-extrabold text-[#163B39] font-mono">
              {btrResult.originalTimeFormatted}
            </strong>
          </div>

          <div className="sm:text-center">
            <span className="text-xs text-[#4A6B68] block">प्रामाणिकता स्तर एवं स्कोर:</span>
            <strong className="text-sm font-bold text-[#163B39]">
              {btrResult.confidenceHindi} ({btrResult.topCandidate.score}/100)
            </strong>
          </div>

          <div className="sm:text-right">
            <span className="text-xs text-[#0F766E] font-bold block">
              {btrResult.isExactClaimAllowed ? 'संशोधित प्रामाणिक समय:' : 'शीर्ष संभावित समय विकल्प:'}
            </span>
            <strong className="text-xl sm:text-2xl font-black text-[#0F766E] font-mono">
              {btrResult.suggestedRectifiedTimeFormatted}
            </strong>
          </div>
        </div>

        <p role="note" className="text-xs text-[#7C4A13] bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          <strong>सूक्ष्म-जाँच प्रमाण:</strong> प्रारंभिक {btrResult.refinementEvidence.coarseSampleCount} तथा अतिरिक्त {btrResult.refinementEvidence.refinedSampleCount} समय नमूने;
          संभावित वर्ग-संधियाँ {btrResult.refinementEvidence.predictedBoundaryCount}।
          सबसे बड़ा बिना जाँचा अंतराल {btrResult.refinementEvidence.maxUncheckedSpanSeconds} सेकंड।
          {btrResult.refinementEvidence.oneSecondExhaustive
            ? ' पूरे खोज-अंतराल के प्रत्येक सेकंड की जाँच की गई।'
            : ' हर सेकंड की पूर्ण जाँच नहीं हुई है; किसी एक सेकंड को निश्चित जन्मसमय न मानें।'}
          {btrResult.refinementEvidence.budgetTruncated && ' कुछ अतिरिक्त सूक्ष्म-जाँच बिंदु बजट-सीमा के कारण बाकी हैं।'}
        </p>

        <p role="note" className="text-xs text-[#7C4A13] bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          <strong>वास्तविक खगोलीय संधि-जाँच (D1/D9/D10/D60):</strong>{' '}
          प्रस्तावित {btrResult.astronomicalBoundaryEvidence.proposedBoundaryCount} संधियों में
          {` ${btrResult.astronomicalBoundaryEvidence.verifiedBracketCount}`} का एक-सेकंड द्विपक्षीय लग्न-जाँच अंतराल मिला;
          {` ${btrResult.astronomicalBoundaryEvidence.unresolvedBoundaryCount}`} लंबित।
          स्वतंत्र अतिरिक्त लग्न गणनाएँ {btrResult.astronomicalBoundaryEvidence.astronomyProbeCount}।
          {btrResult.astronomicalBoundaryEvidence.budgetTruncated && ' निर्धारित गणना-बजट की सीमा पूरी हुई।'}
          {' '}इसे मिलिसेकंड-सटीक संधि या स्वतंत्र Swiss प्रमाणन न मानें।
        </p>

        {btrCalculation.input && <BTRAyanamshaRankings key={getBTRCacheKey(btrCalculation.input)} input={btrCalculation.input} selected={btrResult} />}
        <div role="note" className="rounded-xl border border-[#E2ECE8] bg-[#F6FBF9] p-3 text-xs text-[#163B39] space-y-2">
          <strong>अयनांश-अंतर प्रमाण (शीर्ष जन्मक्षण, केवल पद्धति तुलना):</strong>
          <p>चयनित {btrResult.ayanamshaSensitivity.top.selectedMode} अयनांश:
            {' '}{btrResult.ayanamshaSensitivity.top.selectedMeanAyanamshaDegrees.toFixed(6)}°;
            KP उपनक्षत्र का स्वतंत्र आधार {btrResult.ayanamshaSensitivity.kpSublordMode} है।
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead><tr><th className="pr-2">पद्धति</th><th className="pr-2">लग्न °</th><th className="pr-2">अंतर ″</th><th>D9 / D60 खंड बदला?</th></tr></thead>
              <tbody>{btrResult.ayanamshaSensitivity.top.readings.map(item => (
                <tr key={item.mode}>
                  <td className="pr-2 py-0.5">{item.mode}{item.mode === 'KP' && ' (संगतता)'}</td>
                  <td className="pr-2">{item.ascendantDegrees.toFixed(5)}</td>
                  <td className="pr-2">{item.shiftArcsecondsFromSelected.toFixed(1)}</td>
                  <td>{item.differsD9 ? 'हाँ' : 'नहीं'} / {item.differsD60 ? 'हाँ' : 'नहीं'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <p>KP संगतता बनाम Swiss KP Old अयनांश अंतर:
            {' '}{btrResult.ayanamshaSensitivity.top.kpCompatibilityVsSwissOldArcseconds.toFixed(2)}″।
            यह साझा उष्णकटिबंधीय लग्न पर अयनांश-परिवर्तन का गणितीय प्रभाव है, अलग-अलग ऐप रन का प्रमाण नहीं।
          </p>
          {!btrResult.ayanamshaSensitivity.top.withinSwissFitRange1600To2100 &&
            <p className="text-amber-900 font-bold">जन्मवर्ष 1600–2100 की स्वतंत्र सत्यापित मॉडल सीमा से बाहर है।</p>}
        </div>

        {/* Verdict Box */}
        <div
          className={`p-3.5 rounded-xl border text-xs leading-relaxed flex items-start gap-2.5 ${
            btrResult.confidence === 'high'
              ? 'bg-emerald-50 text-emerald-950 border-emerald-200'
              : btrResult.confidence === 'moderate'
                ? 'bg-teal-50 text-teal-950 border-teal-200'
                : 'bg-amber-50 text-amber-950 border-amber-200'
          }`}
        >
          {btrResult.confidence === 'high' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <strong className="font-bold block text-xs sm:text-sm">शोधन निष्कर्ष:</strong>
            <p>{btrResult.verdictHindi}</p>
          </div>
        </div>

        <p role="note" className="text-xs text-[#4A6B68] rounded-lg border border-[#E2ECE8] bg-[#F6FBF9] px-3 py-2">
          प्राणपद का सूर्योदय: खगोलीय सूर्य-केंद्र, अपवर्तन रहित, UTC घटना-साक्ष्य।
          मूल जन्मक्षण का सूर्योदय: {new Date(btrResult.sunriseEvidence.baselineReferenceUtcMs).toISOString()};
          शीर्ष समय का सूर्योदय: {new Date(btrResult.sunriseEvidence.topReferenceUtcMs).toISOString()}।
          {btrResult.sunriseEvidence.crossedSunriseBoundary && ' समय-खोज में सूर्योदय सीमा पार हुई; हर उम्मीदवार के लिए अलग संदर्भ लिया गया।'}
        </p>

        {/* Explicit Uncertainty & Sandhi Warnings */}
        {btrResult.warnings.length > 0 && (
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 text-xs space-y-1 text-amber-950">
            <div className="font-bold flex items-center gap-1.5 text-amber-900">
              <Info className="w-4 h-4 shrink-0" />
              <span>सीमा एवं अनिश्चितता चेतावनियाँ:</span>
            </div>
            <ul className="list-disc list-inside space-y-0.5 text-[11px] leading-relaxed">
              {btrResult.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Verification Checkpoints */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="bg-[#F6FBF9] p-3.5 rounded-xl border border-[#E2ECE8] space-y-1">
            <span className="text-[#C69C45] font-bold block">1. वर्ग, दशा एवं KP उपनक्षत्र</span>
            <strong className="text-sm text-[#163B39] block">
              लग्न: {btrResult.topCandidate.lagnaSignHindi} | नवांश: {btrResult.topCandidate.navamshaSignHindi}
            </strong>
            <p className="text-[#4A6B68] leading-relaxed">{btrResult.tattvaResult.genderMatchHindi}</p>
          </div>

          <div className="bg-[#F6FBF9] p-3.5 rounded-xl border border-[#E2ECE8] space-y-1">
            <span className="text-[#C69C45] font-bold block">2. कुण्ड नक्षत्र परीक्षण (लग्न × 81)</span>
            <strong className="text-sm text-[#163B39] block">{btrResult.kundaResult.kundaNakshatra}</strong>
            <p className="text-[#4A6B68] leading-relaxed">{btrResult.kundaResult.kundaStatusHindi}</p>
          </div>

          <div className="bg-[#F6FBF9] p-3.5 rounded-xl border border-[#E2ECE8] space-y-1">
            <span className="text-[#C69C45] font-bold block">3. प्राणपद लग्न परीक्षण (BPHS)</span>
            <strong className="text-sm text-[#163B39] block">{btrResult.pranapadaResult.pranapadaSignHindi}</strong>
            <p className="text-[#4A6B68] leading-relaxed">{btrResult.pranapadaResult.harmonyStatusHindi}</p>
          </div>
        </div>

        {/* Supporting Factors Breakdown for Top Candidate */}
        <div className="space-y-2 pt-1">
          <h3 className="text-xs font-extrabold text-[#163B39] flex items-center gap-1.5">
            <Award className="w-4 h-4 text-[#0F766E]" />
            <span>शीर्ष समय विकल्प के समर्थक ज्योतिषीय घटक ({btrResult.topCandidate.timeFormatted}):</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {btrResult.topCandidate.supportingFactors.map((f, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] flex items-start justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <span className="font-bold text-[#163B39] block">{f.titleHindi}</span>
                  <p className="text-[11px] text-[#4A6B68] leading-snug">{f.detailHindi}</p>
                </div>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-lg shrink-0 ${
                    f.passed
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {f.score}/{f.weight}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Ranked Candidate Times Table */}
        <div className="space-y-2 pt-2 border-t border-[#E2ECE8]">
          <h3 className="text-xs font-extrabold text-[#163B39]">संभावित जन्म-समय</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F6FBF9] text-[#4A6B68] border-b border-[#E2ECE8]">
                  <th className="py-2 px-2.5 font-bold">वरीयता</th>
                  <th className="py-2 px-2.5 font-bold">संभावित समय</th>
                  <th className="py-2 px-2.5 font-bold">अंतर (मिनट)</th>
                  <th className="py-2 px-2.5 font-bold">लग्न (D1)</th>
                  <th className="py-2 px-2.5 font-bold">नवांश (D9) / दशांश (D10)</th>
                  <th className="py-2 px-2.5 font-bold">प्राणपद / कुण्ड</th>
                  <th className="py-2 px-2.5 font-bold">KP उपनक्षत्र / जैमिनी</th>
                  <th className="py-2 px-2.5 font-bold text-right">स्कोर</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2ECE8]">
                {btrResult.candidates.map(cand => (
                  <tr
                    key={`${cand.rank}-${cand.offsetSeconds}`}
                    className={cand.rank === 1 ? 'bg-[#CCFBF1]/30 font-semibold' : 'hover:bg-[#F6FBF9]'}
                  >
                    <td className="py-2 px-2.5 font-bold text-[#0F766E]">#{cand.rank}</td>
                    <td className="py-2 px-2.5 font-mono font-bold text-[#163B39]">
                      {cand.timeFormatted}
                      {cand.offsetSeconds === 0 && (
                        <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-sans">
                          मूल
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2.5 font-mono">
                      {cand.offsetMinutes > 0 ? `+${cand.offsetMinutes}` : cand.offsetMinutes} मि.
                    </td>
                    <td className="py-2 px-2.5">
                      {cand.lagnaSignHindi} ({cand.lagnaDegreeFormatted})
                    </td>
                    <td className="py-2 px-2.5">
                      D9: {cand.navamshaSignHindi} | D10: {cand.dashamshaSignHindi}
                    </td>
                    <td className="py-2 px-2.5">
                      {cand.pranapadaSignHindi} ({cand.pranapadaAligned ? 'शुभ' : 'सामान्य'}) / {cand.kundaNakshatraHindi}
                    </td>
                    <td className="py-2 px-2.5">
                      KP: {cand.kpLagnaSubLord} | UL: {cand.jaiminiUpapadaLagnaHindi}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono font-bold text-[#0F766E]">
                      {cand.score}/100
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      )}

      {/* Worldwide Location Selector Modal */}
      <SmartBirthplaceSearch
        isOpen={isLocModalOpen}
        onOpenChange={setIsLocModalOpen}
        selectedCity={selectedCity}
        onSelectCity={city => {
          setSelectedCity(city);
          setConfirmedFixedUtcOffset(false);
          setActiveAppLocation(city);
        }}
        pageTitle="जन्म समय संशोधन — जन्मस्थान"
        hideTrigger
        testIdPrefix="btr-birthplace"
      />
    </div>
  );
};
