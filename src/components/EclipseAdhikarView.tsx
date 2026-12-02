import React,{useMemo,useState} from 'react';
import {CalendarDays,Globe2,Search,Printer,ShieldAlert} from 'lucide-react';
import {getDefaultLocation,getTodayDateString} from '../engine/timezoneEngine.ts';
import {calculateUpcomingEclipses,CLASSICAL_SOURCE_REGISTRY,eclipsePanchang,eclipseNearbyRiseSet,
  eclipseTimeModel,simplifiedLunarContactExample,type EclipseResult,type EclipseAyanamsha,
  type EclipseContactKey} from '../engine/eclipseEngine.ts';
import {calculateSiddhantaLunarDiscs,calculateSiddhantaLunarContacts,
  calculateSiddhantaModernAssistedLunar,
  SIDDHANTA_LUNAR_SOURCE} from '../engine/classicalEclipseEngine.ts';
import {calculateGrahalaghavaLunarEclipse,GRAHALAGHAVA_SOURCE} from '../engine/grahalaghavaEclipseEngine.ts';
import nasaAudit from '../../validation/nasaEclipseAuditResults.json';

type Tab='upcoming'|'lunar'|'solar'|'classical'|'modern'|'comparison'|'visibility'|'formulas'|'tests';
const TABS:readonly {id:Tab;label:string}[]=[
  {id:'upcoming',label:'आगामी ग्रहण'}, {id:'lunar',label:'चंद्रग्रहण'},
  {id:'solar',label:'सूर्यग्रहण'}, {id:'classical',label:'शास्त्रीय गणना'},
  {id:'modern',label:'आधुनिक गणना'}, {id:'comparison',label:'ग्रहण तुलना'},
  {id:'visibility',label:'दृश्यता'}, {id:'formulas',label:'गणना सूत्र'},
  {id:'tests',label:'परीक्षण रिपोर्ट'}
];
const CONTACTS_LUNAR:readonly EclipseContactKey[]=['P1','U1','U2','MAX','U3','U4','P4'];
const CONTACTS_SOLAR:readonly EclipseContactKey[]=['C1','C2','MAX','C3','C4'];
const RASHIS=['मेष','वृषभ','मिथुन','कर्क','सिंह','कन्या','तुला','वृश्चिक','धनु','मकर','कुम्भ','मीन'];
const NAKS=['अश्विनी','भरणी','कृत्तिका','रोहिणी','मृगशिरा','आर्द्रा','पुनर्वसु','पुष्य','आश्लेषा',
  'मघा','पूर्वाफाल्गुनी','उत्तराफाल्गुनी','हस्त','चित्रा','स्वाति','विशाखा','अनुराधा',
  'ज्येष्ठा','मूल','पूर्वाषाढ़ा','उत्तराषाढ़ा','श्रवण','धनिष्ठा','शतभिषा','पूर्वाभाद्रपदा',
  'उत्तराभाद्रपदा','रेवती'];
const KIND:Record<string,string>={total:'पूर्ण',partial:'आंशिक',penumbral:'उपच्छाया',
  annular:'वलयाकार',hybrid:'संकर'};
const n=(val:number|null|undefined,digits=2)=>val===null||val===undefined?'N/A':Number(val.toFixed(digits)).toString();
const deg=(val:number)=>{const d=((val%360)+360)%360;const d30=d%30;
  return `${RASHIS[Math.floor(d/30)]} ${Math.floor(d30)}° ${String(Math.floor((d30%1)*60)).padStart(2,'0')}′ ${String(Math.round((d30*60%1)*60)).padStart(2,'0')}″`;
};
const card='rounded-2xl border border-teal-100 bg-white p-3.5 shadow-sm';
const label='text-xs font-semibold text-slate-600 block mb-1';
const input='w-full rounded-xl border border-teal-200 bg-white px-3 py-2 text-sm text-slate-800';

const CLASSICAL_INPUTS=[
  {key:'sunTrueMotionArcminPerDay',label:'सूर्य स्पष्ट गति (कला/दिन)'},
  {key:'sunMeanMotionArcminPerDay',label:'सूर्य मध्यम गति (कला/दिन)'},
  {key:'moonTrueMotionArcminPerDay',label:'चंद्र स्पष्ट गति (कला/दिन)'},
  {key:'moonMeanMotionArcminPerDay',label:'चंद्र मध्यम गति (कला/दिन)'},
  {key:'sunRevolutions',label:'सूर्य भगण (समान युग)'},
  {key:'moonRevolutions',label:'चंद्र भगण (वही युग)'},
  {key:'lunarLatitudeArcmin',label:'पर्वकाल चंद्र शर (कला, ±)'},
] as const;
type ClassicalInputKey=typeof CLASSICAL_INPUTS[number]['key'];

