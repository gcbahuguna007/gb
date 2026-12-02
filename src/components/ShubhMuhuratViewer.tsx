/**
 * Auspicious Muhurat Viewer (शुभ मुहूर्त)
 * High-depth calculations for Vivah, Griha Pravesh, Namkaran, Mundan, Vehicle, Business, and Property.
 * Features location-aware daily Shubh Kaal timings (Abhijit, Brahma Muhurat, Amrit Kaal, Varjyam) and
 * real Panchang-driven candidate ceremony Muhurats with worldwide timezone consistency.
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  MuhuratItem,
  calculateAuspiciousMuhurats,
  calculateInauspiciousTimings,
  checkGuruShukraAsta,
  MUHURAT_SOURCE_AUDIT,
  evaluateDateForCeremony,
  type CeremonyCategory
} from '../engine/muhuratEngine.ts';
import {
  computeCeremonyMuhuratsCached,
  computeCeremonyMuhuratsAsync
} from '../engine/workerClient.ts';
import { calculateDailyPanchang, PanchangInfo } from '../engine/astronomy.ts';
import { CityLocation } from '../engine/citiesData.ts';
import {
  getDefaultLocation,
  setDefaultLocation,
  subscribeToDefaultLocation,
  getActiveAppLocation,
  setActiveAppLocation,
  formatTimezoneOffset,
  getTodayDateString
} from '../engine/timezoneEngine.ts';
import { recordRecentLocation } from '../engine/smartLocationSearchEngine.ts';
import { SmartBirthplaceSearch } from './SmartBirthplaceSearch.tsx';
import { Sparkles, Calendar, Clock, ShieldCheck, MapPin, Sun } from 'lucide-react';

interface Props {
  onBack?: () => void;
}

export const ShubhMuhuratViewer: React.FC<Props> = React.memo(({ onBack }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedCity, setSelectedCity] = useState<CityLocation>(() => getDefaultLocation() || getActiveAppLocation());
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  // Automatically apply Settings Default Location changes to Muhurat calculations
  useEffect(() => {
    setSelectedCity(getDefaultLocation());
    return subscribeToDefaultLocation((updatedCity) => {
      setSelectedCity(updatedCity);
    });
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTodayDateString(selectedCity.timezoneId, selectedCity.timezone)
  );
  const [rangeDays, setRangeDays] = useState<number>(30);

  // Compute daily location-aware auspicious & inauspicious kaals from authoritative Panchang engine
  const panchang: PanchangInfo = useMemo(
    () =>
      calculateDailyPanchang(
        selectedDate,
        selectedCity.latitude,
        selectedCity.longitude,
        selectedCity.timezone,
        selectedCity.timezoneId
      ),
    [selectedDate, selectedCity]
  );

  const auspicious = useMemo(() => calculateAuspiciousMuhurats(panchang), [panchang]);
  const inauspicious = useMemo(() => calculateInauspiciousTimings(panchang), [panchang]);
  const astaStatus = useMemo(
    () =>
      checkGuruShukraAsta(
        selectedDate,
        selectedCity.latitude,
        selectedCity.longitude,
        selectedCity.timezone,
        selectedCity.timezoneId
      ),
    [selectedDate, selectedCity]
  );

  // Generate real candidate ceremony Muhurats for the selected location and date range (cached + Web Worker backed)
  const allMuhurats: MuhuratItem[] = useMemo(
    () => computeCeremonyMuhuratsCached(selectedDate, selectedCity, rangeDays),
    [selectedDate, selectedCity, rangeDays]
  );

  useEffect(() => {
    void computeCeremonyMuhuratsAsync(selectedDate, selectedCity, rangeDays);
  }, [selectedDate, selectedCity, rangeDays]);

  const categories = [
    { key: 'All', label: 'समस्त शुभ मुहूर्त' },
    { key: 'Daily', label: 'आज के दैनिक शुभ काल' },
    { key: 'Vivah', label: 'विवाह मुहूर्त' },
    { key: 'Griha Pravesh', label: 'गृह प्रवेश' },
    { key: 'Vehicle', label: 'वाहन क्रय' },
    { key: 'Business', label: 'व्यापार आरम्भ' },
    { key: 'Namkaran', label: 'नामकरण' },
    { key: 'Mundan', label: 'मुण्डन संस्कार' },
    { key: 'Property', label: 'सम्पत्ति क्रय' }
  ];

  const filtered =
    selectedCategory === 'All'
      ? allMuhurats
      : selectedCategory === 'Daily'
        ? []
        : allMuhurats.filter(m => m.category === selectedCategory);

  // Explain which local Panchang gates accepted/rejected a specific date,
  // not merely a list of loosely labeled promising intervals.
  const dateRuleAudit = useMemo(() => {
    if (selectedCategory === 'All' || selectedCategory === 'Daily') return null;
    return evaluateDateForCeremony(
      selectedDate,
      selectedCategory as Exclude<CeremonyCategory, 'General'>,
      selectedCity
    );
  }, [selectedDate, selectedCategory, selectedCity]);

  const ruleLabels = [
    ['tithiValid', 'तिथि'], ['varaValid', 'वार'], ['nakshatraValid', 'नक्षत्र'],
    ['yogaValid', 'योग'], ['karanaValid', 'करण'], ['bhadraClear', 'भद्रा'],
    ['sankrantiClear', 'संक्रान्ति'], ['kharmasClear', 'खरमास / अधिकमास'],
    ['guruShukraUdaya', 'गुरु-शुक्र'], ['lagnaWindowAvailable', 'शुद्ध लग्न']
  ] as const;

  return (
    <div className="space-y-4 pb-12 animate-fade-in font-devanagari">
      {/* Clean Compact Header Card */}
      <div className="jgb-module-card bg-white rounded-2xl p-4 border border-[#E2ECE8] shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#C69C45] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#163B39]">
              शुभ मुहूर्त
            </h2>
            <p className="text-xs text-[#4A6B68]">
              विवाह, गृह प्रवेश, वाहन, व्यापार, नामकरण व दैनिक शुभ काल
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-[#F6FBF9] px-2.5 py-1.5 rounded-xl border border-[#E2ECE8]">
            <Calendar className="w-3.5 h-3.5 text-[#0F766E]" />
            <span className="text-xs font-bold text-[#163B39]">आरम्भ:</span>
            <input
              type="date"
              aria-label="मुहूर्त आरम्भ तिथि"
              value={selectedDate}
              onChange={e => e.target.value && setSelectedDate(e.target.value)}
              className="text-xs font-bold text-[#163B39] bg-transparent outline-hidden"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-[#F6FBF9] px-2.5 py-1.5 rounded-xl border border-[#E2ECE8]">
            <span className="text-xs font-bold text-[#163B39]">अवधि:</span>
            <select
              aria-label="मुहूर्त खोज अवधि"
              value={rangeDays}
              onChange={e => setRangeDays(Number(e.target.value))}
              className="bg-transparent text-[#163B39] text-xs font-bold outline-hidden"
            >
              <option value={15}>15 दिन</option>
              <option value={30}>30 दिन</option>
              <option value={60}>60 दिन</option>
            </select>
          </div>

          <button
            onClick={() => setIsLocationModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F6FBF9] hover:bg-[#E2ECE8] text-[#163B39] border border-[#E2ECE8] rounded-xl text-xs font-bold transition-colors shrink-0"
          >
            <MapPin className="w-3.5 h-3.5 text-[#0F766E]" />
            <span>{selectedCity.hindiName.split(' ')[0]}</span>
            <span className="text-[10px] text-[#0F766E] font-semibold">
              UTC{formatTimezoneOffset(selectedCity.timezone)}
            </span>
          </button>
        </div>
      </div>

      <details className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
        <summary className="cursor-pointer font-bold">गणना-स्रोत और स्वतंत्र सत्यापन की स्थिति</summary>
        <p className="mt-2">खगोलीय समय और चौघड़िया का परीक्षण उपलब्ध है। विवाह/संस्कार के बहु-नियम सुझावों को शास्त्रीय रूप से पूर्ण प्रमाणित मुहूर्त न मानें।</p>
        <ul className="mt-2 space-y-2">{MUHURAT_SOURCE_AUDIT.map(row=><li key={row.method}>
          <b>{row.method}</b> — {row.status==='REFERENCE_COMPARED'?'प्रकाशित संदर्भ से तुलना उपलब्ध':'मूल संस्करण-सत्यापन शेष'}। {row.checks}
          {' '}{row.status==='VERSE_LEVEL_PARTIAL'?'(मूल श्लोक के कुछ नियमों का मिलान; पूर्ण संस्कार मुहूर्त नहीं)':''}
          {row.url&&<a className="ml-1 underline text-teal-800" href={row.url} target="_blank" rel="noopener noreferrer">स्रोत</a>}
        </li>)}</ul>
      </details>

      {/* Category Filter Buttons */}
      <div role="tablist" className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar scrollbar-none">
        {categories.map(cat => (
          <button
            key={cat.key}
            onClick={() => setSelectedCategory(cat.key)}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all shadow-xs ${
              selectedCategory === cat.key
                ? 'bg-[#0F766E] text-white shadow-[#0F766E]/20'
                : 'bg-white text-[#4A6B68] border border-[#E2ECE8] hover:text-[#163B39]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {dateRuleAudit && (
        <section data-testid="ceremony-date-rule-audit" className="jgb-module-card rounded-2xl border border-[#99D5CB] bg-white p-4 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-extrabold text-sm text-[#163B39]">चयनित दिन की नियमवार मुहूर्त जाँच</h3>
            <span data-testid="ceremony-date-eligibility" className={`text-[11px] font-bold rounded-lg px-2 py-1 ${dateRuleAudit.isEligible ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
              {dateRuleAudit.isEligible ? 'प्रारंभिक समय-खण्ड मिला' : 'प्रारंभिक छँटाई में रोक / शुद्ध समय नहीं मिला'}
            </span>
          </div>
          <p className="text-[11px] text-[#4A6B68]">
            {selectedCity.hindiName || selectedCity.name} · {selectedDate} · स्थानीय सूर्योदय {dateRuleAudit.panchang.sunrise}, सूर्यास्त {dateRuleAudit.panchang.sunset}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2" data-testid="ceremony-rule-checks">
            {ruleLabels.map(([key, label]) => {
              const pass = dateRuleAudit.shastricChecks[key];
              return <div key={key} className={`rounded-lg border px-2 py-1.5 text-xs font-bold ${pass ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
                <span aria-label={`${label} ${pass ? 'स्वीकृत' : 'अस्वीकृत'}`}>{pass ? '✓' : '×'} {label}</span>
              </div>;
            })}
          </div>
          {dateRuleAudit.rejectionReasons.length > 0 && (
            <div className="rounded-lg bg-amber-50 p-3 border border-amber-200 text-xs text-amber-900">
              <h4 className="font-bold mb-1">इस दिन की रोक के कारण</h4>
              <ul className="list-disc pl-5 space-y-1">
                {dateRuleAudit.rejectionReasons.map((reason, index) => <li key={`${index}-${reason}`}>{reason}</li>)}
              </ul>
            </div>
          )}
          <p className="text-[11px] text-[#4A6B68]">
            यह नियमों की प्रारंभिक छँटाई है; विशेषकर गृहप्रवेश में अपूर्व/सपूर्व प्रवेश, व्यक्तिगत कुंडलियाँ, वेध, जन्म-तारा, देशाचार और संस्करणवार श्लोक-पुष्टि का अलग परीक्षण आवश्यक है।
          </p>
        </section>
      )}

      {/* Daily Shubh Kaal Section for Selected Location */}
      {(panchang.isPolarDay || panchang.isPolarNight) && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
          इस स्थान/तिथि पर सामान्य सूर्योदय या सूर्यास्त नहीं है। सूर्योदय-आधारित चौघड़िया और संस्कार मुहूर्त प्रमाणित रूप में उपलब्ध नहीं हैं।
        </p>
      )}
      {(selectedCategory === 'All' || selectedCategory === 'Daily') && !(panchang.isPolarDay || panchang.isPolarNight) && (
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E2ECE8] shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECE8] pb-2">
            <div className="flex items-center gap-2">
              <Sun className="w-4 h-4 text-[#C69C45]" />
              <h3 className="font-extrabold text-sm text-[#163B39]">
                चयनित तिथि के दैनिक शुभ मुहूर्त ({selectedCity.hindiName.split(' ')[0]} स्थान अनुसार)
              </h3>
            </div>
            <span className="text-[11px] text-[#4A6B68]">
              सूर्योदय: {panchang.sunrise} • सूर्यास्त: {panchang.sunset} • नक्षत्र: {panchang.nakshatra.hindiName}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F6FBF9] px-3 py-2 rounded-xl border border-[#E2ECE8] text-[11px] text-[#163B39]">
            <span>
              <strong>संवत् {panchang.samvat.vikramSamvat} ({panchang.samvat.samvatsaraHindiName})</strong> • <strong>पूर्णिमांत मास:</strong> {panchang.samvat.masaPurnimanta} ({panchang.tithi.pakshaHindi}) • <strong>सौर मास:</strong> {panchang.sauraVivaran.sauraMasaHindi} ({panchang.sauraVivaran.sauraPravishtaFormatted}) • <strong>अयन/गोल:</strong> {panchang.sauraVivaran.ayanaHindi}, {panchang.sauraVivaran.golaHindi}
            </span>
            <span className="font-bold text-[#0F766E] tabular-nums">
              {panchang.sauraVivaran.dinamanaDisplay} • {panchang.sauraVivaran.ratrimanaDisplay}
            </span>
          </div>
          {panchang.nakshatra.bhoga && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F6FBF9] px-3 py-1.5 rounded-xl border border-[#E2ECE8] text-[11px] text-[#4A6B68]">
              <span>
                <strong className="text-[#163B39]">नक्षत्र ({panchang.nakshatra.hindiName}):</strong> आरम्भ {panchang.nakshatra.bhoga.startTime} • समाप्ति {panchang.nakshatra.bhoga.endTime}
              </span>
              <span className="font-bold text-[#0F766E] tabular-nums">
                {panchang.nakshatra.bhoga.totalBhogaDisplay} • {panchang.nakshatra.bhoga.bhuktaDisplay} • {panchang.nakshatra.bhoga.bhogyaDisplay}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-900">अभिजित मुहूर्त</span>
                <span className="text-[10px] bg-emerald-200 text-emerald-800 px-1.5 py-0.5 rounded font-bold">सर्वश्रेष्ठ</span>
              </div>
              <strong className="text-emerald-800 font-mono text-xs block">{auspicious.abhijitMuhurat}</strong>
              <p className="text-[10px] text-emerald-700">विजय एवं समस्त शुभ कार्य सिद्धि हेतु प्रशस्त</p>
            </div>

            <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-900">ब्रह्म मुहूर्त</span>
                <span className="text-[10px] bg-amber-200 text-amber-800 px-1.5 py-0.5 rounded font-bold">उपासना</span>
              </div>
              <strong className="text-amber-800 font-mono text-xs block">{auspicious.brahmaMuhurat}</strong>
              <p className="text-[10px] text-amber-700">पूजा, ध्यान व ज्ञानार्जन हेतु सर्वोत्तम</p>
            </div>

            <div className="p-3 bg-teal-50/70 border border-teal-200 rounded-xl space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-teal-900">अमृत काल ({panchang.nakshatra.hindiName})</span>
                <span className="text-[10px] bg-teal-200 text-teal-800 px-1.5 py-0.5 rounded font-bold">अति शुभ</span>
              </div>
              <strong className="text-teal-800 font-mono text-xs block">{auspicious.amritKaal}</strong>
              <p className="text-[10px] text-teal-700">नक्षत्र अमृत-घटी आधारित नूतन संकल्प काल</p>
            </div>

            <div className="p-3 bg-purple-50/70 border border-purple-200 rounded-xl space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-purple-900">गोधूलि मुहूर्त</span>
                <span className="text-[10px] bg-purple-200 text-purple-800 px-1.5 py-0.5 rounded font-bold">संध्या</span>
              </div>
              <strong className="text-purple-800 font-mono text-xs block">{auspicious.godhuliMuhurat}</strong>
              <p className="text-[10px] text-purple-700">गृह प्रवेश व दीप प्रज्वलन हेतु शुभ</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] pt-1">
            <div className="bg-rose-50/70 border border-rose-200 text-rose-900 px-3 py-1.5 rounded-lg flex items-center justify-between">
              <span className="font-bold">राहुकाल (त्याज्य):</span>
              <span className="font-mono font-semibold">{inauspicious.rahuKaal}</span>
            </div>
            <div className="bg-orange-50/70 border border-orange-200 text-orange-900 px-3 py-1.5 rounded-lg flex items-center justify-between">
              <span className="font-bold">वर्ज्यम् (विषघटी):</span>
              <span className="font-mono font-semibold">{inauspicious.varjyam}</span>
            </div>
            <div className="bg-slate-50 border border-[#E2ECE8] text-[#163B39] px-3 py-1.5 rounded-lg flex items-center justify-between">
              <span className="font-bold">तारा बल:</span>
              <span className="font-semibold text-[#0F766E]">{astaStatus.statusHindi.split(' — ')[0]}</span>
            </div>
          </div>
        </div>
      )}

      {/* Muhurat Cards Grid */}
      {filtered.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(item => (
            <div key={item.id} className="jgb-module-card bg-white p-5 rounded-2xl border border-[#E2ECE8] shadow-xs space-y-3">
              <div className="flex items-start justify-between gap-2 border-b border-[#E2ECE8] pb-3">
                <div>
                  <span className="text-[11px] font-bold text-[#C69C45] bg-[#FEF3C7] px-2.5 py-0.5 rounded-full inline-block mb-1">
                    {item.categoryHindi}
                  </span>
                  <h4 className="text-base font-bold text-[#163B39]">{item.hindiName}</h4>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  {item.suitability.includes('अति शुभ')
                    ? 'उच्च-स्कोर समय-सुझाव'
                    : item.suitability.includes('शुभ')
                      ? 'समय-सुझाव'
                      : 'प्रारंभिक समय-सुझाव'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-2 bg-[#F6FBF9] p-2 rounded-lg">
                  <Calendar className="w-3.5 h-3.5 text-[#0F766E]" />
                  <span>{item.dateStr}</span>
                </div>
                <div className="flex items-center gap-2 bg-[#F6FBF9] p-2 rounded-lg">
                  <Clock className="w-3.5 h-3.5 text-[#C69C45]" />
                  <span className="font-semibold">{item.timeRange}</span>
                </div>
              </div>

              <div className="space-y-1 text-xs">
                <div className="flex items-center justify-between text-[#4A6B68]">
                  <span>तिथि व नक्षत्र:</span>
                  <strong className="text-[#163B39]">
                    {item.tithi} | {item.nakshatra}
                  </strong>
                </div>
                <div className="flex items-center justify-between text-[#4A6B68]">
                  <span>प्रशस्त लग्न:</span>
                  <strong className="text-[#0F766E]">{item.lagna}</strong>
                </div>
              </div>

              <p className="text-xs text-[#163B39] bg-[#F6FBF9] p-2.5 rounded-xl border border-[#E2ECE8] leading-relaxed">
                <span className="font-bold text-[#0F766E]">विशेष टिप्पणी: </span>
                {item.notesHindi}
              </p>
              <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-100 rounded-md px-2 py-1.5">
                संस्करण-जाँच: {item.classicalSourceValidation==='PARTIAL'?'कुछ श्लोक मिले हैं':'मूल संस्करणवार पुष्टि शेष'}। केवल सामान्य पंचांग से अंतिम संस्कार-मुहूर्त प्रमाणित नहीं।
              </p>
            </div>
          ))}
        </div>
      )}

      {/* General Rules Box */}
      <div className="jgb-module-card bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE8] shadow-xs space-y-3">
        <h3 className="font-bold text-sm sm:text-base text-[#163B39] flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#0F766E]" />
          प्रारंभिक मुहूर्त छँटाई के नियम (ग्रंथवार पूर्ण पुष्टि लंबित)
        </h3>
        <ul className="list-disc list-inside space-y-1.5 text-xs text-[#4A6B68] leading-relaxed">
          <li>
            ऐप की चयनित परंपरागत नीति में विवाह, गृह प्रवेश एवं मुण्डन के लिए गुरु-शुक्र मौढ्य की जाँच होती है ({astaStatus.statusHindi}); इसकी सीमा सभी ग्रंथों में एक जैसी नहीं मानी गई।
          </li>
          <li>
            गृह प्रवेश हेतु स्थिर एवं द्विस्वभाव लग्न प्रशस्त हैं तथा अग्निवास पृथ्वी पर होना मंगलकारी होता है।
          </li>
          <li>
            राहुकाल ({inauspicious.rahuKaal}), वर्ज्यम् ({inauspicious.varjyam}), गुलिक काल ({inauspicious.gulikaKaal}) और यमगण्ड ({inauspicious.yamaganda}) को त्याग कर ही शुद्ध लग्न समय-खण्ड निर्धारित किए गए हैं।
          </li>
          <li>
            तिथि/नक्षत्र, भद्रा ({inauspicious.bhadra}), सूर्य संक्रान्ति तथा व्यतीपात/वैधृति जैसे दोष स्क्रीन किए जाते हैं; व्यक्तिगत जन्म-सम्बन्धी निषेध और समस्त अपवादों की अभी अलग जाँच आवश्यक है।
          </li>
        </ul>
      </div>

      {/* Location Selector Modal */}
      <SmartBirthplaceSearch
        isOpen={isLocationModalOpen}
        onOpenChange={setIsLocationModalOpen}
        selectedCity={selectedCity}
        onSelectCity={city => {
          recordRecentLocation(city);
          const updated = setDefaultLocation(city);
          setSelectedCity(updated);
        }}
        pageTitle="शुभ मुहूर्त का स्थान"
        hideTrigger
        testIdPrefix="muhurat-birthplace"
      />
    </div>
  );
});
