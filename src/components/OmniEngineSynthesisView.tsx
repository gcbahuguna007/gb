import React, { useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Cpu,
  Download,
  Layers,
  Printer,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Sun
} from 'lucide-react';
import { OFFLINE_CITIES, type CityLocation } from '../engine/citiesData.ts';
import { getKundliSessionState } from '../engine/tabSessionStore.ts';
import { utcToLocalDetails } from '../engine/timezoneEngine.ts';
import {
  computeOmniEngineSynthesis,
  type OmniEngineInput,
  type OmniEngineSynthesisResult
} from '../engine/omniEngineSynthesis.ts';

interface Props {
  onBack: () => void;
}

type OmniTabId =
  | 'ledger'
  | 'natal-varga'
  | 'shadbala-ashtaka'
  | 'dasha-kp-jaimini'
  | 'bnn-gochar-avastha'
  | 'btr-num-muhurat-life';

const DEFAULT_CITY: CityLocation =
  OFFLINE_CITIES.find(c => c.name.toLowerCase().includes('ujjain') || c.name.toLowerCase().includes('delhi')) ||
  OFFLINE_CITIES[0];

const DEFAULT_OMNI_SYNTHESIS_INPUT: OmniEngineInput = {
  personName: 'आचार्य गणेश बहुगुणा',
  gotra: 'भारद्वाज',
  gender: 'Male',
  birthDate: '1990-05-15',
  birthTime: '10:30',
  targetDate: '',
  targetTime: '10:30',
  city: DEFAULT_CITY,
  ayanamsha: 'Lahiri',
  calculationOptions: { houseSystem: 'WholeSign', nodeMode: 'Mean' }
};

/** Example birth details are never silently calculated as a real client chart. */
export function createOmniExampleInput(now: Date = new Date()): OmniEngineInput {
  const local = utcToLocalDetails(now, DEFAULT_CITY.timezoneId, DEFAULT_CITY.timezone);
  return {
    ...DEFAULT_OMNI_SYNTHESIS_INPUT,
    targetDate: `${local.year}-${String(local.month).padStart(2, '0')}-${String(local.day).padStart(2, '0')}`,
    targetTime: `${String(local.hour).padStart(2, '0')}:${String(local.minute).padStart(2, '0')}`
  };
}