function ClassicalFormulaPanel(){
  const [values,setValues]=useState<Record<ClassicalInputKey,string>>({
    sunTrueMotionArcminPerDay:'',sunMeanMotionArcminPerDay:'',
    moonTrueMotionArcminPerDay:'',moonMeanMotionArcminPerDay:'',
    sunRevolutions:'',moonRevolutions:'',lunarLatitudeArcmin:''
  });
  const [midpoint,setMidpoint]=useState('');
  const [result,setResult]=useState<{
    discs:ReturnType<typeof calculateSiddhantaLunarDiscs>;
    contacts:ReturnType<typeof calculateSiddhantaLunarContacts>
  }|null>(null);
  const [fault,setFault]=useState('');
  const run=()=>{
    setResult(null);setFault('');
    try {
      if(CLASSICAL_INPUTS.some(field=>values[field.key].trim()==='')){
        throw new Error('सभी 7 शास्त्रीय इनपुट स्वयं भरें; काल्पनिक डिफ़ॉल्ट मान इस्तेमाल नहीं होंगे।');
      }
      const v=Object.fromEntries(CLASSICAL_INPUTS.map(x=>[x.key,Number(values[x.key])])) as Record<ClassicalInputKey,number>;
      const discs=calculateSiddhantaLunarDiscs(v);
      const contacts=calculateSiddhantaLunarContacts({
        moonDiameterArcmin:discs.moonDiameterArcmin,umbraDiameterArcmin:discs.umbraDiameterArcmin,
        lunarLatitudeArcmin:v.lunarLatitudeArcmin,
        relativeMotionArcminPerDay:v.moonTrueMotionArcminPerDay-v.sunTrueMotionArcminPerDay,
        ...(midpoint.trim()?{midpointUtc:midpoint.trim()}:{})
      });
      setResult({discs,contacts});
    }catch(e){setFault(e instanceof Error?e.message:String(e));}
  };
  return <div className="space-y-3">
    <p className="text-xs text-slate-600">सूर्यसिद्धान्त अध्याय IV, श्लोक 1–5, 10–13, 16–17 के स्रोत-परीक्षित सूत्र।
      पारंपरिक ग्रह-स्पष्ट गणना के लिए अलग पञ्चाङ्ग/करण से इनपुट दें; यह स्वयं स्वतंत्र सूर्यसिद्धान्त ephemeris नहीं है।</p>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {CLASSICAL_INPUTS.map(field=><label key={field.key} className="text-xs"><span className={label}>{field.label}</span>
        <input className={input} type="number" step="any" value={values[field.key]} onChange={e=>{
          setValues(old=>({...old,[field.key]:e.target.value}));setResult(null);
        }} placeholder="मान भरें"/></label>)}
      <label className="text-xs"><span className={label}>वैकल्पिक मध्य (UTC, Z सहित)</span>
        <input className={input} value={midpoint} onChange={e=>{setMidpoint(e.target.value);setResult(null);}}
          placeholder="2026-03-03T11:30:00Z"/></label>
    </div>
    <button type="button" className="rounded-lg bg-teal-700 text-white px-4 py-2 text-xs font-bold" onClick={run}>
      सूत्रों से गणना करें
    </button>
    {fault&&<p role="alert" className="text-xs text-red-700">{fault}</p>}
    {result&&<div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs space-y-1" data-testid="siddhanta-formula-output">
      <p>चंद्र बिंब: <b>{n(result.discs.moonDiameterArcmin,4)}′</b> | सूर्य (चंद्र कक्षा पर): {n(result.discs.sunDiameterAtMoonArcmin,4)}′</p>
      <p>भूभा बिंब: <b>{n(result.discs.umbraDiameterArcmin,4)}′</b> | मानैक्यार्ध: {n(result.contacts.halfSumArcmin,4)}′ | मानान्तरार्ध: {n(result.contacts.halfDifferenceArcmin,4)}′</p>
      <p>स्थिति-अर्ध: {n(result.contacts.outerHalfGhatis,4)} घटी | विमर्द-अर्ध: {n(result.contacts.innerHalfGhatis,4)} घटी</p>
      <p>शास्त्रीय वर्गीकरण (सरलीकृत): {result.contacts.eclipseKind==='none'?'ग्रहण नहीं':result.contacts.eclipseKind==='total'?'पूर्ण':'आंशिक'}; ग्रासमान / चंद्र व्यास: {n(result.contacts.umbralMagnitude,4)}</p>
      {Object.entries(result.contacts.contacts).map(([key,value])=><p key={key}>{key}: {value??'N/A'}</p>)}
      <p className="font-semibold text-amber-900">{result.contacts.note}</p>
    </div>}
    <a className="text-xs underline text-teal-800" href={SIDDHANTA_LUNAR_SOURCE.url} target="_blank" rel="noopener noreferrer">प्रयुक्त 1861 ग्रंथ-पृष्ठ देखें</a>
  </div>;
}

