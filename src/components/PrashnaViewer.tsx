/**
 * Prashna Kundli (Horary Astrology / प्रश्न कुण्डली)
 * KP 1-249 Horary Number System, Placidus Cusps, Sub-Lord Analysis,
 * Ruling Planets and precise horary calculations, without automated judgments.
 */

import React, { useState, useMemo } from 'react';
import { calculateKPHorary } from '../engine/kpEngine.ts';
import { parseKpHoraryNumber } from '../engine/horaryInputValidation.ts';
import { KundliChart } from './KundliChart.tsx';
import { CityLocation } from '../engine/citiesData.ts';
import {
  formatTimezoneOffset,
  getActiveAppLocation,
  setActiveAppLocation,
  utcToLocalDetails
} from '../engine/timezoneEngine.ts';
import { SmartBirthplaceSearch } from './SmartBirthplaceSearch.tsx';
import {
  HelpCircle,
  Clock,
  Sparkles,
  ChevronLeft
} from 'lucide-react';

interface Props {
  onBack?: () => void;
  initialCity?: CityLocation;
}

/** A KP query needs a real question and a deliberately chosen 1–249 number. */
export function validatePrashnaSubmission(
  question: string, numberInput: string, city: CityLocation
): string | null {
  if (!question.trim()) return 'कृपया अपना वास्तविक प्रश्न दर्ज करें।';
  if (parseKpHoraryNumber(numberInput) === null) {
    return 'प्रश्न कुंडली के लिए 1 से 249 तक सही पूरी संख्या चुनें।';
  }
  if (!Number.isFinite(city.latitude) || Math.abs(city.latitude) > 90 ||
      !Number.isFinite(city.longitude) || Math.abs(city.longitude) > 180 ||
      !Number.isFinite(city.timezone) || Math.abs(city.timezone) > 14) {
    return 'प्रश्नस्थान के निर्देशांक और समय क्षेत्र जाँचें।';
  }
  return null;
}

type ConfirmedPrashna = {
  question: string;
  number: number;
  city: CityLocation;
  utcDate: Date;
};

