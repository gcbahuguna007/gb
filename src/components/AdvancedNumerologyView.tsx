import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calculator, Sparkles, Grid, Calendar, User, FileText, Download, Phone, Car, Briefcase, HeartHandshake, Languages, Printer, X } from 'lucide-react';
import { latinNameNumbers, birthNumbers } from '../engine/numerologyEngine';
import { PLANET_NAMES, loShu } from '../engine/numerologyAdvanced';
import { getActiveAppLocation, getTodayDateString } from '../engine/timezoneEngine.ts';
import {
  dateProfile,
  phoneProfile,
  numberForLabel,
  experimentalPlanetTimeline,
  compareDates,
  vehicleRegistrationProfile,
  personalDayProfile,
  printableReportHtml,
  confirmedHindiNameProfile,
  detailedNumerologyReport
} from '../engine/numerologyResearch';

export type NumerologySubTabKey =
  | 'mulank'
  | 'loshu'
  | 'namank'
  | 'mobile_vahan'
  | 'dasha'
  | 'report';

export const NUMEROLOGY_SUB_TABS: { key: NumerologySubTabKey; label: string }[] = [
  { key: 'mulank', label: 'मूलांक व भाग्यांक' },
  { key: 'loshu', label: 'लो शू व चक्र' },
  { key: 'namank', label: 'नामांक' },
  { key: 'mobile_vahan', label: 'मोबाइल व वाहन' },
  { key: 'dasha', label: 'अंक ग्रह-दशा' },
  { key: 'report', label: 'गणना रिपोर्ट व PDF' },
];

export interface AdvancedNumerologyViewProps {
  onBack?: () => void;
  initialDate?: string;
  initialName?: string;
  embeddedInKundli?: boolean;
}

const getCurrentNumerologyDate = (): string => {
  const city = getActiveAppLocation();
  return getTodayDateString(city.timezoneId, city.timezone);
};