function GrahalaghavaFormulaPanel(){
  const [sunMotion,setSunMotion]=useState('');
  const [moonMotion,setMoonMotion]=useState('');
  const [latitude,setLatitude]=useState('');
  const [midpoint,setMidpoint]=useState('');
  const [result,setResult]=useState<ReturnType<typeof calculateGrahalaghavaLunarEclipse>|null>(null);
  const [error,setError]=useState('');
  const run=()=>{
    setError('');setResult(null);
    try{
      if(!sunMotion.trim()||!moonMotion.trim()||!latitude.trim()){
        throw new Error('ग्रहलाघव के तीनों मान भरें; काल्पनिक गति/शर नहीं जोड़े जाएँगे।');
      }
      setResult(calculateGrahalaghavaLunarEclipse({
        sunTrueMotionArcminPerDay:Number(sunMotion),moonTrueMotionArcminPerDay:Number(moonMotion),
        lunarLatitudeArcmin:Number(latitude),...(midpoint.trim()?{midpointUtc:midpoint.trim()}:{})
      }));
    }catch(e){setError(e instanceof Error?e.message:String(e));}
  };
  return <div className="border border-teal-200 rounded-xl p-3 space-y-2">
    <h4 className="font-bold text-sm text-teal-900">ग्रहलाघव — स्वतंत्र शास्त्रीय गणना</h4>
    <p className="text-xs text-slate-600">गणेशदैवज्ञ, 1946 कपिलेश्वर शास्त्री पाठ, अध्याय 7.3–7.5 एवं 7.7। मूल संस्करण में सूर्य/चंद्र/भूभा बिंब अलग हैं; सूर्यसिद्धान्त का सूत्र यहाँ नहीं लगाया जाता।</p>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      <label className="text-xs"><span className={label}>सूर्य गति (कला/दिन)</span><input className={input} type="number" step="any" value={sunMotion} onChange={e=>{setSunMotion(e.target.value);setResult(null);}} placeholder="सूर्य गति"/></label>
      <label className="text-xs"><span className={label}>चंद्र गति (कला/दिन)</span><input className={input} type="number" step="any" value={moonMotion} onChange={e=>{setMoonMotion(e.target.value);setResult(null);}} placeholder="चंद्र गति"/></label>
      <label className="text-xs"><span className={label}>पर्वकाल शर (कला, ±)</span><input className={input} type="number" step="any" value={latitude} onChange={e=>{setLatitude(e.target.value);setResult(null);}} placeholder="चंद्र शर"/></label>
      <label className="text-xs"><span className={label}>मध्य UTC (वैकल्पिक)</span><input className={input} value={midpoint} onChange={e=>{setMidpoint(e.target.value);setResult(null);}} placeholder="2026-03-03T11:30:00Z"/></label>
    </div>
    <button type="button" onClick={run} className="rounded-lg bg-teal-700 text-white px-4 py-2 text-xs font-bold">ग्रहलाघव गणना करें</button>
    {error&&<p role="alert" className="text-xs text-red-700">{error}</p>}
    {result&&<div className="space-y-1 bg-teal-50 rounded-lg p-3 text-xs" data-testid="grahalaghava-formula-output">
      <p>सूर्य बिंब: {n(result.solarBimbaAngula,4)} अंगुल; चंद्र बिंब: {n(result.lunarBimbaAngula,4)} अंगुल; भूभा: {n(result.shadowBimbaAngula,4)} अंगुल।</p>
      <p>मानैक्यार्ध: {n(result.halfSumAngula,4)} अंगुल; ग्रास: {n(result.obscuredAngula,4)} अंगुल; स्थिति-अर्ध: {n(result.outerHalfGhatis,4)} घटी; विमर्द-अर्ध: {n(result.innerHalfGhatis,4)} घटी।</p>
      <p>प्रकार: {result.kind==='none'?'ग्रहण नहीं':result.kind==='total'?'पूर्ण':'आंशिक'}।</p>
      {Object.entries(result.contacts).map(([key,value])=><p key={key}>{key}: {value??'N/A'}</p>)}
      <p className="text-amber-900 font-medium">{result.note}</p>
    </div>}
    <a className="text-xs text-teal-800 underline" href={GRAHALAGHAVA_SOURCE.url} target="_blank" rel="noopener noreferrer">ग्रहलाघव का मूल पाठ देखें (7.3–7.7)</a>
  </div>;
}

