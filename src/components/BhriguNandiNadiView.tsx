import React, { useEffect, useState } from 'react';
import { calculateVedicPlanets, PlanetPosition, HouseCusp } from '../engine/astronomy.ts';
import { analyzeBhriguNandiNadi, type BNNRuleSet } from '../engine/bhriguNandiNadiEngine.ts';
import { analyzeBNNTransits, bnnKaraka, bnnTimingWindow } from '../engine/bnnAdvancedEngine.ts';
import { getActiveAppLocation, getTodayDateString, localTimeToUtc, subscribeToDefaultLocation } from '../engine/timezoneEngine.ts';
import { SmartBirthplaceSearch } from './SmartBirthplaceSearch.tsx';
import type { CityLocation } from '../engine/citiesData.ts';
import { KundliChart } from './KundliChart.tsx';
import { recenterChartToSign, computeBnnDirectionalTrines } from '../utils/kundliSectionChartsUtils.ts';

export const BhriguNandiNadiView: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [active, setActive] = useState(() => getActiveAppLocation());
  const [date,setDate] = useState('2000-01-01');
  const [time,setTime] = useState('12:00');
  const [targetDate,setTargetDate] = useState(() => getTodayDateString(active.timezoneId, active.timezone));
  const [followToday,setFollowToday] = useState(true);
  const [rules,setRules] = useState<BNNRuleSet>('rao-hierarchy');
  const [birthplaceOverride,setBirthplaceOverride] = useState<CityLocation | null>(null);
  const [isBirthplaceSearchOpen,setIsBirthplaceSearchOpen] = useState(false);
  const [error,setError] = useState('');
  const [bnnChartMode, setBnnChartMode] = useState<'natal' | 'progression' | 'transit'>('natal');
  const [result,setResult] = useState<null | {
    inputKey: string;
    birth: ReturnType<typeof analyzeBhriguNandiNadi>;
    contacts: ReturnType<typeof analyzeBNNTransits>;
    timing: ReturnType<typeof bnnTimingWindow>;
    city: string;
    birthDate: string;
    targetDate: string;
    natalPlanets: PlanetPosition[];
    natalAscendant: HouseCusp;
    transitPlanets: PlanetPosition[];
  }>(null);
  const city = birthplaceOverride ?? active;
  const inputKey = `${date}|${time}|${targetDate}|${rules}|${city?.latitude}|${city?.longitude}|${city?.timezoneId}|${city?.timezone}`;

  useEffect(() => {
    setActive(getActiveAppLocation());
    return subscribeToDefaultLocation(setActive);
  }, []);

  // Live day follows the selected city's civil calendar. The user can still
  // choose an arbitrary historical/future transit date without it changing.
  useEffect(() => {
    if (!followToday) return;
    const syncLocalToday = () => {
      if (document.visibilityState !== 'visible') return;
      const today = getTodayDateString(city?.timezoneId, city?.timezone);
      setTargetDate(previous => previous === today ? previous : today);
    };
    syncLocalToday();
    document.addEventListener('visibilitychange', syncLocalToday);
    window.addEventListener('focus', syncLocalToday);
    const interval = setInterval(syncLocalToday, 30000);
    return () => {
      document.removeEventListener('visibilitychange', syncLocalToday);
      window.removeEventListener('focus', syncLocalToday);
      clearInterval(interval);
    };
  }, [followToday, city?.timezoneId, city?.timezone]);

  // A changed date, location, or BNN rule invalidates the old result. The key
  // also suppresses it synchronously during the render before this effect runs.
  useEffect(() => {
    setResult(null);
    setError('');
  }, [inputKey]);

  const calculate = () => {
    try {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) throw new Error('सही जन्म एवं गोचर तारीख तथा समय भरें');
      for (const d of [date,targetDate]) { const [y,m,day]=d.split('-').map(Number); const check=new Date(Date.UTC(y,m-1,day)); if(check.getUTCFullYear()!==y||check.getUTCMonth()!==m-1||check.getUTCDate()!==day) throw new Error('अमान्य तारीख'); }
      if (!city || !Number.isFinite(city.latitude) || !Number.isFinite(city.longitude) || Math.abs(city.latitude)>90 || Math.abs(city.longitude)>180) throw new Error('जन्मस्थान के निर्देशांक अमान्य हैं');
      const birthUtc=localTimeToUtc(date,time,city);
      const targetUtc=localTimeToUtc(targetDate,'12:00',city);
      const natalChart=calculateVedicPlanets(birthUtc,city.latitude,city.longitude,'Lahiri');
      const rawNatal=natalChart.planets;
      const rawTransit=calculateVedicPlanets(targetUtc,city.latitude,city.longitude,'Lahiri').planets;
      const natal=rawNatal.map(p=>({id:p.name||p.id,hindiName:p.hindiName,longitude:p.longitude,isRetrograde:p.isRetrograde}));
      const transit=rawTransit.map(p=>({id:p.name||p.id,longitude:p.longitude,isRetrograde:p.isRetrograde}));
      const guru=rawNatal.find(p=>p.id==='jupiter'||p.name==='Jupiter');
      if(!guru) throw new Error('जन्मकालीन गुरु की स्थिति उपलब्ध नहीं');
      const timing=bnnTimingWindow(birthUtc,targetUtc,guru.longitude);
      setResult({
        inputKey,
        birth:analyzeBhriguNandiNadi(natal,rules),
        contacts:analyzeBNNTransits(natal,transit,rules),
        timing,
        city:city.hindiName||city.name||'चयनित स्थान',
        birthDate:date,
        targetDate,
        natalPlanets: rawNatal,
        natalAscendant: natalChart.ascendant,
        transitPlanets: rawTransit
      });
      setError('');
    } catch(e) {setResult(null);setError(e instanceof Error?e.message:'गणना उपलब्ध नहीं');}
  };
  const printReport=()=>{if(result && typeof window!=='undefined') window.print();};
  return <section className="space-y-4 pb-12 font-devanagari" id="bnn-report">
    <div className="bg-white rounded-2xl p-4 border border-[#E2ECE8]">
      
      <h2 className="text-xl font-extrabold text-[#163B39]">भृगु नन्दी नाड़ी — उन्नत अध्ययन</h2>
      
    </div>
    <div className="bg-white rounded-2xl p-3 sm:p-4 border border-[#E2ECE8] grid gap-2.5 sm:grid-cols-2 print:hidden text-xs sm:text-sm">
      <div className="flex items-center gap-2">
        <label className="font-bold text-[#163B39] shrink-0 min-w-[75px]">जन्म तारीख:</label>
        <input className="flex-1 min-w-0 border border-[#E2ECE8] bg-[#F6FBF9] rounded-lg px-2.5 py-1.5 font-semibold text-[#163B39]" type="date" value={date} onChange={e=>setDate(e.target.value)}/>
      </div>
      <div className="flex items-center gap-2">
        <label className="font-bold text-[#163B39] shrink-0 min-w-[75px]">जन्म समय:</label>
        <input className="flex-1 min-w-0 border border-[#E2ECE8] bg-[#F6FBF9] rounded-lg px-2.5 py-1.5 font-semibold text-[#163B39]" type="time" value={time} onChange={e=>setTime(e.target.value)}/>
      </div>
      <div className="flex items-center gap-2">
        <label className="font-bold text-[#163B39] shrink-0 min-w-[75px]">गोचर तारीख:</label>
        <input className="flex-1 min-w-0 border border-[#E2ECE8] bg-[#F6FBF9] rounded-lg px-2.5 py-1.5 font-semibold text-[#163B39]" type="date" value={targetDate} onChange={e=>{setFollowToday(false);setTargetDate(e.target.value);}}/>
        <button type="button" onClick={()=>{setFollowToday(true);setTargetDate(getTodayDateString(city?.timezoneId,city?.timezone));}}
          className="shrink-0 min-h-11 px-3 rounded-lg border border-[#0F766E] bg-[#CCFBF1] font-bold text-[#0F766E]">आज</button>
      </div>
      <div className="flex items-center gap-2">
        <label className="font-bold text-[#163B39] shrink-0 min-w-[75px]">जन्मस्थान:</label>
        <button type="button" data-testid="bnn-birthplace-trigger" onClick={()=>setIsBirthplaceSearchOpen(true)} className="flex-1 min-w-0 border border-[#E2ECE8] bg-[#F6FBF9] rounded-lg px-2.5 py-2 text-left font-bold text-[#163B39] cursor-pointer">
          {city.hindiName || city.name} · {city.stateHindi || city.state || city.countryHindi || city.country || ''}
        </button>
      </div>
      <div className="flex items-center gap-2 sm:col-span-2">
        <label className="font-bold text-[#163B39] shrink-0 min-w-[75px]">BNN परम्परा:</label>
        <select className="flex-1 min-w-0 border border-[#E2ECE8] bg-[#F6FBF9] rounded-lg px-2.5 py-1.5 font-semibold text-[#163B39]" value={rules} onChange={e=>setRules(e.target.value as BNNRuleSet)}><option value="rao-hierarchy">R. G. Rao सम्बन्ध भार</option><option value="equal-trine">पूर्ण त्रिकोण सम्बन्ध</option></select>
      </div>
      <SmartBirthplaceSearch
        selectedCity={city}
        isOpen={isBirthplaceSearchOpen}
        onOpenChange={setIsBirthplaceSearchOpen}
        onSelectCity={(selected) => setBirthplaceOverride(selected)}
        pageTitle="भृगु नन्दी नाड़ी — जन्मस्थान"
        testIdPrefix="bnn-birthplace"
        hideTrigger
      />
      <button type="button" onClick={calculate} className="sm:col-span-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl py-2.5 font-bold transition-colors cursor-pointer">उन्नत BNN विश्लेषण करें</button>
      {error&&<p role="alert" className="text-red-700 sm:col-span-2">{error}</p>}
    </div>
    {result && result.inputKey === inputKey && (()=>{
      const activeBnnChart = bnnChartMode === 'progression'
        ? recenterChartToSign(result.natalPlanets, result.natalAscendant, result.timing.progression.sign)
        : bnnChartMode === 'transit'
          ? recenterChartToSign(result.transitPlanets, result.natalAscendant, result.natalAscendant.signIndex)
          : { planets: result.natalPlanets, ascendant: result.natalAscendant };
      const trines = computeBnnDirectionalTrines(result.natalPlanets);
      return <div className="bg-white rounded-2xl p-4 border border-[#E2ECE8] space-y-4">
        <div className="flex justify-between items-center"><h3 className="font-bold">हिंदी BNN अध्ययन रिपोर्ट</h3></div>
        <p className="text-sm">जन्म: {result.birthDate} · गोचर: {result.targetDate} · स्थान: {result.city} · नियम: {rules}</p>

        {/* BNN Kundli Chart Section */}
        <div className="px-1 py-1.5 sm:p-3 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] space-y-2">
          <div className="grid grid-cols-3 gap-1.5 print:hidden">
            {([
              { key: 'natal', label: 'जन्म नाड़ी कुंडली' },
              { key: 'progression', label: 'गुरु प्रगति कुंडली' },
              { key: 'transit', label: 'गोचर नाड़ी कुंडली' }
            ] as const).map(cm => (
              <button
                key={cm.key}
                type="button"
                onClick={() => setBnnChartMode(cm.key)}
                className={`px-2 py-2 rounded-xl border text-xs font-bold text-center transition-colors ${
                  bnnChartMode === cm.key
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-white text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                }`}
              >
                {cm.label}
              </button>
            ))}
          </div>
          <div className="max-w-[540px] mx-auto w-full">
            <KundliChart
              planets={activeBnnChart.planets}
              ascendant={activeBnnChart.ascendant}
              hideHeaderTitle={true}
            />
          </div>
        </div>

        {/* 4 Directional Trines */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {trines.map(tr => (
            <div key={tr.key} className="p-2.5 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] space-y-1">
              <div className="flex items-center justify-between">
                <strong className="text-[#0F766E]">{tr.directionHindi} • {tr.elementHindi}</strong>
                <span className="text-[11px] font-bold text-[#4A6B68]">{tr.signsHindiLabel}</span>
              </div>
              <div className="text-[#163B39] font-semibold">
                {tr.planets.length > 0
                  ? tr.planets.map(p => `${p.hindiName} (${p.signHindiName} ${p.degFormatted})`).join(' + ')
                  : 'कोई ग्रह स्थित नहीं'}
              </div>
            </div>
          ))}
        </div>

        <h4 className="font-bold">जन्मकालीन ग्रह और कारक</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{result.birth.positions.map(p=><div key={p.id} className="bg-[#F6FBF9] rounded-lg p-2 text-sm">{p.name}: राशि {p.sign+1} · {p.degree.toFixed(3)}° · {p.retrograde?'वक्री':'मार्गी'}<div className="text-xs">कारक: {bnnKaraka(p.id)}</div></div>)}</div>
        <h4 className="font-bold">जन्मकालीन ग्रह सम्बन्ध ({result.birth.relations.length})</h4>
        {result.birth.relations.map(r=><p className="text-sm" key={`${r.first}-${r.second}`}>{r.first} – {r.second}: {r.category} · प्राथमिकता {r.weight}</p>)}
        <h4 className="font-bold">गुरु की सांकेतिक 12-वर्षीय प्रगति</h4>
        <p className="text-sm">आयु {result.timing.progression.ageStart}–{result.timing.progression.ageEnd} वर्ष · चक्र {result.timing.progression.cycle} · सक्रिय राशि {result.timing.progression.signHindi}</p>
        <h4 className="font-bold">शनि, राहु और केतु के गोचर सम्बन्ध ({result.contacts.length})</h4>
        {result.contacts.length?result.contacts.map((c,i)=><p className="text-sm" key={i}>{c.moving} {c.movingRetrograde?'(वक्री)':''} → जन्म {c.natal}: {c.category} · प्राथमिकता {c.weight}</p>):<p className="text-sm">चयनित नियमों में प्रमुख सम्बन्ध नहीं मिला।</p>}
        <p className="text-xs text-[#4A6B68]">{result.timing.note} वक्री स्थिति खगोलीय इंजन से ली गई है; वक्री होने पर स्वतः शुभ/अशुभ परिणाम नहीं निकाला गया। सम्बन्ध भार घटना की प्रतिशत संभावना नहीं हैं।</p>
        
      </div>;
    })()}
  </section>;
};