export const OmniEngineSynthesisView: React.FC<Props> = ({ onBack }) => {
  const [formInput, setFormInput] = useState<OmniEngineInput>(() => createOmniExampleInput());
  const [committedInput, setCommittedInput] = useState<OmniEngineInput | null>(null);
  const [computedReport, setComputedReport] = useState<OmniEngineSynthesisResult | null>(null);
  const [activeTab, setActiveTab] = useState<OmniTabId>('ledger');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exportStatusMessage, setExportStatusMessage] = useState<string | null>(null);
  const isExampleBirth = formInput.birthDate === DEFAULT_OMNI_SYNTHESIS_INPUT.birthDate &&
    formInput.birthTime === DEFAULT_OMNI_SYNTHESIS_INPUT.birthTime &&
    formInput.personName === DEFAULT_OMNI_SYNTHESIS_INPUT.personName;

  const hasUncommittedChanges = committedInput !== null && JSON.stringify(formInput) !== JSON.stringify(committedInput);
  // Calculate only on a user action, never as a render-time side effect. Hide stale
  // results whenever birth details/settings have been edited since calculation.
  const report: OmniEngineSynthesisResult | null = hasUncommittedChanges ? null : computedReport;

  const handleRunSynthesis = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const calculation = computeOmniEngineSynthesis(formInput);
      setCommittedInput({ ...formInput });
      setComputedReport(calculation);
      setErrorMessage(null);
      setExportStatusMessage(`सभी ${calculation.totalEnginesExecuted} गणनात्मक इंजन अद्यतन हो गए।`);
    } catch (err) {
      setComputedReport(null);
      setErrorMessage(err instanceof Error ? err.message : 'कृपया जन्म तिथि व समय की जाँच करें।');
    }
  };

  const handleResetDefault = () => {
    setFormInput(createOmniExampleInput());
    setCommittedInput(null);
    setComputedReport(null);
    setErrorMessage(null);
    setExportStatusMessage('केवल उदाहरण इनपुट भरा गया है; कोई वास्तविक जातक-फलादेश नहीं निकाला गया।');
  };

  const handleUseActiveKundli = () => {
    const saved = getKundliSessionState();
    if (!saved?.isKundliGenerated) {
      setErrorMessage('पहले कुंडली स्क्रीन पर जन्म विवरण भरकर कुंडली देखें।');
      return;
    }
    if (saved.gender === 'अन्य') {
      setErrorMessage('इस संश्लेषण के BTR भाग में अभी पुरुष/स्त्री विकल्प हैं; अन्य लिंग को चुपचाप बदलकर गणना नहीं की जाएगी।');
      return;
    }
    const now = utcToLocalDetails(new Date(), saved.selectedCity.timezoneId, saved.selectedCity.timezone);
    const next: OmniEngineInput = {
      ...formInput,
      personName: saved.personName.trim() || 'जातक',
      gotra: '', // Birth details do not authenticate the person's gotra.
      gender: saved.gender === 'स्त्री' ? 'Female' : 'Male',
      birthDate: saved.birthDate,
      birthTime: saved.birthTime,
      city: saved.selectedCity,
      ayanamsha: saved.ayanamsha,
      calculationOptions: { houseSystem: saved.houseSystem ?? 'WholeSign', nodeMode: saved.nodeMode ?? 'Mean' },
      targetDate: `${now.year}-${String(now.month).padStart(2, '0')}-${String(now.day).padStart(2, '0')}`,
      targetTime: `${String(now.hour).padStart(2, '0')}:${String(now.minute).padStart(2, '0')}`
    };
    setFormInput(next);
    try {
      const calculation = computeOmniEngineSynthesis(next);
      setCommittedInput(next);
      setComputedReport(calculation);
      setErrorMessage(null);
      setExportStatusMessage('सक्रिय कुंडली की जन्म जानकारी व गणना सेटिंग्स ली गईं। संकल्प हेतु गोत्र अलग जाँचें।');
    } catch (err) {
      setCommittedInput(null);
      setComputedReport(null);
      setErrorMessage(err instanceof Error ? err.message : 'सक्रिय कुंडली की गणना संभव नहीं हुई।');
      setExportStatusMessage(null);
    }
  };

  const handleExportJson = () => {
    if (!report) return;
    try {
      const jsonString = JSON.stringify(report, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const safeName = (report.input.personName || 'jatak').replace(/\s+/g, '_');
      link.download = `omni_${report.totalEnginesExecuted}_engine_synthesis_${safeName}_${report.input.birthDate}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setExportStatusMessage(`${report.totalEnginesExecuted}-इंजन गणना JSON रिपोर्ट डाउनलोड हो गई।`);
    } catch {
      setExportStatusMessage('JSON निर्यात में समस्या आई।');
    }
  };

  const handlePrintReport = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const tabs: { id: OmniTabId; label: string; sub: string }[] = [
    { id: 'ledger', label: '1. गणना-इंजन रजिस्ट्री', sub: 'समग्र समन्वय एवं इंजन लेजर' },
    { id: 'natal-varga', label: '2. कुंडली व षोडशवर्ग', sub: 'पंचांग, ग्रह स्पष्ट व D1–D60' },
    { id: 'shadbala-ashtaka', label: '3. षड्बल व अष्टकवर्ग', sub: 'भावबल एवं 337 बिंदु चक्र' },
    { id: 'dasha-kp-jaimini', label: '4. दशा, KP व जैमिनी', sub: 'विंशोत्तरी, योगिनी, 249 उपस्वामी, कारक' },
    { id: 'bnn-gochar-avastha', label: '5. नाड़ी, गोचर व अवस्था', sub: 'BNN, ताराबल, सर्वतोभद्र, विशेष लग्न' },
    { id: 'btr-num-muhurat-life', label: '6. BTR, अंक, मुहूर्त व सूत्र', sub: 'समय शोधन, लो-शू, संकल्प, गणितीय सूत्र' }
  ];

  return (
    <div
      data-testid="omni-engine-synthesis-view"
      className="min-h-screen bg-[#FFFCF5] text-[#1E293B] pb-16"
    >
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#0F766E] text-white shadow-md border-b border-[#C69C45]/40">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            
            <div>
              <div className="flex items-center gap-2">
                <Cpu className="w-5 h-5 text-[#FDE68A]" />
                <h1 className="text-base sm:text-lg font-bold tracking-tight">
                  सर्व-इंजन महा-संश्लेषण (16-Engine Unified Command Center)
                </h1>
              </div>
              
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              disabled={!report}
              data-testid="omni-export-json-btn"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C69C45] hover:bg-[#b58b38] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold shadow-sm transition"
            >
              <Download className="w-4 h-4" />
              <span>JSON रिपोर्ट</span>
            </button>
            
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 pt-5 space-y-5">
        {/* Input Form Card */}
        <section className="bg-white rounded-2xl border border-[#E2D9C5] shadow-sm p-4 sm:p-5">
          {(!committedInput || isExampleBirth) && <p data-testid="omni-example-data-warning" role="note" className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">
            यहाँ भरे जन्म विवरण केवल उदाहरण हैं। बिना स्वयं गणना चलाए इन्हें किसी जातक की वास्तविक कुंडली या फलादेश नहीं माना जाएगा। सक्रिय कुंडली का विवरण लेने के लिए नीचे दिया बटन चुनें।
          </p>}
          {hasUncommittedChanges && <p role="status" className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
            इनपुट बदल गया है; पुराना परिणाम छिपा दिया गया है। नए विवरण पर गणना फिर चलाएँ।
          </p>}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-2 border-b border-amber-100">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#0F766E]" />
              <h2 className="text-base font-bold text-[#0F766E]">एकीकृत गणना इनपुट</h2>
            </div>
            <button
              type="button"
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>डिफ़ॉल्ट डेटा रीसेट</span>
            </button>
            <button
              type="button"
              data-testid="omni-load-active-kundli"
              onClick={handleUseActiveKundli}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline"
            >
              सक्रिय कुंडली से विवरण लें
            </button>
          </div>

          <form onSubmit={handleRunSynthesis} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">लिंग (BTR हेतु)</label>
              <select
                data-testid="omni-input-gender"
                value={formInput.gender}
                onChange={e => setFormInput(prev => ({ ...prev, gender: e.target.value as OmniEngineInput['gender'] }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                <option value="Male">पुरुष</option>
                <option value="Female">स्त्री</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                जातक का नाम (अंक व संकल्प हेतु)
              </label>
              <input
                type="text"
                data-testid="omni-input-name"
                value={formInput.personName}
                onChange={e => setFormInput(prev => ({ ...prev, personName: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0F766E] focus:outline-none"
                placeholder="उदा. आचार्य गणेश बहुगुणा"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                गोत्र (वैदिक संकल्प मंत्र हेतु)
              </label>
              <input
                type="text"
                data-testid="omni-input-gotra"
                value={formInput.gotra}
                onChange={e => setFormInput(prev => ({ ...prev, gotra: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0F766E] focus:outline-none"
                placeholder="उदा. भारद्वाज"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                जन्म तिथि (YYYY-MM-DD)
              </label>
              <input
                type="date"
                data-testid="omni-input-birthdate"
                value={formInput.birthDate}
                onChange={e => setFormInput(prev => ({ ...prev, birthDate: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0F766E] focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                जन्म समय (24-घंटे HH:MM)
              </label>
              <input
                type="time"
                data-testid="omni-input-birthtime"
                value={formInput.birthTime}
                onChange={e => setFormInput(prev => ({ ...prev, birthTime: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0F766E] focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                जन्म एवं गणना स्थान
              </label>
              <select
                data-testid="omni-input-city"
                value={formInput.city.name}
                onChange={e => {
                  const found = OFFLINE_CITIES.find(c => c.name === e.target.value) || DEFAULT_CITY;
                  setFormInput(prev => ({ ...prev, city: found }));
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white focus:border-[#0F766E] focus:outline-none"
              >
                {OFFLINE_CITIES.map(c => (
                  <option key={`${c.name}-${c.state}`} value={c.name}>
                    {c.hindiName || c.name} ({c.state})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                लक्ष्य / गोचर तिथि (YYYY-MM-DD)
              </label>
              <input
                type="date"
                data-testid="omni-input-targetdate"
                value={formInput.targetDate}
                onChange={e => setFormInput(prev => ({ ...prev, targetDate: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0F766E] focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                लक्ष्य समय (HH:MM)
              </label>
              <input
                type="time"
                data-testid="omni-input-targettime"
                value={formInput.targetTime}
                onChange={e => setFormInput(prev => ({ ...prev, targetTime: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-[#0F766E] focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                अयनांश मॉडल
              </label>
              <select
                data-testid="omni-input-ayanamsha"
                value={formInput.ayanamsha}
                onChange={e =>
                  setFormInput(prev => ({
                    ...prev,
                    ayanamsha: e.target.value as OmniEngineInput['ayanamsha']
                  }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white focus:border-[#0F766E] focus:outline-none"
              >
                <option value="Lahiri">चित्रपक्ष लाहिड़ी (Lahiri)</option>
                <option value="KP">कृष्णमूर्ति (KP compatibility)</option>
                <option value="Raman">बी.वी. रमन (Raman)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">भाव पद्धति (मुख्य कुंडली के समान)</label>
              <select
                data-testid="omni-input-house-system"
                value={formInput.calculationOptions?.houseSystem || 'WholeSign'}
                onChange={e => setFormInput(prev => ({ ...prev, calculationOptions: {
                  ...prev.calculationOptions,
                  houseSystem: e.target.value as 'WholeSign' | 'Equal' | 'Placidus'
                } }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                <option value="WholeSign">Whole Sign</option>
                <option value="Equal">Equal</option>
                <option value="Placidus">Placidus</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">राहु-केतु पद्धति</label>
              <select
                data-testid="omni-input-node-mode"
                value={formInput.calculationOptions?.nodeMode || 'Mean'}
                onChange={e => setFormInput(prev => ({ ...prev, calculationOptions: {
                  ...prev.calculationOptions,
                  nodeMode: e.target.value as 'Mean' | 'True'
                } }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                <option value="Mean">Mean Rahu</option>
                <option value="True">True Rahu</option>
              </select>
            </div>

            <div className="sm:col-span-2 flex items-end">
              <button
                type="submit"
                data-testid="omni-compute-btn"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] hover:bg-[#0d645d] text-white font-bold py-2 px-4 text-sm shadow-sm transition"
              >
                <Layers className="w-4 h-4" />
                <span>समन्वित गणना चलाएँ</span>
              </button>
            </div>
          </form>

          {errorMessage && (
            <div
              role="alert"
              className="mt-3 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700"
            >
              {errorMessage}
            </div>
          )}

          {exportStatusMessage && !errorMessage && (
            <div className="mt-3 rounded-lg bg-teal-50 border border-teal-200 px-3 py-2 text-xs font-semibold text-[#0F766E]">
              {exportStatusMessage}
            </div>
          )}
        </section>

        {report && (
          <>
            <section className="rounded-2xl bg-[#0F766E] text-white p-4 border border-[#C69C45]/50" data-testid="omni-calculation-banner">
              <span className="font-bold">{report.input.personName} — {report.totalEnginesExecuted} गणना-इंजन</span>
              <p className="text-xs text-teal-100 mt-1">ग्रहस्थिति, बल, दशा, पंचांग और अन्य संख्यात्मक परिणाम। कोई स्वचालित जीवन-फल या संयुक्त शुभाशुभ स्कोर नहीं।</p>
            </section>

            {/* Quick KPI Strip across key engines */}
            <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
              <div className="bg-white rounded-xl border border-[#E2D9C5] p-3">
                <div className="text-[11px] text-slate-500 font-medium">जन्म लग्न / नवांश</div>
                <div className="text-sm font-bold text-[#0F766E]">
                  {report.astronomySummary.lagnaSignHindi} / {report.vargaSummary.d9LagnaSignHindi}
                </div>
              </div>
              <div className="bg-white rounded-xl border border-[#E2D9C5] p-3">
                <div className="text-[11px] text-slate-500 font-medium">राशि / नक्षत्र</div>
                <div className="text-sm font-bold text-[#0F766E]">
                  {report.astronomySummary.moonSignHindi} ({report.astronomySummary.janmaNakshatraHindi}-{report.astronomySummary.janmaPada})
                </div>
              </div>
              <div className="bg-white rounded-xl border border-[#E2D9C5] p-3">
                <div className="text-[11px] text-slate-500 font-medium">सर्वोच्च षड्बल</div>
                <div className="text-sm font-bold text-[#0F766E]">
                  {report.shadbalaSummary.strongestPlanetHindi} ({report.shadbalaSummary.strongestRatio}%)
                </div>
              </div>
              <div className="bg-white rounded-xl border border-[#E2D9C5] p-3">
                <div className="text-[11px] text-slate-500 font-medium">सर्वाष्टकवर्ग बिंदु</div>
                <div className="text-sm font-bold text-[#0F766E]">
                  {report.ashtakavargaSummary.totalBindus} ({report.ashtakavargaSummary.strongestSignHindi}: {report.ashtakavargaSummary.strongestSignBindus})
                </div>
              </div>
              <div className="bg-white rounded-xl border border-[#E2D9C5] p-3">
                <div className="text-[11px] text-slate-500 font-medium">विंशोत्तरी दशा</div>
                <div className="text-sm font-bold text-[#0F766E]">
                  {report.dashaSummary.vimshottariMahadasha} - {report.dashaSummary.vimshottariAntardasha}
                </div>
              </div>
              <div className="bg-white rounded-xl border border-[#E2D9C5] p-3">
                <div className="text-[11px] text-slate-500 font-medium">KP लग्न / 10th उपस्वामी</div>
                <div className="text-sm font-bold text-[#0F766E]">
                  {report.kpSummary.ascendantSubLord} / {report.kpSummary.tenthCuspSubLord}
                </div>
              </div>
              <div className="bg-white rounded-xl border border-[#E2D9C5] p-3">
                <div className="text-[11px] text-slate-500 font-medium">आत्मकारक / आरूढ़</div>
                <div className="text-sm font-bold text-[#0F766E]">
                  {report.jaiminiSummary.atmakarakaHindi.split(' ')[0]} / {report.jaiminiSummary.arudhaLagnaSignHindi}
                </div>
              </div>
              <div className="bg-white rounded-xl border border-[#E2D9C5] p-3">
                <div className="text-[11px] text-slate-500 font-medium">मूलांक / भाग्यांक</div>
                <div className="text-sm font-bold text-[#0F766E]">
                  {report.numerologySummary.mulank} ({report.numerologySummary.mulankLordHindi}) / {report.numerologySummary.bhagyank}
                </div>
              </div>
            </section>

            {/* Navigation Tabs */}
            <nav
              aria-label="गणना इंजन विभाग टैब"
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"
            >
              {tabs.map(t => {
                const isActive = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    data-testid={`omni-tab-${t.id}`}
                    data-active={isActive}
                    onClick={() => setActiveTab(t.id)}
                    className={`text-left rounded-xl p-2.5 border transition ${
                      isActive
                        ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-sm'
                        : 'bg-white text-slate-800 border-[#E2D9C5] hover:border-[#0F766E]/50'
                    }`}
                  >
                    <div className="text-xs font-bold truncate">{t.label}</div>
                    <div
                      className={`text-[10px] truncate ${
                        isActive ? 'text-teal-100' : 'text-slate-500'
                      }`}
                    >
                      {t.sub}
                    </div>
                  </button>
                );
              })}
            </nav>

            {/* TAB 1: 16-ENGINE LEDGER */}
            {activeTab === 'ledger' && (
              <section
                data-testid="omni-panel-ledger"
                className="bg-white rounded-2xl border border-[#E2D9C5] shadow-sm p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-100 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-[#0F766E]">
                      {report.totalEnginesExecuted}-इंजन निष्पादन रजिस्ट्री (Core Calculation Ledger)
                    </h3>
                    
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {report.engineLedger.map(item => (
                    <div
                      key={item.engineId}
                      data-testid={`omni-ledger-card-${item.engineNumber}`}
                      className="rounded-xl border border-[#E2D9C5] bg-[#FFFCF5] p-3.5 flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[#0F766E] text-white text-xs font-bold">
                            {item.engineNumber}
                          </span>
                          <div>
                            <h4 className="text-sm font-bold text-slate-900">{item.titleHindi}</h4>
                            <p className="text-[11px] font-mono text-slate-500">{item.moduleSource}</p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          सक्रिय
                        </span>
                      </div>

                      <div className="rounded-lg bg-white border border-amber-100 px-3 py-2 space-y-0.5">
                        <div className="text-xs font-bold text-[#0F766E]">{item.headlineMetricHindi}</div>
                        <div className="text-xs text-slate-600">{item.detailHindi}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* TAB 2: NATAL & SHODASHAVARGA */}
            {activeTab === 'natal-varga' && (
              <section
                data-testid="omni-panel-natal-varga"
                className="space-y-4"
              >
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="bg-white rounded-2xl border border-[#E2D9C5] p-4 space-y-2">
                    <h3 className="text-sm font-bold text-[#0F766E] flex items-center gap-1.5">
                      <Sun className="w-4 h-4 text-[#C69C45]" />
                      <span>जन्म पंचांग एवं लग्न स्पष्ट (Engine #1)</span>
                    </h3>
                    <div className="text-xs space-y-1.5 text-slate-700">
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">जन्म लग्न:</span>
                        <span>{report.astronomySummary.lagnaSignHindi} ({report.astronomySummary.lagnaDegFormatted})</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">चन्द्र राशि / सूर्य राशि:</span>
                        <span>{report.astronomySummary.moonSignHindi} / {report.astronomySummary.sunSignHindi}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">जन्म नक्षत्र:</span>
                        <span>{report.astronomySummary.janmaNakshatraHindi} (चरण {report.astronomySummary.janmaPada})</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">तिथि / वार:</span>
                        <span>{report.astronomySummary.birthTithiHindi} · {report.astronomySummary.birthVaraHindi}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">योग / करण:</span>
                        <span>{report.astronomySummary.birthYogaHindi} · {report.astronomySummary.birthKaranaHindi}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">सूर्योदय / सूर्यास्त:</span>
                        <span>{report.astronomySummary.birthSunrise} / {report.astronomySummary.birthSunset}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="font-semibold">अयनांश ({report.astronomySummary.ayanamshaModel}):</span>
                        <span>{report.astronomySummary.ayanamshaFormatted}</span>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-2 bg-white rounded-2xl border border-[#E2D9C5] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#0F766E]">
                        षोडशवर्ग (D1–D60) ग्रह स्थिति एवं वर्गोत्तम तालिका (Engine #2)
                      </h3>
                      <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-md">
                        वर्गोत्तम ग्रह: {report.vargaSummary.vargottamaPlanetsHindi.length > 0 ? report.vargaSummary.vargottamaPlanetsHindi.join(', ') : 'कोई नहीं'}
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="bg-[#FFFCF5] border-b border-[#E2D9C5] text-slate-700">
                            <th className="py-2 px-2.5 font-bold">ग्रह</th>
                            <th className="py-2 px-2.5 font-bold">D1 (राशि)</th>
                            <th className="py-2 px-2.5 font-bold">अंश</th>
                            <th className="py-2 px-2.5 font-bold">भाव</th>
                            <th className="py-2 px-2.5 font-bold">D9 (नवांश)</th>
                            <th className="py-2 px-2.5 font-bold">D10 (दशमांश)</th>
                            <th className="py-2 px-2.5 font-bold">D60 (षष्ट्यंश)</th>
                            <th className="py-2 px-2.5 font-bold">वर्गोत्तम</th>
                          </tr>
                        </thead>
                        <tbody>
                          {report.vargaSummary.planetRows.map((row, idx) => {
                            const p = report.astronomySummary.planets[idx];
                            return (
                              <tr key={row.planetHindi} className="border-b border-slate-100">
                                <td className="py-1.5 px-2.5 font-bold text-[#0F766E]">
                                  {row.planetHindi} {p?.isRetrograde ? '(व)' : ''}
                                </td>
                                <td className="py-1.5 px-2.5">{row.d1SignHindi}</td>
                                <td className="py-1.5 px-2.5 font-mono">{p?.degFormatted || '—'}</td>
                                <td className="py-1.5 px-2.5">{p?.house || '—'}</td>
                                <td className="py-1.5 px-2.5 font-semibold">{row.d9SignHindi}</td>
                                <td className="py-1.5 px-2.5">{row.d10SignHindi}</td>
                                <td className="py-1.5 px-2.5">{row.d60SignHindi}</td>
                                <td className="py-1.5 px-2.5">
                                  {row.isVargottama ? (
                                    <span className="text-emerald-700 font-bold">हाँ (वर्गोत्तम)</span>
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* TAB 3: SHADBALA & ASHTAKAVARGA */}
            {activeTab === 'shadbala-ashtaka' && (
              <section
                data-testid="omni-panel-shadbala-ashtaka"
                className="grid grid-cols-1 lg:grid-cols-2 gap-4"
              >
                <div className="bg-white rounded-2xl border border-[#E2D9C5] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#0F766E]">
                      षड्बल एवं भावबल विश्लेषण (Engine #3)
                    </h3>
                    <span className="text-xs font-semibold text-slate-600">
                      सर्वोच्च भाव: भाव #{report.shadbalaSummary.strongestHouseNumber} ({report.shadbalaSummary.strongestHouseRupas} रूप)
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-[#FFFCF5] border-b border-[#E2D9C5]">
                          <th className="py-2 px-2.5 font-bold">ग्रह</th>
                          <th className="py-2 px-2.5 font-bold">षड्बल (रूप)</th>
                          <th className="py-2 px-2.5 font-bold">आवश्यक (रूप)</th>
                          <th className="py-2 px-2.5 font-bold">बल प्रतिशत</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.shadbalaSummary.planetStrengths.map(row => (
                          <tr key={row.planetHindi} className="border-b border-slate-100">
                            <td className="py-1.5 px-2.5 font-bold text-[#0F766E]">{row.planetHindi}</td>
                            <td className="py-1.5 px-2.5 font-mono">{row.totalRupas}</td>
                            <td className="py-1.5 px-2.5 font-mono">{row.requiredRupas}</td>
                            <td className="py-1.5 px-2.5">
                              <span
                                className={`font-bold ${
                                  row.ratioPercent >= 100 ? 'text-emerald-700' : 'text-amber-700'
                                }`}
                              >
                                {row.ratioPercent}%
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-[#E2D9C5] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#0F766E]">
                      सर्वाष्टकवर्ग 337 बिंदु एवं पुरुषार्थ त्रिकोण (Engine #4)
                    </h3>
                    <span className="text-xs font-bold text-[#0F766E]">
                      कुल बिंदु: {report.ashtakavargaSummary.totalBindus}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-[#FFFCF5] border border-[#E2D9C5] p-2">
                      <div className="text-slate-500">धर्म त्रिकोण</div>
                      <div className="text-sm font-bold text-[#0F766E]">{report.ashtakavargaSummary.dharmaBindus}</div>
                    </div>
                    <div className="rounded-lg bg-[#FFFCF5] border border-[#E2D9C5] p-2">
                      <div className="text-slate-500">अर्थ त्रिकोण</div>
                      <div className="text-sm font-bold text-[#0F766E]">{report.ashtakavargaSummary.arthaBindus}</div>
                    </div>
                    <div className="rounded-lg bg-[#FFFCF5] border border-[#E2D9C5] p-2">
                      <div className="text-slate-500">काम त्रिकोण</div>
                      <div className="text-sm font-bold text-[#0F766E]">{report.ashtakavargaSummary.kamaBindus}</div>
                    </div>
                    <div className="rounded-lg bg-[#FFFCF5] border border-[#E2D9C5] p-2">
                      <div className="text-slate-500">मोक्ष त्रिकोण</div>
                      <div className="text-sm font-bold text-[#0F766E]">{report.ashtakavargaSummary.mokshaBindus}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 pt-1">
                    {report.ashtakavargaSummary.signBindus.map(s => (
                      <div
                        key={s.signHindi}
                        className={`rounded-lg border p-2 text-xs flex items-center justify-between ${
                          s.bindus >= 30
                            ? 'bg-emerald-50/70 border-emerald-200'
                            : s.bindus < 25
                              ? 'bg-amber-50/70 border-amber-200'
                              : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <span className="font-semibold">{s.signHindi}</span>
                        <span className="font-bold text-[#0F766E]">{s.bindus}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* TAB 4: DASHA, KP & JAIMINI */}
            {activeTab === 'dasha-kp-jaimini' && (
              <section
                data-testid="omni-panel-dasha-kp-jaimini"
                className="space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white rounded-2xl border border-[#E2D9C5] p-4 space-y-2">
                    <h3 className="text-sm font-bold text-[#0F766E]">
                      विंशोत्तरी (120 वर्ष) एवं योगिनी (36 वर्ष) दशा (Engine #5)
                    </h3>
                    <div className="text-xs space-y-1.5 text-slate-700">
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">जन्म दशा शेष:</span>
                        <span>{report.dashaSummary.birthBalanceHindi}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">वर्तमान महादशा / अंतर्दशा:</span>
                        <span className="font-bold text-[#0F766E]">
                          {report.dashaSummary.vimshottariMahadasha} / {report.dashaSummary.vimshottariAntardasha}
                        </span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">प्रत्यंतर दशा:</span>
                        <span>{report.dashaSummary.vimshottariPratyantar}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">अंतर्दशा कालखंड:</span>
                        <span>{report.dashaSummary.vimshottariWindow}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="font-semibold">सक्रिय योगिनी दशा:</span>
                        <span>
                          {report.dashaSummary.yoginiMahadasha} ({report.dashaSummary.yoginiPlanetHindi}) — अंतर: {report.dashaSummary.yoginiAntardasha}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-[#E2D9C5] p-4 space-y-2">
                    <h3 className="text-sm font-bold text-[#0F766E]">
                      जैमिनी सूत्र — चर कारक, आरूढ़ व चर दशा (Engine #7)
                    </h3>
                    <div className="text-xs space-y-1.5 text-slate-700">
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">आत्मकारक (AK):</span>
                        <span className="font-bold text-[#0F766E]">{report.jaiminiSummary.atmakarakaHindi}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">अमात्यकारक (AmK):</span>
                        <span>{report.jaiminiSummary.amatyakarakaHindi}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">दाराकारक (DK):</span>
                        <span>{report.jaiminiSummary.darakarakaHindi}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">आरूढ़ लग्न (AL) / उपपद (UL):</span>
                        <span>
                          {report.jaiminiSummary.arudhaLagnaSignHindi} / {report.jaiminiSummary.upapadaLagnaSignHindi}
                        </span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">कारकांश लग्न (KL):</span>
                        <span>{report.jaiminiSummary.karakamsaSignHindi}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="font-semibold">सक्रिय चर दशा:</span>
                        <span>{report.jaiminiSummary.activeCharaDashaSignHindi}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* KP 12 Cusp Table */}
                <div className="bg-white rounded-2xl border border-[#E2D9C5] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#0F766E]">
                      कृष्णमूर्ति पद्धति (KP 249 Sub-Lord & Significators — Engine #6)
                    </h3>
                    <span className="text-xs text-slate-600 font-medium">
                      {report.kpSummary.rulingPlanetsSummary} · लग्न सब-नंबर #{report.kpSummary.ascendant249SubNumber}
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-[#FFFCF5] border-b border-[#E2D9C5]">
                          <th className="py-2 px-2.5 font-bold">भाव (Cusp)</th>
                          <th className="py-2 px-2.5 font-bold">राशि</th>
                          <th className="py-2 px-2.5 font-bold">स्पष्ट अंश</th>
                          <th className="py-2 px-2.5 font-bold">नक्षत्र स्वामी (Star)</th>
                          <th className="py-2 px-2.5 font-bold">उपनक्षत्र स्वामी (Sub)</th>
                          <th className="py-2 px-2.5 font-bold">प्रमुख कार्येश ग्रह (Significators)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.kpSummary.cuspRows.map(c => (
                          <tr key={c.house} className="border-b border-slate-100">
                            <td className="py-1.5 px-2.5 font-bold text-[#0F766E]">भाव {c.house}</td>
                            <td className="py-1.5 px-2.5">{c.signName}</td>
                            <td className="py-1.5 px-2.5 font-mono">{c.degFormatted}</td>
                            <td className="py-1.5 px-2.5">{c.starLord}</td>
                            <td className="py-1.5 px-2.5 font-bold text-amber-800">{c.subLord}</td>
                            <td className="py-1.5 px-2.5">{c.significators}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}

            {/* TAB 5: BNN, GOCHAR & AVASTHA */}
            {activeTab === 'bnn-gochar-avastha' && (
              <section
                data-testid="omni-panel-bnn-gochar-avastha"
                className="space-y-4"
              >
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* BNN Summary */}
                  <div className="bg-white rounded-2xl border border-[#E2D9C5] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[#0F766E]">
                        भृगु नन्दी नाड़ी (BNN) एवं जीव प्रगति (Engine #8)
                      </h3>
                      <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                        आयु {report.bnnSummary.jupiterProgressionAge} वर्ष · {report.bnnSummary.jupiterProgressionSignHindi}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      कुल नाड़ी संबंध: {report.bnnSummary.totalRelations} (युति: {report.bnnSummary.yutiCount}, त्रिकोण: {report.bnnSummary.trikonaCount}) · गोचर नाड़ी स्पर्श: {report.bnnSummary.activeTransitContactsCount}
                    </p>
                    <div className="space-y-1.5">
                      {report.bnnSummary.topRelations.map((rel, i) => (
                        <div
                          key={`${rel.pairHindi}-${i}`}
                          className="rounded-lg bg-[#FFFCF5] border border-[#E2D9C5] px-3 py-1.5 text-xs flex items-center justify-between gap-2"
                        >
                          <div>
                            <span className="font-bold text-[#0F766E]">{rel.pairHindi}</span>
                            <span className="ml-2 text-slate-500">({rel.category})</span>
                          </div>
                          <span className="text-[11px] text-slate-600 truncate max-w-[220px]">
                            {rel.karakaNote}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Gochar, Tarabala & Sarvatobhadra */}
                  <div className="bg-white rounded-2xl border border-[#E2D9C5] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[#0F766E]">
                        गोचर ताराबल एवं सर्वतोभद्र चक्र वेध (Engine #9)
                      </h3>
                      <span className="text-xs font-semibold text-emerald-700">
                        शुभ तारा ग्रह: {report.gocharSummary.auspiciousTarabalaCount}/9
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      28-नक्षत्र जन्म तारा: {report.gocharSummary.janmaNakshatra28} · जन्म नक्षत्र वेध: {report.gocharSummary.vedhaActivePlanetsCount} · गोचर गुरु: {report.gocharSummary.transitJupiterSignHindi} · गोचर शनि: {report.gocharSummary.transitSaturnSignHindi}
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {report.gocharSummary.tarabalaRows.map(t => (
                        <div
                          key={t.planetHindi}
                          className={`rounded-lg border p-2 text-xs ${
                            t.isAuspicious
                              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                              : 'bg-rose-50/70 border-rose-200 text-rose-900'
                          }`}
                        >
                          <div className="font-bold">{t.planetHindi}</div>
                          <div className="text-[11px]">{t.taraNameHindi}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Special Lagnas & Planetary Avasthas */}
                <div className="bg-white rounded-2xl border border-[#E2D9C5] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#0F766E]">
                      विशेष लग्न (HL, GL, IL, SL, PP, VL) एवं ग्रह पंच-अवस्था / विंशोपक बल (Engines #11 & #12)
                    </h3>
                    <div className="flex flex-wrap gap-2 text-xs">
                      <span className="bg-[#FFFCF5] border border-[#E2D9C5] px-2 py-0.5 rounded">
                        होरा लग्न: <b>{report.specialLagnaAvasthaSummary.horaLagnaSignHindi}</b>
                      </span>
                      <span className="bg-[#FFFCF5] border border-[#E2D9C5] px-2 py-0.5 rounded">
                        घटी लग्न: <b>{report.specialLagnaAvasthaSummary.ghatikaLagnaSignHindi}</b>
                      </span>
                      <span className="bg-[#FFFCF5] border border-[#E2D9C5] px-2 py-0.5 rounded">
                        इन्दु लग्न: <b>{report.specialLagnaAvasthaSummary.induLagnaSignHindi}</b>
                      </span>
                      <span className="bg-[#FFFCF5] border border-[#E2D9C5] px-2 py-0.5 rounded">
                        श्री लग्न: <b>{report.specialLagnaAvasthaSummary.shreeLagnaSignHindi}</b>
                      </span>
                      <span className="bg-[#FFFCF5] border border-[#E2D9C5] px-2 py-0.5 rounded">
                        प्राणपद: <b>{report.specialLagnaAvasthaSummary.pranapadaLagnaSignHindi}</b>
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-[#FFFCF5] border-b border-[#E2D9C5]">
                          <th className="py-2 px-2.5 font-bold">ग्रह</th>
                          <th className="py-2 px-2.5 font-bold">बालादि अवस्था</th>
                          <th className="py-2 px-2.5 font-bold">जाग्रतादि अवस्था</th>
                          <th className="py-2 px-2.5 font-bold">दीप्तादि अवस्था</th>
                          <th className="py-2 px-2.5 font-bold">विंशोपक बल (/20)</th>
                          <th className="py-2 px-2.5 font-bold">इष्ट / कष्ट बल</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.specialLagnaAvasthaSummary.avasthaRows.map(a => (
                          <tr key={a.planetHindi} className="border-b border-slate-100">
                            <td className="py-1.5 px-2.5 font-bold text-[#0F766E]">{a.planetHindi}</td>
                            <td className="py-1.5 px-2.5">{a.baladiHindi}</td>
                            <td className="py-1.5 px-2.5">{a.jagradadiHindi}</td>
                            <td className="py-1.5 px-2.5 font-semibold">{a.deeptadiHindi}</td>
                            <td className="py-1.5 px-2.5 font-mono font-bold">{a.vimshopakaScore}</td>
                            <td className="py-1.5 px-2.5 font-mono">
                              {a.ishtaPhala} / {a.kashtaPhala}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}

            {/* TAB 6: BTR, NUMEROLOGY, MUHURAT, SANKALP, VASTU & 4-SYSTEM LIFE BRIDGE */}
            {activeTab === 'btr-num-muhurat-life' && (
              <section
                data-testid="omni-panel-btr-num-muhurat-life"
                className="space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* BTR */}
                  <div className="bg-white rounded-2xl border border-[#E2D9C5] p-4 space-y-2">
                    <h3 className="text-sm font-bold text-[#0F766E]">
                      जन्म समय शोधन (BTR — Engine #13)
                    </h3>
                    <div className="text-xs space-y-1.5 text-slate-700">
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">सर्वश्रेष्ठ शोधित समय:</span>
                        <span className="font-bold text-[#0F766E]">{report.btrSummary.bestCandidateTime24}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">प्राणपद राशि:</span>
                        <span>{report.btrSummary.pranapadaSignHindi}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">कुन्द (×81) नक्षत्र:</span>
                        <span>{report.btrSummary.kundaNakshatraHindi}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="font-semibold">शोधन स्कोर / आत्मविश्वास:</span>
                        <span>{report.btrSummary.score}/100 ({report.btrSummary.confidence})</span>
                      </div>
                    </div>
                  </div>

                  {/* Numerology */}
                  <div className="bg-white rounded-2xl border border-[#E2D9C5] p-4 space-y-2">
                    <h3 className="text-sm font-bold text-[#0F766E]">
                      अंक ज्योतिष, चाल्डियन व लो-शू (Engine #14)
                    </h3>
                    <div className="text-xs space-y-1.5 text-slate-700">
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">मूलांक (Birth Number):</span>
                        <span className="font-bold text-[#0F766E]">
                          {report.numerologySummary.mulank} ({report.numerologySummary.mulankLordHindi})
                        </span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">भाग्यांक (Life Path):</span>
                        <span className="font-bold text-[#0F766E]">
                          {report.numerologySummary.bhagyank} ({report.numerologySummary.bhagyankLordHindi})
                        </span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">चाल्डियन नामांक:</span>
                        <span>
                          यौगिक {report.numerologySummary.chaldeanCompound ?? '—'} → मूलांक {report.numerologySummary.chaldeanRoot ?? '—'}
                        </span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="font-semibold">पर्सनल ईयर / मास:</span>
                        <span>
                          वर्ष {report.numerologySummary.personalYear} · मास {report.numerologySummary.personalMonth} ({report.numerologySummary.activePeriodPlanetHindi})
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Cosmic Time */}
                  <div className="bg-white rounded-2xl border border-[#E2D9C5] p-4 space-y-2">
                    <h3 className="text-sm font-bold text-[#0F766E] flex items-center gap-1.5">
                      <Compass className="w-4 h-4 text-[#C69C45]" />
                      <span>वैदिक काल-गणना एवं महायुग (Engine #16)</span>
                    </h3>
                    <div className="text-xs space-y-1.5 text-slate-700">
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">कल्प / मन्वन्तर:</span>
                        <span>{report.cosmicTimeSummary.kalpaNameHindi} · {report.cosmicTimeSummary.manvantaraNameHindi}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">कलियुग गत वर्ष:</span>
                        <span className="font-mono font-bold text-[#0F766E]">{report.cosmicTimeSummary.kaliYugaElapsedYears}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 py-1">
                        <span className="font-semibold">सृष्टि संवत (कल्प गत वर्ष):</span>
                        <span className="font-mono">{report.cosmicTimeSummary.srishtiSamvatYears}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="font-semibold">ब्रह्मा आयु गत वर्ष:</span>
                        <span className="font-mono">{report.cosmicTimeSummary.mahayugaElapsedYears}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Muhurat & Vedic Sankalp */}
                <div className="bg-white rounded-2xl border border-[#E2D9C5] p-4 space-y-2">
                  <h3 className="text-sm font-bold text-[#0F766E]">
                    शुभ मुहूर्त एवं वैदिक संस्कृत संकल्प मंत्र (Engine #15)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                    <div className="rounded-lg bg-[#FFFCF5] border border-[#E2D9C5] p-2">
                      <span className="text-slate-500 block">ब्रह्म मुहूर्त:</span>
                      <span className="font-bold">{report.muhuratSankalpSummary.brahmaMuhurat}</span>
                    </div>
                    <div className="rounded-lg bg-[#FFFCF5] border border-[#E2D9C5] p-2">
                      <span className="text-slate-500 block">अभिजीत मुहूर्त:</span>
                      <span className="font-bold text-emerald-700">{report.muhuratSankalpSummary.abhijitMuhurat}</span>
                    </div>
                    <div className="rounded-lg bg-[#FFFCF5] border border-[#E2D9C5] p-2">
                      <span className="text-slate-500 block">अमृत काल:</span>
                      <span className="font-bold">{report.muhuratSankalpSummary.amritKaal}</span>
                    </div>
                    <div className="rounded-lg bg-[#FFFCF5] border border-[#E2D9C5] p-2">
                      <span className="text-slate-500 block">राहुकाल:</span>
                      <span className="font-bold text-rose-700">{report.muhuratSankalpSummary.rahuKaal}</span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 text-xs space-y-1">
                    <div className="font-bold text-amber-900">वैदिक संकल्प मंत्र:</div>
                    <p className="text-slate-800 leading-relaxed">{report.muhuratSankalpSummary.sankalpSanskritMantra}</p>
                  </div>
                </div>

                  {/* Calculation-only formula summary */}
                <div className="bg-white rounded-2xl border border-[#E2D9C5] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#0F766E] flex items-center gap-1.5">
                      <Star className="w-4 h-4 text-[#C69C45]" />
                      <span>गणितीय सूत्र एवं वैदिक काल-गणना</span>
                    </h3>
                    <span className="text-xs text-slate-600">
                      गणनायोग्य सूत्र: {report.formulaSummary.tenMethodComputableCount}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 bg-[#FFFCF5] border border-[#E2D9C5] rounded-lg px-3 py-2">
                    {report.formulaSummary.tenMethodLagnaD1D9Result}
                  </p>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
};
export default OmniEngineSynthesisView;