function SiddhantaIterativePanel({event}:{event?:EclipseResult}){
  const [result,setResult]=useState<{eventId:string;data:ReturnType<typeof calculateSiddhantaModernAssistedLunar>}|null>(null);
  const [error,setError]=useState('');
  const run=()=>{
    setError('');setResult(null);
    if(!event||event.scope!=='lunar-global')return;
    try{setResult({eventId:event.id,data:calculateSiddhantaModernAssistedLunar(event.peakUtc)});}
    catch(e){setError(e instanceof Error?e.message:String(e));}
  };
  const data=result&&result.eventId===event?.id?result.data:null;
  return <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 space-y-2 text-xs">
    <h4 className="font-bold text-indigo-900 text-sm">सूर्यसिद्धान्त 14–15: प्रवेश व मोक्ष की अलग पुनरावृत्ति</h4>
    <p>यहाँ वास्तविक चंद्र शर व गति के लिए ऑफलाइन आधुनिक ephemeris लिया जाता है और शास्त्रीय स्थिति-विमर्द का प्रवेश/मोक्ष अलग-अलग सुधारा जाता है। यह मिश्रित तुलना है, स्वतंत्र प्राचीन करण नहीं।</p>
    {!event?<p>पहले ऊपर वास्तविक चंद्रग्रहण की गणना करें, फिर इस टैब में लौटें।</p>:<p>तुलना घटना: {event.peakUtc} (UTC), {KIND[event.kind]}</p>}
    <button type="button" disabled={!event} onClick={run} className="rounded-lg bg-indigo-800 text-white px-4 py-2 font-bold disabled:opacity-40">प्रवेश/मोक्ष पुनरावृत्ति चलाएँ</button>
    {error&&<p role="alert" className="text-red-700">{error}</p>}
    {data&&<div data-testid="siddhanta-iterative-output" className="bg-white rounded-lg p-3 space-y-1">
      <p>अभिसरण: <b>{data.converged?'हाँ':'नहीं — अप्रमाणित संपर्क N/A'}</b> | डेटा: {data.samplerSource}</p>
      {(['U1','U2','U3','U4'] as const).map(key=><p key={key}>{key}: {data.contacts[key]??'N/A'} — {data.details[key].iterations} iterations, {data.details[key].converged?'स्थिर':'अस्थिर/अनुपस्थित'}</p>)}
      <p className="text-amber-900 font-medium">{data.caveat}</p>
    </div>}
  </div>;
}

function ContactTable({event}:{event:EclipseResult}){
  const keys=event.scope==='lunar-global'?CONTACTS_LUNAR:CONTACTS_SOLAR;
  return <div className="overflow-x-auto rounded-xl border border-teal-100">
    <table className="w-full min-w-[550px] text-xs text-left"><thead className="bg-teal-50 text-teal-900">
      <tr><th className="p-2">संपर्क</th><th className="p-2">UTC</th><th className="p-2">स्थानीय समय</th>
      <th className="p-2">ऊँचाई</th><th className="p-2">दृश्यता</th></tr></thead><tbody>
        {keys.map(key=>{const item=event.contacts[key];return <tr key={key} className="border-t border-teal-50">
          <td className="p-2 font-bold">{key==='MAX'?'परम ग्रहण':key}</td>
          <td className="p-2">{item?.utc.replace('T',' ').replace('Z','')??'N/A'}</td>
          <td className="p-2">{item?.local??'N/A'}</td>
          <td className="p-2">{n(item?.altitudeDegrees)}°</td>
          <td className="p-2">{item?item.visibleAboveHorizon?'क्षितिज ऊपर':'क्षितिज नीचे':'यह संपर्क नहीं'}</td>
        </tr>;})}
      </tbody></table>
  </div>;
}