export const AdvancedNumerologyView: React.FC<AdvancedNumerologyViewProps> = ({
  onBack,
  initialDate,
  initialName,
  embeddedInKundli = false,
}) => {
  const [date, setDate] = useState<string>(
    initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : '1990-05-15'
  );
  const [name, setName] = useState<string>(() => {
    if (initialName && /^[a-zA-Z .'-]+$/.test(initialName.trim())) {
      return initialName.trim();
    }
    return 'Ganesh Bahuguna';
  });
  const [hindiName, setHindiName] = useState<string>(() => {
    if (initialName && /[\u0900-\u097f]/.test(initialName.trim())) {
      return initialName.trim();
    }
    return 'गणेश बहुगुणा';
  });
  const [romanName, setRomanName] = useState<string>(() => {
    if (initialName && /^[a-zA-Z .'-]+$/.test(initialName.trim())) {
      return initialName.trim();
    }
    return 'Ganesh Bahuguna';
  });
  const [mobile, setMobile] = useState<string>('9876543210');
  const [vehicle, setVehicle] = useState<string>('UK07AB1234');
  const [businessName, setBusinessName] = useState<string>('Shree Ganesh Jyotish');
  const [compareDate, setCompareDate] = useState<string>('1992-08-21');
  // Use the user's chosen city, not the UTC calendar day (which can still be
  // yesterday for several hours after midnight in India).
  const [analysisDate, setAnalysisDate] = useState<string>(getCurrentNumerologyDate);
  const [year, setYear] = useState<number>(() => Number(getCurrentNumerologyDate().slice(0, 4)));

  // Primary sub-tab and inner tabs so EVERY section inside Numerology is organized in tabs
  const [activeSubTab, setActiveSubTab] = useState<NumerologySubTabKey>('mulank');
  const [mulankInnerTab, setMulankInnerTab] = useState<'summary' | 'cycles' | 'inputs'>('summary');
  const [loshuInnerTab, setLoshuInnerTab] = useState<'grid' | 'missing' | 'pinnacle'>('grid');
  const [namankInnerTab, setNamankInnerTab] = useState<'hindi' | 'chaldean' | 'pythagorean'>('hindi');
  const [utilityInnerTab, setUtilityInnerTab] = useState<'mobile' | 'vehicle' | 'business' | 'compatibility'>('mobile');
  const [dashaInnerTab, setDashaInnerTab] = useState<'antardasha' | 'mahadasha'>('antardasha');
  const [reportInnerTab, setReportInnerTab] = useState<'phaladesh' | 'print_pdf'>('phaladesh');

  const [selectedMahaIdx, setSelectedMahaIdx] = useState<number>(0);
  const [showPrintPreviewModal, setShowPrintPreviewModal] = useState<boolean>(false);
  const printIframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)) {
      setDate(initialDate);
    }
  }, [initialDate]);

  useEffect(() => {
    if (!initialName || !initialName.trim()) return;
    const trimmed = initialName.trim();
    if (/[\u0900-\u097f]/.test(trimmed)) {
      setHindiName(trimmed);
    } else if (/^[a-zA-Z .'-]+$/.test(trimmed)) {
      setName(trimmed);
      setRomanName(trimmed);
    }
  }, [initialName]);

  const profile = useMemo(() => dateProfile(date), [date]);
  const basicBirth = useMemo(() => birthNumbers(date), [date]);
  const grid = useMemo(() => loShu(date), [date]);
  const chaldean = useMemo(() => numberForLabel(name, 'chaldean'), [name]);
  const pythagorean = useMemo(() => numberForLabel(name, 'pythagorean'), [name]);
  const latinSplit = useMemo(() => latinNameNumbers(name), [name]);
  const confirmedHindi = useMemo(() => confirmedHindiNameProfile(hindiName, romanName), [hindiName, romanName]);
  const phone = useMemo(() => phoneProfile(mobile), [mobile]);
  const vehicleProfile = useMemo(() => vehicleRegistrationProfile(vehicle), [vehicle]);
  const businessProfile = useMemo(() => numberForLabel(businessName, 'chaldean'), [businessName]);
  const dayProfile = useMemo(() => personalDayProfile(date, analysisDate), [date, analysisDate]);
  const timeline = useMemo(() => experimentalPlanetTimeline(date, year), [date, year]);
  const compatibility = useMemo(() => compareDates(date, compareDate), [date, compareDate]);

  useEffect(() => {
    if (timeline && timeline.length > 0) {
      const activeIdx = timeline.findIndex(t => t.active);
      if (activeIdx >= 0) {
        setSelectedMahaIdx(activeIdx);
      }
    }
  }, [timeline]);

  const fullReport = useMemo(
    () =>
      detailedNumerologyReport({
        date,
        name,
        hindiName,
        romanName,
        mobile,
        vehicle,
        analysisDate,
        year,
      }) || '',
    [date, name, hindiName, romanName, mobile, vehicle, analysisDate, year]
  );

  const printableHtml = useMemo(
    () => (fullReport ? printableReportHtml(fullReport) : ''),
    [fullReport]
  );

  const downloadReport = () => {
    if (!fullReport) return;
    const blob = new Blob([fullReport], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `numerology-report-${date}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPrintableHtml = () => {
    if (!printableHtml) return;
    const blob = new Blob([printableHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `numerology-report-${date}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openAndPrintReport = () => {
    if (!printableHtml) return;
    setShowPrintPreviewModal(true);
  };

  const triggerIframePrint = () => {
    try {
      if (printIframeRef.current?.contentWindow) {
        printIframeRef.current.contentWindow.focus();
        printIframeRef.current.contentWindow.print();
      } else {
        window.print();
      }
    } catch {
      window.print();
    }
  };

  const mulankNum = profile?.day?.root ?? basicBirth?.birthNumber ?? 0;
  const bhagyankNum = profile?.life?.root ?? basicBirth?.lifePath ?? 0;
  const attitudeNum = profile?.attitude?.root ?? basicBirth?.attitude ?? 0;
  const personalYearNum = dayProfile?.personalYear ?? (basicBirth ? basicBirth.personalYear(year) : 0);

  return (
    <div
      data-testid={embeddedInKundli ? 'kundli-embedded-numerology-view' : 'standalone-numerology-view'}
      className={embeddedInKundli ? 'space-y-2.5 text-slate-900' : 'min-h-screen bg-[#FAF7F2] text-slate-900 pb-24'}
    >
      {/* Top Header (Standalone mode only) */}
      {!embeddedInKundli && (
        <div className="bg-gradient-to-r from-[#5D101D] via-[#7A1C24] to-[#5D101D] text-white p-4 sticky top-0 z-20 shadow-md flex items-center justify-between">
          <div className="flex items-center gap-3">
            
            <div>
              <h1 className="text-lg sm:text-xl font-bold flex items-center gap-2">
                <Calculator className="w-5 h-5 text-amber-300" />
                अंक ज्योतिष (Numerology)
              </h1>
              <p className="text-xs text-amber-100/90">मूलांक, भाग्यांक, नामांक, लो शू ग्रिड व ग्रह-दशा</p>
            </div>
          </div>
        </div>
      )}

      <div className={embeddedInKundli ? 'space-y-2.5' : 'max-w-4xl mx-auto p-4 space-y-3'}>
        {/* Compact Active Profile & Quick Controls Bar */}
        <div className="bg-white rounded-xl p-2.5 shadow-xs border border-[#E8DFD1] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-100 border border-amber-300 text-[#8B1E24] flex items-center justify-center font-black text-xs shrink-0">
              {mulankNum && bhagyankNum ? `${mulankNum}/${bhagyankNum}` : 'अंक'}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-slate-900 truncate">
                {hindiName || name} <span className="text-slate-500 font-semibold">({date})</span>
              </div>
              {profile && (
                <div className="text-[11px] text-[#8B1E24] font-bold">
                  मूलांक {mulankNum} ({PLANET_NAMES[mulankNum] || '—'}) • भाग्यांक {bhagyankNum} ({PLANET_NAMES[bhagyankNum] || '—'}) • नामांक {chaldean?.root ?? '—'} • वर्षांक {personalYearNum || '—'}
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              aria-label="जन्मतिथि"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="text-xs bg-[#FAF7F2] border border-[#D4C5B1] rounded-lg px-2 py-1 text-slate-900 font-bold focus:outline-none focus:border-[#FF6F00]"
            />
            
          </div>
        </div>

        {/* Primary 3-Column Sub-Tab Selector Grid (Matches Jaimini/KP/Dasha sub-tab grids) */}
        <div className="bg-white rounded-xl p-2.5 border border-[#E8DFD1] shadow-xs">
          <div data-testid="numerology-subtab-grid" className="grid grid-cols-3 gap-1.5">
            {NUMEROLOGY_SUB_TABS.map((tab) => {
              const isSelected = activeSubTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  data-testid={`numerology-subtab-${tab.key}`}
                  onClick={() => setActiveSubTab(tab.key)}
                  className={`flex items-center justify-center p-2 rounded-lg border text-center transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#FFFDF9] border-[#FF6F00] shadow-xs ring-1 ring-[#FF6F00]/30 font-black text-[#BF360C]'
                      : 'bg-[#FAF7F2]/60 border-[#E8DFD1] hover:bg-white text-slate-900 font-bold'
                  }`}
                >
                  <span className="text-xs leading-tight">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {!profile ? (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
            कृपया मान्य जन्मतिथि चुनें (उदा. 1990-05-15)।
          </div>
        ) : (
          <>
            {/* ================================================================= */}
            {/* SUB-TAB 1: मूलांक व भाग्यांक (with Inner Tabs)                     */}
            {/* ================================================================= */}
            {activeSubTab === 'mulank' && (
              <div data-testid="numerology-panel-mulank" className="bg-white rounded-2xl p-3.5 shadow-xs border border-[#E8DFD1] space-y-3">
                <div data-testid="numerology-inner-tabs-mulank" className="grid grid-cols-3 gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E8DFD1]">
                  {[
                    { key: 'summary' as const, label: 'मूल अंक सार' },
                    { key: 'cycles' as const, label: 'वर्ष • मास • दिन' },
                    { key: 'inputs' as const, label: 'जन्म विवरण संपादन' },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      data-testid={`numerology-mulank-tab-${t.key}`}
                      onClick={() => setMulankInnerTab(t.key)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        mulankInnerTab === t.key
                          ? 'bg-[#0F766E] text-white shadow-xs'
                          : 'text-[#163B39] hover:bg-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {mulankInnerTab === 'summary' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-center">
                        <div className="text-xs font-bold text-amber-900">मूलांक (Birth Root)</div>
                        <div className="text-3xl font-black text-[#8B1E24] my-1">{mulankNum}</div>
                        <div className="text-[11px] font-bold text-amber-800">{PLANET_NAMES[mulankNum] || '—'}</div>
                      </div>

                      <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-center">
                        <div className="text-xs font-bold text-emerald-900">भाग्यांक (Life Path)</div>
                        <div className="text-3xl font-black text-[#0F766E] my-1">{bhagyankNum}</div>
                        <div className="text-[11px] font-bold text-emerald-800">{PLANET_NAMES[bhagyankNum] || '—'}</div>
                      </div>

                      <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 text-center">
                        <div className="text-xs font-bold text-indigo-900">दृष्टिकोण अंक</div>
                        <div className="text-3xl font-black text-indigo-950 my-1">{attitudeNum}</div>
                        <div className="text-[11px] font-bold text-indigo-800">{PLANET_NAMES[attitudeNum] || '—'}</div>
                      </div>

                      <div className="p-3 rounded-xl bg-purple-50/70 border border-purple-200 text-center">
                        <div className="text-xs font-bold text-purple-900">मास्टर व कर्म ऋण</div>
                        <div className="text-2xl font-black text-purple-950 my-1">
                          {profile.life?.master ?? profile.day?.master ?? 'सामान्य'}
                        </div>
                        <div className="text-[11px] font-bold text-purple-800">
                          कर्म ऋण: {profile.karmicDebt ?? 'कोई नहीं'}
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1">
                          संयुक्त भाग्यांक: {profile.life?.compound ?? '—'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {mulankInnerTab === 'cycles' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-amber-600" /> विश्लेषण वर्ष (Target Year)
                        </label>
                        <input
                          type="number"
                          value={year}
                          onChange={(e) => setYear(Number(e.target.value) || Number(getCurrentNumerologyDate().slice(0, 4)))}
                          className="w-full bg-[#FAF7F2] border border-[#D4C5B1] rounded-xl p-2 text-sm text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-amber-600" /> व्यक्तिगत मास/दिन तारीख
                        </label>
                        <input
                          type="date"
                          value={analysisDate}
                          onChange={(e) => setAnalysisDate(e.target.value)}
                          className="w-full bg-[#FAF7F2] border border-[#D4C5B1] rounded-xl p-2 text-sm text-slate-900"
                        />
                      </div>
                    </div>

                    {dayProfile && (
                      <div className="grid grid-cols-3 gap-2.5 text-center">
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                          <div className="text-xs font-bold text-emerald-800">व्यक्तिगत वर्ष</div>
                          <div className="text-2xl font-black text-emerald-950 my-1">{dayProfile.personalYear}</div>
                          <div className="text-[11px] text-emerald-700">{PLANET_NAMES[dayProfile.personalYear]}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-teal-50 border border-teal-200">
                          <div className="text-xs font-bold text-teal-800">व्यक्तिगत मास</div>
                          <div className="text-2xl font-black text-teal-950 my-1">{dayProfile.personalMonth}</div>
                          <div className="text-[11px] text-teal-700">{PLANET_NAMES[dayProfile.personalMonth]}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-cyan-50 border border-cyan-200">
                          <div className="text-xs font-bold text-cyan-800">व्यक्तिगत दिन</div>
                          <div className="text-2xl font-black text-cyan-950 my-1">{dayProfile.personalDay}</div>
                          <div className="text-[11px] text-cyan-700">{PLANET_NAMES[dayProfile.personalDay]}</div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {mulankInnerTab === 'inputs' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">जन्मतिथि (YYYY-MM-DD)</label>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full bg-[#FAF7F2] border border-[#D4C5B1] rounded-xl p-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">अंग्रेज़ी नाम (A–Z)</label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full bg-[#FAF7F2] border border-[#D4C5B1] rounded-xl p-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">हिंदी नाम (देवनागरी)</label>
                      <input
                        type="text"
                        value={hindiName}
                        onChange={(e) => setHindiName(e.target.value)}
                        className="w-full bg-[#FAF7F2] border border-[#D4C5B1] rounded-xl p-2 text-sm"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================================================================= */}
            {/* SUB-TAB 2: लो शू व चक्र (with Inner Tabs)                          */}
            {/* ================================================================= */}
            {activeSubTab === 'loshu' && (
              <div data-testid="numerology-panel-loshu" className="bg-white rounded-2xl p-3.5 shadow-xs border border-[#E8DFD1] space-y-3">
                <div data-testid="numerology-inner-tabs-loshu" className="grid grid-cols-3 gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E8DFD1]">
                  {[
                    { key: 'grid' as const, label: 'Lo Shu ग्रिड' },
                    { key: 'missing' as const, label: 'अनुपस्थित व आवृत्ति' },
                    { key: 'pinnacle' as const, label: 'Pinnacle व Challenge' },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      data-testid={`numerology-loshu-tab-${t.key}`}
                      onClick={() => setLoshuInnerTab(t.key)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        loshuInnerTab === t.key
                          ? 'bg-[#0F766E] text-white shadow-xs'
                          : 'text-[#163B39] hover:bg-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {loshuInnerTab === 'grid' && grid && (
                  <div className="space-y-2.5">
                    <h4 className="text-xs sm:text-sm font-bold text-[#163B39] flex items-center gap-1.5">
                      <Grid className="w-4 h-4 text-[#0F766E]" /> Lo Shu ग्रिड (3×3 पारंपरिक क्रम: 4-9-2 / 3-5-7 / 8-1-6)
                    </h4>
                    <div className="grid grid-cols-3 gap-2.5 max-w-[300px] mx-auto">
                      {grid.map((cell) => {
                        const isPresent = cell.count > 0;
                        return (
                          <div
                            key={cell.number}
                            className={`p-3 rounded-xl border-2 text-center transition-all ${
                              isPresent
                                ? 'bg-amber-50/90 border-amber-300 text-slate-900 shadow-2xs'
                                : 'bg-slate-50 border-slate-200 text-slate-400'
                            }`}
                          >
                            <div className="text-[11px] font-bold text-slate-500">
                              अंक {cell.number} ({PLANET_NAMES[cell.number]?.split(' ')[0]})
                            </div>
                            <div className="text-xl font-black text-[#8B1E24] my-0.5">
                              {isPresent ? String(cell.number).repeat(cell.count) : '—'}
                            </div>
                            <div className="text-[10px] font-semibold">आवृत्ति: {cell.count}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {loshuInnerTab === 'missing' && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                      <div className="text-xs font-bold text-amber-950 mb-1.5">अनुपस्थित Lo Shu अंक:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {profile.missing.map((n) => (
                          <span key={n} className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-xs font-bold text-slate-800">
                            अंक {n} ({PLANET_NAMES[n]})
                          </span>
                        ))}
                        {profile.missing.length === 0 && (
                          <span className="text-xs font-bold text-emerald-800">सभी 9 अंक जन्मतिथि में उपस्थित हैं!</span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5 text-center">
                      {profile.repeat.map((r) => (
                        <div
                          key={r.number}
                          className={`p-2 rounded-xl border ${
                            r.count > 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-50 border-slate-200 opacity-60'
                          }`}
                        >
                          <div className="text-[11px] font-bold text-slate-600">अंक {r.number}</div>
                          <div className="text-sm font-black text-[#163B39]">{r.count}×</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {loshuInnerTab === 'pinnacle' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {profile.pinnacles.map((p, idx) => (
                        <div key={idx} className="p-3 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] text-center">
                          <div className="text-xs font-bold text-[#0F766E]">Pinnacle {idx + 1}</div>
                          <div className="text-2xl font-black text-[#163B39] my-1">{p}</div>
                          <div className="text-[11px] text-slate-600">
                            {idx < 3
                              ? `समाप्ति आयु: ${profile.pinnaclesEndAges[idx]} वर्ष`
                              : `${profile.pinnaclesEndAges[2]}+ वर्ष`}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {profile.challenges.map((c, idx) => (
                        <div key={idx} className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-center">
                          <div className="text-xs font-bold text-amber-900">Challenge {idx + 1}</div>
                          <div className="text-xl font-black text-[#8B1E24] my-1">{c}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================================================================= */}
            {/* SUB-TAB 3: नामांक (with Inner Tabs)                                */}
            {/* ================================================================= */}
            {activeSubTab === 'namank' && (
              <div data-testid="numerology-panel-namank" className="bg-white rounded-2xl p-3.5 shadow-xs border border-[#E8DFD1] space-y-3">
                <div data-testid="numerology-inner-tabs-namank" className="grid grid-cols-3 gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E8DFD1]">
                  {[
                    { key: 'hindi' as const, label: 'हिंदी नामांक' },
                    { key: 'chaldean' as const, label: 'Chaldean नामांक' },
                    { key: 'pythagorean' as const, label: 'Pythagorean नामांक' },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      data-testid={`numerology-namank-tab-${t.key}`}
                      onClick={() => setNamankInnerTab(t.key)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        namankInnerTab === t.key
                          ? 'bg-[#0F766E] text-white shadow-xs'
                          : 'text-[#163B39] hover:bg-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {namankInnerTab === 'hindi' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                          <Languages className="w-3.5 h-3.5 text-[#0F766E]" /> हिंदी नाम (देवनागरी)
                        </label>
                        <input
                          type="text"
                          value={hindiName}
                          onChange={(e) => setHindiName(e.target.value)}
                          className="w-full bg-[#FAF7F2] border border-[#D4C5B1] rounded-xl p-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          पुष्टि की गई अंग्रेज़ी वर्तनी (Confirmed Roman)
                        </label>
                        <input
                          type="text"
                          value={romanName}
                          onChange={(e) => setRomanName(e.target.value)}
                          className="w-full bg-[#FAF7F2] border border-[#D4C5B1] rounded-xl p-2 text-sm"
                        />
                      </div>
                    </div>

                    {confirmedHindi ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                          <div className="font-bold text-amber-900">हिंदी नाम Chaldean नामांक</div>
                          <div className="text-xl font-black text-[#8B1E24] my-1">
                            {confirmedHindi.chaldean.compound} → {confirmedHindi.chaldean.root}
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                          <div className="font-bold text-emerald-900">हिंदी नाम Pythagorean नामांक</div>
                          <div className="text-xl font-black text-[#0F766E] my-1">
                            {confirmedHindi.pythagorean.compound} → {confirmedHindi.pythagorean.root}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-amber-800 bg-amber-50 p-2.5 rounded-xl border border-amber-200">
                        हिंदी नाम का सटीक नामांक निकालने के लिए देवनागरी नाम और पुष्टि की गई अंग्रेज़ी (A–Z) वर्तनी दोनों दर्ज करें।
                      </p>
                    )}
                  </div>
                )}

                {namankInnerTab === 'chaldean' && (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-[#0F766E]" /> अंग्रेज़ी नाम (Chaldean)
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full bg-[#FAF7F2] border border-[#D4C5B1] rounded-xl p-2 text-sm"
                      />
                    </div>
                    {chaldean && (
                      <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-amber-900">Chaldean नामांक ({name})</div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[11px] font-bold text-slate-500 block">Compound → Root</span>
                          <span className="text-2xl font-black text-[#8B1E24]">
                            {chaldean.compound} → {chaldean.root}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {namankInnerTab === 'pythagorean' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
                      <div className="p-3 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8]">
                        <div className="text-xs font-bold text-[#0F766E]">अभिव्यक्ति (Expression)</div>
                        <div className="text-2xl font-black text-[#163B39] my-1">
                          {pythagorean ? `${pythagorean.compound} → ${pythagorean.root}` : latinSplit?.expression ?? '—'}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200">
                        <div className="text-xs font-bold text-indigo-900">आंतरिक प्रेरणा (Soul Urge)</div>
                        <div className="text-2xl font-black text-indigo-950 my-1">{latinSplit?.soulUrge ?? '—'}</div>
                        <div className="text-[11px] text-slate-600">स्वर (Vowels) का मूलांक</div>
                      </div>
                      <div className="p-3 rounded-xl bg-purple-50 border border-purple-200">
                        <div className="text-xs font-bold text-purple-900">व्यक्तित्व (Personality)</div>
                        <div className="text-2xl font-black text-purple-950 my-1">{latinSplit?.personality ?? '—'}</div>
                        <div className="text-[11px] text-slate-600">व्यंजन (Consonants) का मूलांक</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================================================================= */}
            {/* SUB-TAB 4: मोबाइल व वाहन (with Inner Tabs)                         */}
            {/* ================================================================= */}
            {activeSubTab === 'mobile_vahan' && (
              <div data-testid="numerology-panel-mobile_vahan" className="bg-white rounded-2xl p-3.5 shadow-xs border border-[#E8DFD1] space-y-3">
                <div data-testid="numerology-inner-tabs-utility" className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E8DFD1]">
                  {[
                    { key: 'mobile' as const, label: 'मोबाइल अंक' },
                    { key: 'vehicle' as const, label: 'वाहन अंक' },
                    { key: 'business' as const, label: 'व्यवसाय नामांक' },
                    { key: 'compatibility' as const, label: 'अनुकूलता मिलान' },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      data-testid={`numerology-utility-tab-${t.key}`}
                      onClick={() => setUtilityInnerTab(t.key)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        utilityInnerTab === t.key
                          ? 'bg-[#0F766E] text-white shadow-xs'
                          : 'text-[#163B39] hover:bg-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {utilityInnerTab === 'mobile' && (
                  <div className="space-y-3">
                    <label className="block text-xs font-bold text-slate-700 flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-[#0F766E]" /> मोबाइल नंबर (7–15 अंक)
                    </label>
                    <input
                      type="text"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      className="w-full bg-[#FAF7F2] border border-[#D4C5B1] rounded-xl p-2 text-sm"
                    />
                    {phone ? (
                      <div className="p-3 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] text-xs space-y-1.5">
                        <div className="text-sm font-black text-[#163B39]">
                          मोबाइल कुल योग: {phone.total} → मूलांक {phone.root} ({PLANET_NAMES[phone.root]})
                        </div>
                        <div className="text-slate-700">
                          अंतिम 4 अंक योग: {phone.lastFourSum} → {phone.lastFourRoot} | 3+ बार दोहराए गए अंक: {phone.repeats.join(', ') || 'कोई नहीं'}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-rose-700">कृपया 7 से 15 अंकों का मोबाइल नंबर दर्ज करें।</p>
                    )}
                  </div>
                )}

                {utilityInnerTab === 'vehicle' && (
                  <div className="space-y-3">
                    <label className="block text-xs font-bold text-slate-700 flex items-center gap-1">
                      <Car className="w-3.5 h-3.5 text-[#0F766E]" /> वाहन पंजीकरण नंबर (उदा. UK07AB1234)
                    </label>
                    <input
                      type="text"
                      value={vehicle}
                      onChange={(e) => setVehicle(e.target.value)}
                      className="w-full bg-[#FAF7F2] border border-[#D4C5B1] rounded-xl p-2 text-sm"
                    />
                    {vehicleProfile ? (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-1.5">
                        <div className="text-sm font-black text-[#8B1E24]">
                          संयुक्त वाहन अंक: {vehicleProfile.combinedTotal} → {vehicleProfile.combinedRoot} ({PLANET_NAMES[vehicleProfile.combinedRoot]})
                        </div>
                        <div className="text-slate-700">
                          अंक योग: {vehicleProfile.digitSum} → {vehicleProfile.digitRoot} | अक्षर योग (Chaldean): {vehicleProfile.letterSum}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-rose-700">कृपया मान्य वाहन पंजीकरण नंबर दर्ज करें।</p>
                    )}
                  </div>
                )}

                {utilityInnerTab === 'business' && (
                  <div className="space-y-3">
                    <label className="block text-xs font-bold text-slate-700 flex items-center gap-1">
                      <Briefcase className="w-3.5 h-3.5 text-[#0F766E]" /> व्यवसाय / प्रतिष्ठान का नाम (A–Z)
                    </label>
                    <input
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      className="w-full bg-[#FAF7F2] border border-[#D4C5B1] rounded-xl p-2 text-sm"
                    />
                    {businessProfile && (
                      <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs space-y-1">
                        <div className="text-sm font-black text-indigo-950">
                          व्यवसाय नामांक: {businessProfile.compound} → {businessProfile.root} ({PLANET_NAMES[businessProfile.root]})
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {utilityInnerTab === 'compatibility' && (
                  <div className="space-y-3">
                    <label className="block text-xs font-bold text-slate-700 flex items-center gap-1">
                      <HeartHandshake className="w-3.5 h-3.5 text-[#0F766E]" /> दूसरे व्यक्ति की जन्मतिथि (तुलना हेतु)
                    </label>
                    <input
                      type="date"
                      value={compareDate}
                      onChange={(e) => setCompareDate(e.target.value)}
                      className="w-full bg-[#FAF7F2] border border-[#D4C5B1] rounded-xl p-2 text-sm"
                    />
                    {compatibility && (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1">
                        <div className="text-sm font-black text-emerald-950">
                          भाग्यांक तुलना: {compatibility.a} एवं {compatibility.b} ({compatibility.sameLifePath ? 'समान भाग्यांक' : 'भिन्न भाग्यांक'})
                        </div>
                        <div className="text-slate-700">
                          दोनों में साझा अनुपस्थित Lo Shu अंक: {compatibility.sharedMissing.join(', ') || 'कोई नहीं'}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ================================================================= */}
            {/* SUB-TAB 5: अंक ग्रह-दशा (with Inner Tabs)                          */}
            {/* ================================================================= */}
            {activeSubTab === 'dasha' && (
              <div data-testid="numerology-panel-dasha" className="bg-white rounded-2xl p-3.5 shadow-xs border border-[#E8DFD1] space-y-3">
                <div data-testid="numerology-inner-tabs-dasha" className="grid grid-cols-2 gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E8DFD1]">
                  {[
                    { key: 'antardasha' as const, label: 'महादशा • अंतर्दशा टैब' },
                    { key: 'mahadasha' as const, label: '9-वर्षीय महादशा सारणी' },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      data-testid={`numerology-dasha-tab-${t.key}`}
                      onClick={() => setDashaInnerTab(t.key)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        dashaInnerTab === t.key
                          ? 'bg-[#0F766E] text-white shadow-xs'
                          : 'text-[#163B39] hover:bg-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-semibold">
                  नोट: यह 9-वर्षीय अंक ग्रह-दशा चक्र प्रायोगिक अंक-परंपरा पर आधारित है; इसे वैदिक विंशोत्तरी दशा न समझें।
                </div>

                {dashaInnerTab === 'antardasha' && timeline && timeline.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="अंक महादशा टैब">
                      {timeline.map((maha, idx) => {
                        const isSelected = selectedMahaIdx === idx;
                        return (
                          <button
                            key={`${maha.number}-${maha.startYear}`}
                            type="button"
                            role="tab"
                            aria-selected={isSelected}
                            onClick={() => setSelectedMahaIdx(idx)}
                            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                                : maha.active
                                ? 'bg-amber-50 text-amber-950 border-amber-300'
                                : 'bg-[#FAF7F2] text-slate-700 border-[#E8DFD1] hover:bg-white'
                            }`}
                          >
                            अंक {maha.number} {maha.planet} ({maha.startYear}–{maha.endYear})
                          </button>
                        );
                      })}
                    </div>

                    {(() => {
                      const activeMaha = timeline[selectedMahaIdx] || timeline[0];
                      if (!activeMaha) return null;
                      return (
                        <div className="p-3 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs sm:text-sm font-black text-[#163B39]">
                              चयनित महादशा: अंक {activeMaha.number} ({activeMaha.planet})
                            </span>
                            <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-white border border-[#E2ECE8] text-[#0F766E]">
                              {activeMaha.startYear} से {activeMaha.endYear}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                            {activeMaha.subperiods.map((sub) => (
                              <div
                                key={`${activeMaha.startYear}-${sub.year}`}
                                className={`p-2.5 rounded-lg border ${
                                  sub.active
                                    ? 'bg-amber-100/90 border-amber-400 font-bold'
                                    : 'bg-white border-[#E2ECE8]'
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-black text-[#163B39]">वर्ष {sub.year}</span>
                                  {sub.active && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-600 text-white font-bold">
                                      सक्रिय
                                    </span>
                                  )}
                                </div>
                                <div className="text-[#0F766E] font-bold mt-1">
                                  अंतर्दशा: अंक {sub.number} ({sub.planet})
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {dashaInnerTab === 'mahadasha' && timeline && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    {timeline.map((maha) => (
                      <div
                        key={`${maha.number}-${maha.startYear}`}
                        className={`p-3 rounded-xl border ${
                          maha.active ? 'bg-amber-50 border-amber-300' : 'bg-[#F6FBF9] border-[#E2ECE8]'
                        }`}
                      >
                        <div className="font-bold text-[#0F766E]">
                          {maha.startYear} – {maha.endYear}
                        </div>
                        <div className="text-sm font-black text-[#163B39] mt-1">
                          अंक {maha.number} — {maha.planet}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ================================================================= */}
            {/* SUB-TAB 6: Calculated numbers report and PDF                      */}
            {/* ================================================================= */}
            {activeSubTab === 'report' && (
              <div data-testid="numerology-panel-report" className="bg-white rounded-2xl p-3.5 shadow-xs border border-[#E8DFD1] space-y-3">
                <div data-testid="numerology-inner-tabs-report" className="grid grid-cols-2 gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E8DFD1]">
                  {[
                    { key: 'phaladesh' as const, label: 'विस्तृत गणना रिपोर्ट' },
                    { key: 'print_pdf' as const, label: 'प्रिंट / PDF व डाउनलोड' },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      data-testid={`numerology-report-tab-${t.key}`}
                      onClick={() => setReportInnerTab(t.key)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        reportInnerTab === t.key
                          ? 'bg-[#0F766E] text-white shadow-xs'
                          : 'text-[#163B39] hover:bg-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {reportInnerTab === 'phaladesh' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs sm:text-sm font-bold text-[#163B39] flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-[#0F766E]" /> विस्तृत अंक ज्योतिष विश्लेषण रिपोर्ट
                      </h4>
                      
                    </div>
                    <pre className="whitespace-pre-wrap text-xs sm:text-sm leading-relaxed text-slate-800 bg-[#FAF7F2] border border-[#E8DFD1] rounded-xl p-3.5 font-sans max-h-[420px] overflow-y-auto">
                      {fullReport}
                    </pre>
                  </div>
                )}

                {reportInnerTab === 'print_pdf' && (
                  <div className="space-y-3">
                    
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      
                      
                      <button
                        type="button"
                        onClick={downloadReport}
                        className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#5D101D] hover:bg-[#7A1C24] text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        हिंदी रिपोर्ट (.txt) डाउनलोड
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Inline Print / PDF Preview Modal */}
      {showPrintPreviewModal && printableHtml && (
        <div
          data-testid="numerology-print-preview-modal"
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-6"
        >
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-[#E8DFD1] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 bg-[#163B39] text-white">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-amber-300" />
                <span className="font-bold text-sm sm:text-base">
                  संपूर्ण अंक ज्योतिष विश्लेषण रिपोर्ट — पूर्वावलोकन
                </span>
              </div>
              <div className="flex items-center gap-2">
                
                <button
                  type="button"
                  onClick={downloadPrintableHtml}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  HTML डाउनलोड
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintPreviewModal(false)}
                  data-testid="numerology-modal-close-btn"
                  className="p-1.5 rounded-lg hover:bg-white/15 text-white transition-colors cursor-pointer"
                  aria-label="बंद करें"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 p-2 sm:p-4 overflow-hidden flex flex-col">
              <iframe
                ref={printIframeRef}
                title="अंक ज्योतिष प्रिंट पूर्वावलोकन"
                srcDoc={printableHtml}
                className="w-full flex-1 min-h-[65vh] bg-white rounded-xl border border-slate-300 shadow-inner"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default AdvancedNumerologyView;