export const PrashnaViewer: React.FC<Props> = ({ onBack, initialCity }) => {
  const [questionText, setQuestionText] = useState('');
  const [prashnaNumberInput, setPrashnaNumberInput] = useState<string>(''); // 1 to 249
  const [selectedCity, setSelectedCity] = useState<CityLocation>(() => initialCity || getActiveAppLocation());
  const [isLocModalOpen, setIsLocModalOpen] = useState(false);
  const [confirmedPrashna, setConfirmedPrashna] = useState<ConfirmedPrashna | null>(null);
  const [submissionError, setSubmissionError] = useState('');
  const [activeTab, setActiveTab] = useState<'Chart' | 'Cusps' | 'RulingPlanets' | 'Significators'>('Chart');

  // Never silently replace an invalid number with another person's Horary #1
  // or clamp a number like 999 to #249.
  const validPrashnaNumber = parseKpHoraryNumber(prashnaNumberInput);

  // The full question/number/place/time is captured at submission; no demo chart
  // or previous page-open timestamp may be presented as the user's Horary chart.
  const horaryCalculation = useMemo(() => {
    if (!confirmedPrashna) return { result: null, error: null };
    try {
      return { result: calculateKPHorary(
        confirmedPrashna.number,
        confirmedPrashna.utcDate,
        confirmedPrashna.city.latitude,
        confirmedPrashna.city.longitude,
        'KP',
        {
          timezoneOffsetHours: confirmedPrashna.city.timezone,
          timezoneId: confirmedPrashna.city.timezoneId
        }
      ), error: null };
    } catch (error) {
      return {
        result: null,
        error: error instanceof Error ? `प्रश्न कुंडली गणना में समस्या: ${error.message}` :
          'प्रश्न कुंडली गणना नहीं हो सकी। कृपया विवरण जाँचें।'
      };
    }
  }, [confirmedPrashna]);
  const horary = horaryCalculation.result;
  const confirmedLocalTime = useMemo(() => confirmedPrashna
    ? utcToLocalDetails(confirmedPrashna.utcDate,
      confirmedPrashna.city.timezoneId, confirmedPrashna.city.timezone)
    : null, [confirmedPrashna]);

  const handleRefresh = () => {
    const error = validatePrashnaSubmission(questionText, prashnaNumberInput, selectedCity);
    if (error || validPrashnaNumber === null) {
      setSubmissionError(error || 'प्रश्न विवरण जाँचें।');
      setConfirmedPrashna(null);
      return;
    }
    setSubmissionError('');
    setConfirmedPrashna({
      question: questionText.trim(), number: validPrashnaNumber,
      city: selectedCity, utcDate: new Date()
    });
    setActiveTab('Chart');
  };

  const handleNumberChange = (val: string) => {
    setPrashnaNumberInput(val);
    setConfirmedPrashna(null);
    setSubmissionError('');
  };

  const handleRandomNumber = () => {
    const rnd = Math.floor(Math.random() * 249) + 1;
    setPrashnaNumberInput(rnd.toString());
    setConfirmedPrashna(null);
    setSubmissionError('');
  };

  return (
    <div className="space-y-3 pb-12 animate-fade-in font-devanagari">
      {/* Header Card */}
      <div className="bg-white rounded-2xl p-3 sm:p-4 border border-[#E2ECE8] shadow-xs flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#CCFBF1] text-[#0F766E] flex items-center justify-center shrink-0">
            <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base md:text-lg font-extrabold text-[#163B39] truncate">
              प्रश्न कुंडली (1–249 होरारी)
            </h2>
            
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRandomNumber}
            className="min-h-11 bg-[#F6FBF9] hover:bg-[#E2ECE8] text-[#163B39] font-bold text-xs px-3 py-2 rounded-xl border border-[#E2ECE8] transition-colors flex items-center gap-1.5 shadow-2xs"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#0F766E]" />
            <span>दैवज्ञ संख्या</span>
          </button>

          <button
            type="button"
            onClick={handleRefresh}
            className="min-h-11 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-xs transition-colors flex items-center gap-1.5 shrink-0"
          >
            <Clock className="w-4 h-4" />
            <span>तात्कालिक वेला</span>
          </button>
        </div>
      </div>

      {/* Question Form & Number Controls */}
      <div className="bg-white rounded-2xl p-3 sm:p-4 border border-[#E2ECE8] shadow-xs space-y-2.5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 sm:gap-3 text-xs items-center">
          {/* Question Text */}
          <div className="lg:col-span-6 flex items-center gap-2">
            <label className="text-[#4A6B68] font-bold shrink-0 min-w-[75px] sm:min-w-[90px]">
              पूछा गया प्रश्न:
            </label>
            <input
              type="text"
              value={questionText}
              onChange={e => {
                setQuestionText(e.target.value);
                setConfirmedPrashna(null);
                setSubmissionError('');
              }}
              placeholder="उदा. क्या मेरा व्यापार सफल होगा?"
              className="flex-1 min-w-0 min-h-11 px-3 py-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-xs sm:text-sm font-bold text-[#163B39] outline-hidden focus:border-[#0F766E]"
            />
          </div>

          {/* Horary Number (1-249) */}
          <div className="lg:col-span-3 flex items-center gap-2">
            <label className="text-[#4A6B68] font-bold shrink-0 min-w-[75px] sm:min-w-[85px]">
              होरारी संख्या:
            </label>
            <div className="relative flex-1 min-w-0">
              <input
                type="number"
                min="1"
                max="249"
                step="1"
                aria-invalid={prashnaNumberInput.trim() !== '' && validPrashnaNumber === null}
                aria-describedby={prashnaNumberInput.trim() !== '' && validPrashnaNumber === null ? 'prashna-horary-number-error' : undefined}
                value={prashnaNumberInput}
                onChange={e => handleNumberChange(e.target.value)}
                className="w-full min-h-11 px-3 py-1.5 bg-[#F6FBF9] border border-[#E2ECE8] rounded-xl text-xs sm:text-sm font-black text-[#0F766E] outline-hidden focus:border-[#0F766E]"
              />
              <span className="absolute right-2.5 top-1.5 text-[10px] text-gray-400 font-bold">/ 249</span>
            </div>
          </div>

          {/* Location Selector */}
          <div className="lg:col-span-3 flex items-center gap-2">
            <label className="text-[#4A6B68] font-bold shrink-0 min-w-[75px] sm:min-w-[85px]">
              स्थान:
            </label>
            <button
              type="button"
              onClick={() => setIsLocModalOpen(true)}
              className="flex-1 min-w-0 min-h-11 px-2.5 py-1.5 bg-[#F6FBF9] hover:bg-[#E2ECE8] border border-[#E2ECE8] rounded-xl font-bold text-[#163B39] text-left flex items-center justify-between gap-1 transition-colors"
            >
              <span className="truncate">{selectedCity.hindiName.split(' ')[0]}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[#CCFBF1] text-[#0F766E] font-bold shrink-0">
                UTC{formatTimezoneOffset(selectedCity.timezone)}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          
          <button type="button" data-testid="prashna-generate-btn"
            onClick={handleRefresh}
            className="min-h-11 px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold shadow-xs">
            प्रश्न कुंडली बनाएँ
          </button>
        </div>

        {/* Selected Horary Sub-Lord Info Banner */}
        {horary && (
        <div className="p-3 bg-[#F6FBF9] rounded-xl border border-[#E2ECE8] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-[#0F766E] text-white font-black text-xs">
              संख्या #{horary.subEntry.number}
            </span>
            <span className="font-bold text-[#163B39]">
              {horary.subEntry.signHindiName} राशि ({horary.subEntry.formattedRange})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-medium text-[#4A6B68]">
            <span>राशि स्वामी: <strong className="text-[#163B39]">{horary.subEntry.signLord}</strong></span>
            <span>•</span>
            <span>नक्षत्र स्वामी: <strong className="text-[#163B39]">{horary.subEntry.starLord}</strong></span>
            <span>•</span>
            <span>उप-स्वामी (Sub): <strong className="text-[#0F766E]">{horary.subEntry.subLordHindi} ({horary.subEntry.subLord})</strong></span>
          </div>
        </div>
        )}
      </div>

      {prashnaNumberInput.trim() !== '' && validPrashnaNumber === null && (
        <p id="prashna-horary-number-error" data-testid="prashna-invalid-horary-number" role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-3 text-xs font-bold text-amber-950">
          प्रश्न कुंडली के लिए 1 से 249 तक की पूरी संख्या दर्ज करें। गलत या अधूरी संख्या पर कोई दूसरी होरारी कुंडली नहीं बनाई जाएगी।
        </p>
      )}

      {!horary && (
        <div role="status" data-testid="prashna-awaiting-confirmation"
          className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-xs text-amber-950">
          {submissionError || horaryCalculation.error ||
            'अपना वास्तविक प्रश्न और 1–249 की होरारी संख्या दर्ज करके “प्रश्न कुंडली बनाएँ” दबाएँ।'}
        </div>
      )}

      {horary && (<>
      {/* Navigation Sub-Tabs */}
      <div role="tablist" className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scrollbar-none pb-0.5">
        {([
          { key: 'Chart', label: 'लग्न कुण्डली (Chart)' },
          { key: 'Cusps', label: '12 भाव कस्प एवं उप-स्वामी' },
          { key: 'RulingPlanets', label: 'रूलिंग प्लैनेट्स (RP)' },
          { key: 'Significators', label: '4-स्तरीय कार्येश (Significators)' },
        ] as const).map(tab => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`min-h-11 px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === tab.key
                ? 'bg-[#0F766E] text-white shadow-xs'
                : 'bg-white hover:bg-gray-50 border border-[#E2ECE8] text-[#4A6B68]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>


      {/* TAB 1: Chart View */}
      {activeTab === 'Chart' && (
        <div className="bg-white rounded-2xl p-1 sm:p-5 border border-[#E2ECE8] shadow-xs">
          <KundliChart
            planets={horary.chartPlanets}
            ascendant={horary.ascendant}
            chartTitle={`के.पी. होरारी प्रश्न कुण्डली (#${horary.horaryNumber})`}
            subTitle={`प्रश्न: "${confirmedPrashna?.question || ''}" | लग्न: ${horary.subEntry.signHindiName} (${horary.subEntry.subLordHindi} उप-स्वामी)`}
          />
        </div>
      )}

      {/* TAB 2: Cusps Table */}
      {activeTab === 'Cusps' && (
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE8] shadow-xs overflow-x-auto">
          <div className="flex items-center justify-between border-b border-[#E2ECE8] pb-2.5 mb-3">
            <h4 className="font-bold text-[#163B39] text-sm sm:text-base">
              12 प्लैसिडस भाव कस्प सारिणी (Placidus Cusps)
            </h4>
            <span className="text-xs text-[#0F766E] font-medium">होरारी संख्या #{horary.horaryNumber}</span>
          </div>

          <table className="w-full text-left text-xs min-w-[650px]">
            <thead>
              <tr className="bg-[#F6FBF9] text-[#4A6B68] border-b border-[#E2ECE8]">
                <th className="py-2.5 px-3 font-bold">भाव (Cusp)</th>
                <th className="py-2.5 px-3 font-bold">राशि</th>
                <th className="py-2.5 px-3 font-bold">अंश स्पष्ट</th>
                <th className="py-2.5 px-3 font-bold">राशि स्वामी</th>
                <th className="py-2.5 px-3 font-bold">नक्षत्र स्वामी</th>
                <th className="py-2.5 px-3 font-bold text-[#0F766E]">उप-स्वामी (Sub)</th>
                <th className="py-2.5 px-3 font-bold text-[#C69C45]">उप-उप स्वामी</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2ECE8]">
              {horary.kpCusps.map((c, i) => (
                <tr key={i} className="hover:bg-[#F6FBF9]">
                  <td className="py-2 px-3 font-bold text-[#163B39]">{c.hindiName} ({c.name})</td>
                  <td className="py-2 px-3 text-[#163B39]">{c.signName}</td>
                  <td className="py-2 px-3 font-mono text-gray-500">{c.degFormatted}</td>
                  <td className="py-2 px-3 text-[#163B39]">{c.signLord}</td>
                  <td className="py-2 px-3 text-[#163B39] font-medium">{c.starLord}</td>
                  <td className="py-2 px-3 font-bold text-[#0F766E]">{c.subLord}</td>
                  <td className="py-2 px-3 font-semibold text-[#C69C45]">{c.subSubLord}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: Ruling Planets */}
      {activeTab === 'RulingPlanets' && (
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE8] shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-[#E2ECE8] pb-2.5">
            <h4 className="font-bold text-[#163B39] text-sm sm:text-base">
              तात्कालिक रूलिंग प्लैनेट्स (Ruling Planets - RP)
            </h4>
            <span className="text-xs text-[#0F766E] font-medium">
              प्रश्न वेला: {confirmedLocalTime?.formattedDate} {confirmedLocalTime?.formattedTime}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <div className="p-3 bg-[#F6FBF9] rounded-xl border border-[#E2ECE8] space-y-1">
              <span className="text-[10px] text-gray-500 block">लग्न नक्षत्र स्वामी</span>
              <strong className="text-sm text-[#0F766E] block">{horary.rulingPlanets.lagnaStarLordHindi}</strong>
              <span className="text-[10px] text-[#163B39]">{horary.rulingPlanets.lagnaStarLord}</span>
            </div>

            <div className="p-3 bg-[#F6FBF9] rounded-xl border border-[#E2ECE8] space-y-1">
              <span className="text-[10px] text-gray-500 block">लग्न राशि स्वामी</span>
              <strong className="text-sm text-[#163B39] block">{horary.rulingPlanets.lagnaSignLordHindi}</strong>
              <span className="text-[10px] text-[#163B39]">{horary.rulingPlanets.lagnaSignLord}</span>
            </div>

            <div className="p-3 bg-[#F6FBF9] rounded-xl border border-[#E2ECE8] space-y-1">
              <span className="text-[10px] text-gray-500 block">चन्द्र नक्षत्र स्वामी</span>
              <strong className="text-sm text-[#0F766E] block">{horary.rulingPlanets.moonStarLordHindi}</strong>
              <span className="text-[10px] text-[#163B39]">{horary.rulingPlanets.moonStarLord}</span>
            </div>

            <div className="p-3 bg-[#F6FBF9] rounded-xl border border-[#E2ECE8] space-y-1">
              <span className="text-[10px] text-gray-500 block">चन्द्र राशि स्वामी</span>
              <strong className="text-sm text-[#163B39] block">{horary.rulingPlanets.moonSignLordHindi}</strong>
              <span className="text-[10px] text-[#163B39]">{horary.rulingPlanets.moonSignLord}</span>
            </div>

            <div className="p-3 bg-[#F6FBF9] rounded-xl border border-[#E2ECE8] space-y-1">
              <span className="text-[10px] text-gray-500 block">दिन स्वामी (Day Lord)</span>
              <strong className="text-sm text-[#C69C45] block">{horary.rulingPlanets.dayLordHindi}</strong>
              <span className="text-[10px] text-[#163B39]">{horary.rulingPlanets.dayLord}</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: 4-Fold Significators */}
      {activeTab === 'Significators' && (
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE8] shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2ECE8] pb-2.5">
            <h4 className="font-bold text-[#163B39] text-sm sm:text-base">
              4-स्तरीय कार्येश सारिणी (4-Fold Significators)
            </h4>
            <span className="text-xs text-[#0F766E] font-medium">कृष्णमूर्ति पद्धति नियम</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {/* Planet-wise Significators */}
            <div className="space-y-2">
              <h5 className="font-bold text-[#163B39] text-xs">ग्रहों के कार्येश भाव:</h5>
              <div className="divide-y divide-[#E2ECE8] border border-[#E2ECE8] rounded-xl overflow-hidden">
                {horary.significators.map((s, idx) => (
                  <div key={idx} className="p-2.5 bg-white flex items-center justify-between hover:bg-[#F6FBF9]">
                    <strong className="text-[#163B39]">{s.planetHindi} ({s.planetName}):</strong>
                    <div className="flex items-center gap-1 font-mono text-[#0F766E] font-bold">
                      {s.allHouses.length > 0 ? s.allHouses.map(h => `भाव ${h}`).join(', ') : '—'}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* House-wise Significators */}
            <div className="space-y-2">
              <h5 className="font-bold text-[#163B39] text-xs">भावों के कार्येश ग्रह:</h5>
              <div className="divide-y divide-[#E2ECE8] border border-[#E2ECE8] rounded-xl overflow-hidden max-h-[360px] overflow-y-auto">
                {horary.houseSignificators.map((h, idx) => (
                  <div key={idx} className="p-2.5 bg-white flex items-center justify-between hover:bg-[#F6FBF9]">
                    <strong className="text-[#163B39]">भाव {h.houseNumber}:</strong>
                    <span className="text-[#0F766E] font-semibold">
                      {h.allPlanets.length > 0 ? h.allPlanets.join(', ') : 'कोई नहीं'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      </>)}

      {/* Location Selector Modal */}
      <SmartBirthplaceSearch
        isOpen={isLocModalOpen}
        onOpenChange={setIsLocModalOpen}
        selectedCity={selectedCity}
        onSelectCity={(city) => {
          setSelectedCity(city);
          setActiveAppLocation(city);
          setConfirmedPrashna(null);
          setSubmissionError('');
        }}
        pageTitle="प्रश्न कुंडली का स्थान"
        hideTrigger
        testIdPrefix="prashna-birthplace"
      />
    </div>
  );
};