export const EclipseAdhikarView:React.FC<{onBack:()=>void}>=({onBack})=>{
  const location=useMemo(()=>getDefaultLocation(),[]);
  const [tab,setTab]=useState<Tab>('upcoming');
  const [date,setDate]=useState(()=>getTodayDateString(location.timezoneId));
  const [latitude,setLatitude]=useState(String(location.latitude));
  const [longitude,setLongitude]=useState(String(location.longitude));
  const [zone,setZone]=useState(location.timezoneId||'Asia/Kolkata');
  const [ayan,setAyan]=useState<EclipseAyanamsha>('Lahiri');
  const [count,setCount]=useState(4);
  const [events,setEvents]=useState<EclipseResult[]>([]);
  const [selectedId,setSelectedId]=useState('');
  const [error,setError]=useState('');
  const [pending,setPending]=useState(false);
  const selected=events.find(e=>e.id===selectedId)||events[0];
  const filtered=events.filter(e=>tab==='lunar'?e.scope==='lunar-global':tab==='solar'?e.scope==='solar-global':true);
  const nasaRow=selected?nasaAudit.rows.find(r=>r.domain===(selected.scope==='lunar-global'?'lunar':'solar')&&
    r.referenceApproxUTC.slice(0,10)===selected.peakUtc.slice(0,10)):null;
  const panchang=useMemo(()=>{
    if(tab!=='visibility'||!selected)return null;
    try{return eclipsePanchang(selected);}catch{return null;}
  },[tab,selected]);
  const riseSet=useMemo(()=>{
    if(tab!=='visibility'||!selected)return null;
    try{return eclipseNearbyRiseSet(selected);}catch{return null;}
  },[tab,selected]);
  const synthetic=useMemo(()=>simplifiedLunarContactExample(),[]);

  const run=()=>{
    setPending(true);setError('');
    try {
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('मान्य आरम्भ तारीख चुनें।');
      const upcoming=calculateUpcomingEclipses({
        startUtc:new Date(`${date}T00:00:00Z`),latitude:Number(latitude),longitude:Number(longitude),
        timezoneId:zone.trim(),countPerType:count,ayanamsha:ayan
      });
      setEvents(upcoming);setSelectedId(upcoming[0]?.id??'');setTab('upcoming');
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally {setPending(false);}
  };

  return <div className="mx-auto max-w-5xl space-y-4 p-2 sm:p-4 text-slate-800" data-testid="eclipse-adhikar-view">
    <header className={`${card} bg-gradient-to-r from-teal-900 to-teal-700 text-white`}>
      
      <h2 className="font-black text-xl">🌒 ग्रहण अधिकार — वास्तविक खगोलीय गणना</h2>
      
    </header>
    <section className={`${card} print:hidden`} aria-label="ग्रहण गणना इनपुट">
      <div className="flex flex-wrap items-center gap-2 mb-3 text-sm font-bold"><Globe2 className="w-4 h-4 text-teal-700"/> स्थान और समय</div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <label><span className={label}>आरम्भ तिथि</span><input type="date" value={date} onChange={e=>setDate(e.target.value)} className={input}/></label>
        <label><span className={label}>अक्षांश (उत्तर +)</span><input type="number" step="any" value={latitude} onChange={e=>setLatitude(e.target.value)} className={input}/></label>
        <label><span className={label}>देशांतर (पूर्व +)</span><input type="number" step="any" value={longitude} onChange={e=>setLongitude(e.target.value)} className={input}/></label>
        <label><span className={label}>IANA समय क्षेत्र</span><input value={zone} onChange={e=>setZone(e.target.value)} className={input} placeholder="Asia/Kolkata"/></label>
        <label><span className={label}>निरयन प्रदर्शन</span><select value={ayan} onChange={e=>setAyan(e.target.value as EclipseAyanamsha)} className={input}>
          {(['Lahiri','Raman','KP','KP_New','KP_Old'] as const).map(mode=><option key={mode} value={mode}>{mode}</option>)}
        </select></label>
        <label><span className={label}>प्रति प्रकार ग्रहण</span><select value={count} onChange={e=>setCount(Number(e.target.value))} className={input}>
          {[2,4,6,10,20].map(x=><option key={x} value={x}>{x}</option>)}
        </select></label>
      </div>
      <button type="button" onClick={run} disabled={pending} className="mt-3 w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60">
        <Search className="w-4 h-4"/>{pending?'गणना हो रही है…':'वास्तविक ग्रहण गणना करें'}
      </button>
      {error&&<p role="alert" className="text-sm text-red-700 mt-2">{error}</p>}
    </section>
    <nav className="print:hidden flex gap-2 overflow-x-auto pb-1" aria-label="ग्रहण अधिकार टैब">
      {TABS.map(t=><button key={t.id} type="button" data-testid={`eclipse-tab-${t.id}`}
        onClick={()=>setTab(t.id)} className={`shrink-0 rounded-full border px-3 py-2 text-xs font-bold ${tab===t.id?'bg-teal-700 text-white border-teal-700':'bg-white text-teal-800 border-teal-100'}`}>
        {t.label}</button>)}
    </nav>
    {(['upcoming','lunar','solar'] as Tab[]).includes(tab)&&<section className={`${card} print:hidden`}>
      <h3 className="font-bold text-teal-900 mb-3">{TABS.find(t=>t.id===tab)?.label}</h3>
      {!events.length?<p className="text-sm">स्थान और तिथि भरकर ग्रहण की वास्तविक गणना आरम्भ करें।</p>:
        <div className="grid gap-2 sm:grid-cols-2">{filtered.map(event=><button type="button" key={event.id}
          onClick={()=>setSelectedId(event.id)} className={`rounded-xl border text-left p-3 ${selected?.id===event.id?'border-teal-600 bg-teal-50':'border-slate-200 bg-white'}`}>
          <strong className="text-sm">{event.scope==='lunar-global'?'🌕 चंद्र':'🌑 सूर्य'} ग्रहण — {KIND[event.kind]}</strong>
          <p className="text-xs mt-1">परम (UTC): {event.peakUtc}</p>
          <p className="text-xs">स्थानीय: {event.peakLocal}</p>
          <p className="text-xs font-bold mt-1">{event.localVisible?'स्थानीय दृश्यता उपलब्ध':'स्थानीय ग्रहण दृश्य नहीं'}</p>
        </button>)}</div>}
    </section>}

    {tab==='classical'&&<section className={card}>
      <h3 className="font-bold text-teal-900 mb-2">शास्त्रीय स्रोत-स्थिति</h3>
      <p className="text-sm text-amber-800 mb-3">सूर्यसिद्धान्त और ग्रहलाघव के कुछ प्रमाणित चंद्रग्रहण-सूत्र अलग-अलग लागू हैं।
        पूर्ण पारम्परिक करण/पर्वकाल, ग्रहलाघव 7.6 का संशोधन और ग्रहणों की संपूर्ण शास्त्रीय स्वतंत्र समय-तुलना अभी शेष है।</p>
      <ClassicalFormulaPanel/>
      <div className="mt-3"><GrahalaghavaFormulaPanel/></div>
      <div className="mt-3"><SiddhantaIterativePanel event={selected?.scope==='lunar-global'?selected:events.find(x=>x.scope==='lunar-global')}/></div>
      <div className="grid grid-cols-2 gap-2 text-xs mb-4">{CLASSICAL_SOURCE_REGISTRY.map(item=><div key={item.text} className="bg-amber-50 border border-amber-100 rounded-lg p-2">
        {item.text}<br/><b>सूर्यसिद्धान्त: {item.suryaSiddhanta==='PARTIAL'?'आंशिक स्रोत-सत्यापित':'अप्रमाणित'}</b><br/>
        <span>ग्रहलाघव: {item.grahalaghava==='PARTIAL'?'आंशिक स्रोत-सत्यापित':'अप्रमाणित'}</span>{item.verse&&<small className="block">{item.verse}, {item.edition}</small>}
        {item.grahalaghavaVerse&&<small className="block">{item.grahalaghavaVerse}, {item.grahalaghavaEdition}</small>}</div>)}</div>
      <h4 className="font-bold text-sm mb-2">केवल सरलीकृत गणितीय उदाहरण (वास्तविक ग्रहण नहीं)</h4>
      <p className="text-xs">मानैक्यार्ध {n(synthetic.halfSumArcmin,3)} कला; मानान्तरार्ध {n(synthetic.halfDiffArcmin,3)} कला;</p>
      <p className="text-xs">बाहरी अर्धकाल {n(synthetic.outerOffsetMinutes)} मिनट; पूर्णता का अर्धकाल {n(synthetic.innerOffsetMinutes)} मिनट।</p>
      <ul className="mt-2 space-y-1 text-xs">{Object.entries(synthetic.contacts).map(([key,value])=><li key={key}>{key}: {value??'N/A'}</li>)}</ul>
      <p className="mt-2 text-xs text-amber-900">{synthetic.note}</p>
    </section>}

    {tab==='formulas'&&<section className={card}>
      <h3 className="font-bold text-teal-900 mb-2">जाँचयोग्य सूत्र एवं इकाइयाँ</h3>
      <ul className="text-sm space-y-2 list-disc pl-5">
        <li>चंद्र: सूर्य की विपरीत दिशा में Earth shadow axis, चंद्र vector और शंकु-त्रिज्याओं से दूरी (किमी/कला)।</li>
        <li>उम्ब्रा: Rₑ − Dₘ·(Rₛ − Rₑ)/Dₛ; पेनुम्ब्रा: Rₑ + Dₘ·(Rₛ + Rₑ)/Dₛ (किमी); shadow enlargement 1.02।</li>
        <li>चंद्र उम्ब्रल magnitude = (राशि-छाया त्रिज्या + चंद्र त्रिज्या − केंद्र दूरी)/(2 × चंद्र त्रिज्या)। यह obscuration % नहीं है।</li>
        <li>सूर्य: स्थानीय topocentric सूर्य-चंद्र केंद्रों की 3-D दिशा, पृथ्वी पर पर्यवेक्षक, angular radii; C1–C4 numerical contacts।</li>
        <li>समय: Julian Day(UT≈UTC), TT = UT + ΔT; IANA ऐतिहासिक क्षेत्र द्वारा स्थानीय समय।</li>
        <li>संपर्क: खगोलीय सायन जड़; केवल राशि/नक्षत्र में अयनांश बदलेगा, वास्तविक समय नहीं।</li>
      </ul>
      <p className="mt-3 text-xs text-amber-800">सूर्यसिद्धांत/ग्रहलाघव के अप्रमाणित मूल श्लोकों का उपयोग इनमें नहीं किया गया है।</p>
    </section>}

    {tab==='tests'&&<section className={card}>
      <h3 className="font-bold text-teal-900 mb-2">NASA प्रकाशित संदर्भ तुलना (50 वास्तविक ग्रहण)</h3>
      <div className="grid grid-cols-3 gap-2 text-center mb-3">
        <div className="rounded-lg bg-teal-50 p-2"><b>{nasaAudit.eventMatches}/50</b><p className="text-xs">तिथि/घटना मेल</p></div>
        <div className="rounded-lg bg-teal-50 p-2"><b>{nasaAudit.kindMatches}/50</b><p className="text-xs">प्रकार मेल</p></div>
        <div className="rounded-lg bg-amber-50 p-2"><b>{n(nasaAudit.maxAbsoluteDifferenceSeconds,3)}s</b><p className="text-xs">अधिकतम peak अंतर</p></div>
      </div>
      <p className="text-xs text-slate-600 mb-2">NASA TD/TT समय से तालिकाबद्ध ΔT घटाकर लगभग UT1 माना गया; दोनों पद्धतियों के shadow geometry और अधिकतम समय की परिभाषा अलग हो सकती है।</p>
      <div className="overflow-x-auto"><table className="text-xs min-w-[380px] w-full">
        <thead><tr className="bg-teal-50"><th>वर्ग</th><th>मात्रा</th><th>प्रकार मेल</th><th>अधिकतम अंतर</th></tr></thead>
        <tbody>{Object.entries(nasaAudit.byType).map(([key,x])=><tr key={key} className="border-t border-slate-100 text-center"><td>{key}</td><td>{x.total}</td><td>{x.matchingKind}</td><td>{n(x.maxAbsTimeSeconds,2)}s</td></tr>)}</tbody>
      </table></div>
      <p className="text-xs text-red-700 mt-2">अंतर: NASA 2014-04-29 के non-central annular को Astronomy Engine partial बताता है। इसे 50/50 पास नहीं दिखाया गया है।</p>
    </section>}

    {selected&&['modern','comparison','visibility','upcoming','lunar','solar'].includes(tab)&&<section className={`${card} space-y-3 print:shadow-none`}>
      <div className="flex flex-wrap justify-between gap-2 items-center">
        <div><h3 className="font-extrabold text-teal-900">गणना विवरण — {KIND[selected.kind]} {selected.scope==='lunar-global'?'चंद्रग्रहण':'सूर्यग्रहण'}</h3>
        <p className="text-xs text-slate-600">UTC: {selected.peakUtc} | {selected.timezoneId} | {selected.peakLocal}</p></div>
        
      </div>
      <div className="grid sm:grid-cols-3 gap-2 text-sm">
        <div className="rounded-xl bg-slate-50 p-3">ग्रहण magnitude: <b>{n(selected.scope==='lunar-global'?selected.umbralMagnitude:selected.solarMagnitude,4)}</b></div>
        <div className="rounded-xl bg-slate-50 p-3">Obscuration: <b>{selected.obscuration===null?'N/A':n(selected.obscuration*100,2)+'%'}</b></div>
        <div className="rounded-xl bg-slate-50 p-3">क्षितिज पर दृश्य समय: <b>{n(selected.localVisibilityMinutes)} मिनट</b></div>
      </div>
      <ContactTable event={selected}/>
      {tab==='modern'&&<div className="text-xs space-y-1 bg-slate-50 rounded-xl p-3">
        <p>सूर्य दूरी {n(selected.geometry.sunDistanceKm,0)} किमी, चंद्र दूरी {n(selected.geometry.moonDistanceKm,0)} किमी।</p>
        <p>सूर्य angular radius {n(selected.geometry.sunRadiusArcmin,3)}′, चंद्र {n(selected.geometry.moonRadiusArcmin,3)}′, केंद्र दूरी {n(selected.geometry.centerSeparationArcmin,3)}′।</p>
        <p>Umbra radius {n(selected.geometry.umbraRadiusArcmin,3)}′, Penumbra radius {n(selected.geometry.penumbraRadiusArcmin,3)}′; Danjon {n(selected.geometry.danjonFactor)}।</p>
      </div>}
      {(tab==='comparison')&&<div className="rounded-xl bg-teal-50 p-3 text-xs">
        {nasaRow?<p>NASA कैटलॉग {nasaRow.catalog} ({nasaRow.referenceKind}): Δ = {n(nasaRow.differenceSeconds,3)} सेकंड; प्रकार {nasaRow.matchedKind?'मेल':'अंतर'}।</p>:
          <p>इस ग्रहण के लिए शामिल NASA 50-परीक्षण नमूने में व्यक्तिगत समय-संदर्भ नहीं है।</p>}
      </div>}
      {tab==='visibility'&&<div className="space-y-2 rounded-xl bg-teal-50 p-3 text-xs">
        <p>स्थान: {selected.location.latitude}°, {selected.location.longitude}°; समय क्षेत्र: {selected.timezoneId}</p>
        <p>दृश्यता (क्षितिज से ऊपर): <b>{selected.localVisible?'हाँ':'नहीं'}</b>। यह मौसम/स्थल अवरोध का प्रमाण नहीं।</p>
        {panchang&&<><p>सूर्योदय {panchang.sunrise}, सूर्यास्त {panchang.sunset}।</p>
          <p>विक्रम संवत {panchang.samvat.vikramSamvat}, {panchang.samvat.masaPurnimanta} मास; {panchang.vara.hindiName}।</p>
          <p>पक्ष-तिथि {panchang.tithi.pakshaHindi} {panchang.tithi.hindiName}; नक्षत्र {panchang.nakshatra.hindiName}; योग {panchang.yoga.hindiName}; करण {panchang.karana.hindiName}।</p></>}
        {riseSet&&<p>समीपवर्ती खगोलीय चंद्रोदय {riseSet.moonrise?.local??'N/A'}, चंद्रास्त {riseSet.moonset?.local??'N/A'}; सूर्योदय {riseSet.sunrise?.local??'N/A'}, सूर्यास्त {riseSet.sunset?.local??'N/A'}।</p>}
      </div>}
      <details className="text-xs"><summary className="cursor-pointer font-semibold">प्रत्येक संपर्क पर सूर्य/चंद्र राशि-अंश-नक्षत्र</summary>
        {Object.values(selected.contacts).map(c=><div key={c.utc+'-'+c.key} className="border-t border-slate-100 mt-2 py-2 space-y-1">
          <b>{c.key} — {c.utc}</b>
          <p>सूर्य: सायन {n(c.coordinates.sunTropical,5)}°, निरयन {deg(c.coordinates.sunSidereal)}; {NAKS[c.coordinates.sunNakshatra]} चरण {c.coordinates.sunPada}।</p>
          <p>चंद्र: सायन {n(c.coordinates.moonTropical,5)}°, निरयन {deg(c.coordinates.moonSidereal)}; {NAKS[c.coordinates.moonNakshatra]} चरण {c.coordinates.moonPada}।</p>
          <p>True राहु {deg(c.coordinates.trueRahuSidereal)}; केतु {deg(c.coordinates.ketuSidereal)}; निकटतम पातांतर {n(c.coordinates.minNodeSeparationDegrees,4)}°; वास्तविक चंद्र अक्षांश {n(c.coordinates.moonEclipticLatitude,6)}°।</p>
        </div>)}</details>
      <p className="text-xs text-slate-500">गणना इंजन: {selected.engine}; स्रोत: {selected.source}; ΔT विवरण: {eclipseTimeModel(new Date(selected.peakUtc),selected.timezoneId).model}</p>
      <div className="rounded-xl bg-amber-50 p-2 text-xs text-amber-900"><ShieldAlert className="inline w-4 h-4 mr-1"/> {selected.limits.join(' ')}</div>
    </section>}
    <footer className="print:hidden text-xs text-slate-600 bg-teal-50 rounded-xl p-3 flex items-center gap-2"><CalendarDays className="w-4 h-4 shrink-0"/> सभी परिणाम ऑफलाइन खगोलीय गणना से निकलते हैं; सूतक आदि धार्मिक परंपराएँ स्वतंत्र स्रोत-जाँच के बाद ही जोड़ी जाएँगी।</footer>
  </div>;
};
