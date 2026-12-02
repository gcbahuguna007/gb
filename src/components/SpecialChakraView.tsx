import React, { useMemo, useState } from 'react';
import { type PlanetPosition } from '../engine/astronomy';
import { calculateSudarshanaPositions, calculateSudarshanaHouseMatrix,
  SUDARSHANA_POSITION_SOURCE, SPECIAL_METHODS } from '../engine/specialChakraEngine';
import { resolveSpecialChakraChartInput } from '../engine/specialChakraInputEngine';
import { calculateKotaBirthStarSequence, getKalachakraPadaStructure,
  KALACHAKRA_EVIDENCE } from '../engine/classicalChakraVerificationEngine';
import { SPECIAL_CHAKRA_SOURCE_LEDGER, type SpecialChakraLedgerId } from '../engine/specialChakraSourceLedger';
import { getKundliSessionState } from '../engine/tabSessionStore';

interface Props {
  planets?: PlanetPosition[];
  ascendantSign?: number;
  onBack?: () => void;
  onOpenKundli?: () => void;
}
export const SpecialChakraView: React.FC<Props> = ({ planets, ascendantSign, onBack, onOpenKundli }) => {
  const [active, setActive] = useState<string>('sudarshana');
  const activeSession = useMemo(() => getKundliSessionState(), []);
  const { chart, error } = useMemo(() => {
    try {
      return { chart: resolveSpecialChakraChartInput(planets, ascendantSign, activeSession), error: '' };
    } catch (cause) {
      return { chart: null, error: cause instanceof Error ? cause.message : 'जन्म विवरण अमान्य हैं।' };
    }
  }, [planets, ascendantSign, activeSession]);
  const selected = SPECIAL_METHODS.find(m => m.id === active)!;
  const sudarshana = useMemo(
    () => chart ? calculateSudarshanaPositions(chart.planets, chart.ascendantSign) : null,
    [chart]
  );
  const sudarshanaMatrix = useMemo(
    () => chart ? calculateSudarshanaHouseMatrix(chart.planets,chart.ascendantSign) : null,
    [chart]
  );
  const moon = chart?.planets.find(p=>p.id.toLowerCase()==='moon');
  const kota = useMemo(()=>moon&&active==='kota'&&Number.isFinite(moon.longitude)&&
    moon.longitude>=0&&moon.longitude<360
    ? calculateKotaBirthStarSequence(moon.longitude):null,[moon,active]);
  const kalachakra = useMemo(()=>moon&&active==='kalachakra'&&
    Number.isInteger(moon.nakshatraIndex)&&moon.nakshatraIndex>=0&&moon.nakshatraIndex<27&&
    Number.isInteger(moon.pada)&&moon.pada>=1&&moon.pada<=4
    ? getKalachakraPadaStructure(moon.nakshatraIndex,moon.pada):null,[moon,active]);
  const rashiHindi=['मेष','वृषभ','मिथुन','कर्क','सिंह','कन्या',
    'तुला','वृश्चिक','धनु','मकर','कुंभ','मीन'];
  return <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-3" data-testid="special-chakra-view">
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        
        <h3 className="text-base font-semibold text-slate-800">विशेष ज्योतिषीय चक्र</h3>
      </div>
    </div>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5" role="tablist" aria-label="विशेष ज्योतिषीय पद्धतियाँ">
      {SPECIAL_METHODS.map(m => <button type="button" role="tab" aria-selected={active === m.id} key={m.id} onClick={() => setActive(m.id)} className={`min-h-10 rounded-md border px-2 text-xs font-semibold ${active === m.id ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-700 border-slate-200'}`}>{m.label}</button>)}
    </div>
    {!chart && <div role="alert" data-testid="special-chakra-needs-birth-chart" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
      {error || 'विशेष चक्र के लिए वास्तविक जन्म विवरण चाहिए। पहले कुंडली बनाकर खोलें। उदाहरण या आज के समय की कुंडली अपने-आप नहीं दिखाई जाएगी।'}
      {onOpenKundli && <button type="button" onClick={onOpenKundli} className="ml-2 rounded-md bg-teal-700 px-3 py-1.5 font-semibold text-white">कुंडली खोलें</button>}
    </div>}
    {chart && <p data-testid="special-chakra-chart-source" className="text-xs text-teal-800">
      स्रोत: {chart.source === 'active-kundli' ? `सक्रिय जन्मकुंडली (${chart.birthUtc} UTC)` : 'कुंडली स्क्रीन की वर्तमान ग्रह-स्थिति'}
    </p>}
    {active === 'sudarshana' && sudarshana ? <div className="space-y-2">
      <p className="text-xs text-slate-600">{SUDARSHANA_POSITION_SOURCE.text}, अध्याय {SUDARSHANA_POSITION_SOURCE.chapter}, श्लोक {SUDARSHANA_POSITION_SOURCE.verses}: लग्न, चन्द्र और सूर्य से तीन वृत्तों में ग्रह स्थिति। यह पूर्ण फलादेश नहीं है।
        {' '}<a href={SUDARSHANA_POSITION_SOURCE.url} target="_blank" rel="noopener noreferrer" className="text-teal-700 underline">मूल संस्कृत देखें</a>
      </p>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">{sudarshana.map(ref => <div key={ref.key} className="rounded-md border border-slate-200 p-2">
        <h4 className="text-sm font-semibold mb-2">{ref.label} संदर्भ</h4>
        <div className="grid grid-cols-3 gap-1">{ref.houses.map(h => <div key={h.house} className="min-h-14 border border-slate-200 rounded p-1 text-[11px]"><strong>भाव {h.house}</strong><div className="text-slate-500">राशि {h.sign + 1}</div><div>{h.planets.join(', ') || '—'}</div></div>)}</div>
      </div>)}</div>
      {sudarshanaMatrix&&<div className="overflow-x-auto rounded-lg border border-teal-100" data-testid="sudarshana-12-house-matrix">
        <p className="p-2 font-semibold text-xs bg-teal-50 text-teal-900">तीनों वृत्तों की भाववार मिलान-सारणी (स्थान, फलादेश नहीं)</p>
        <table className="min-w-[440px] text-xs w-full"><thead className="bg-teal-50"><tr>
          <th className="p-2">भाव</th><th className="p-2">लग्न-वृत्त</th><th className="p-2">चन्द्र-वृत्त</th><th className="p-2">सूर्य-वृत्त</th>
        </tr></thead><tbody>{sudarshanaMatrix.map(row=><tr key={row.house} className="border-t border-slate-100 text-center">
          <td className="p-2 font-bold">{row.house}</td>
          {([row.lagna,row.chandra,row.surya]).map((cell,i)=><td className="p-2" key={i}>राशि {cell.sign+1}<div>{cell.planets.join(', ')||'—'}</div></td>)}
        </tr>)}</tbody></table>
      </div>}
    </div> : active==='kota'&&kota?<div className="space-y-2 rounded-md border border-teal-100 p-3" data-testid="kota-28-nakshatra">
      <h4 className="font-semibold text-sm">कोट का नक्षत्र-क्रम (पूर्ण कोटचक्र नहीं)</h4>
      <p className="text-xs">जन्म नक्षत्र: <strong>{kota.janmaStar}</strong>। अभिजित सहित 28 नक्षत्र, चंद्र निरयन अंश के आधार पर। अलग परंपराओं का दुर्ग/द्वार/वेध प्रकल्प अभी प्रमाणित नहीं है।</p>
      <div className="grid grid-cols-4 sm:grid-cols-7 gap-1">{kota.relativeStars.map(s=><div key={s.relativeNumber} className="rounded bg-teal-50 border border-teal-100 p-1 text-[10px] text-center"><strong>{s.relativeNumber}</strong><p>{s.nakshatra}</p></div>)}</div>
      <p className="text-xs text-amber-800">{kota.note}</p>
    </div>:active==='kalachakra'&&kalachakra?<div className="space-y-2 rounded-md border border-teal-100 p-3" data-testid="kalachakra-108-pada">
      <h4 className="font-semibold text-sm">कालचक्र — जन्म नक्षत्र/चरण और देह-जीव</h4>
      <p className="text-xs">{kalachakra.nakshatraHindi} चरण {kalachakra.pada} • <strong>{kalachakra.direction==='savya'?'सव्य':'अपसव्य'}</strong> • देह राशि: <strong>{rashiHindi[kalachakra.dehaSignIndex]}</strong> • जीव राशि: <strong>{rashiHindi[kalachakra.jivaSignIndex]}</strong></p>
      <p className="text-xs text-amber-800">{KALACHAKRA_EVIDENCE.pending} यह 108 पादों का स्रोतगत संरचनात्मक मान है, पूर्ण कालचक्र दशा-फल नहीं।</p>
      <a href={KALACHAKRA_EVIDENCE.url} target="_blank" rel="noopener noreferrer" className="text-teal-700 underline text-xs">BPHS अध्याय 46 का पाठ</a>
    </div>:<p className="text-xs text-slate-600">{selected.reason}</p>}
    {active in SPECIAL_CHAKRA_SOURCE_LEDGER&&<details className="rounded-md border border-slate-200 bg-slate-50 p-2 text-xs" data-testid="special-chakra-source-ledger">
      <summary className="cursor-pointer font-semibold">मूल ग्रंथ/संस्करण और अपूर्ण नियमों का प्रमाण-लेखा</summary>
      {(()=>{const evidence=SPECIAL_CHAKRA_SOURCE_LEDGER[active as SpecialChakraLedgerId];return <div className="mt-2 space-y-1.5">
        <p><strong>ज्ञात स्रोत:</strong> {evidence.sourceTitle}। <a className="underline text-teal-700" href={evidence.sourceUrl} target="_blank" rel="noopener noreferrer">संदर्भ देखें</a></p>
        <p><strong>प्रमाण की सीमा:</strong> {evidence.proof}</p>
        <p><strong>संस्करण:</strong> {evidence.edition}</p>
        <p className="text-amber-900"><strong>अपूर्ण:</strong> {evidence.missing}</p>
      </div>;})()}
    </details>}
    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-2">{selected.status === 'partial' ? 'आंशिक गणना: शास्त्रीय विवरण का सत्यापन लंबित।' : 'गणना अभी उपलब्ध नहीं: अप्रमाणित परिणाम प्रदर्शित नहीं किए जाते।'} पूर्ण गणना, वेध, दशा और PDF रिपोर्ट अभी लागू नहीं हैं।</p>
  </section>;
};

