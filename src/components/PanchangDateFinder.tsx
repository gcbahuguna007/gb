/**
 * Four-mode independent Panchang date finder.
 * Every displayed date is calculated by the app's existing Daily Panchang engine
 * inside a dedicated offline Worker; missing inputs never become constraints.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CalendarSearch, MapPin, Search, X } from 'lucide-react';
import { FINDER_GROUP_PAGE_SIZE, mergeFinderResultChunks, type FinderCacheStats } from '../engine/panchangFinderPerformance.ts';
import type { CityLocation } from '../engine/citiesData.ts';
import {
  LUNAR_MONTH_OPTIONS, SOLAR_MONTH_OPTIONS, TITHI_OPTIONS, WEEKDAY_OPTIONS,
  parseEnglishDate, toHindiDigits, type FinderMode
} from '../engine/panchangDateFinderEngine.ts';
import {
  resolveSearchWindow, effectiveSearchCriteria, type PanchangDateSearchCriteria, type PanchangDateSearchResult
} from '../engine/panchangDateSearchEngine.ts';
import { FINDER_REGIONAL_RULE_HINDI } from '../engine/finderSolarTraditions.ts';
import {
  alternativeTithiBasisLabel, formatPanchangLocalInstant, groupPanchangSearchResults
} from '../engine/panchangDateResultPresentation.ts';

interface Props {
  city: CityLocation;
  currentCalendarYear: number;
  lunarMonthSystem: 'Purnimanta' | 'Amanta';
  onChangeLocation: () => void;
  onOpenDailyPanchang: (match: PanchangDateSearchResult) => void;
  onClose: () => void;
}

const TABS: { id: FinderMode; label: string }[] = [
  { id: 'gregorian', label: 'अंग्रेज़ी तारीख से पूरा पंचांग' },
  { id: 'solar', label: 'सौर प्रविष्टे/गते से अंग्रेज़ी तारीख' },
  { id: 'lunar', label: 'चंद्र मास, पक्ष और तिथि से अंग्रेज़ी तारीख' },
  { id: 'combined', label: 'अधूरी जानकारी से संयुक्त तारीख खोज' }
];

const initialCriteria = (): PanchangDateSearchCriteria => ({
  mode: 'gregorian', englishDate: '', vikramSamvat: '', vikramTradition: '', punjabiYearStart: '',
  solarMonth: '', sauraPravishte: '', solarConvention: '', solarDayNotation:'PravishteGate',
  lunarMonth: '', lunarConvention: '', lunarMonthKind: '',
  paksha: '', tithi: '', tithiBasis: 'sunrise', fixedLocalTime:'', weekday: '', yearFrom: '', yearTo: ''
});

const SelectField: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  testId?: string;
}> = ({ label, value, onChange, options, testId }) => (
  <label className="dp-finder-field">
    <span>{label}</span>
    <select data-testid={testId} value={value} onChange={e => onChange(e.target.value)}>
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </label>
);

const TextField: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  testId?: string;
  textKeyboard?: boolean;
}> = ({ label, value, onChange, placeholder, testId, textKeyboard }) => (
  <label className="dp-finder-field">
    <span>{label}</span>
    <input data-testid={testId} type="text" inputMode={textKeyboard ? "text" : "numeric"} autoComplete="off"
      value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}/>
  </label>
);

/** One actually calculated profile alternative, never an inferred canonical answer. */
const FinderResultVariant: React.FC<{
  item: PanchangDateSearchResult;
  onOpenDailyPanchang: (match:PanchangDateSearchResult)=>void;
}> = ({ item, onOpenDailyPanchang }) => {
  const zone = item.calendarProfile.timezoneId;
  const localStart = formatPanchangLocalInstant(item.tithiStartUtcMs, zone);
  const localEnd = formatPanchangLocalInstant(item.tithiEndUtcMs, zone);
  const localMoment = formatPanchangLocalInstant(item.tithiEvaluationUtcMs, zone);
  return (
    <section className="dp-finder-variant" data-testid={`finder-result-${item.isoDate}`}>
      <div className="dp-finder-variant-heading">
        <strong>{item.calendarProfile.vikramTradition} · {toHindiDigits(item.vikramSamvat)} संवत्</strong>
        <span>{FINDER_REGIONAL_RULE_HINDI[item.calendarProfile.sankrantiDayRule]}</span>
      </div>
      <p>चन्द्र मास: {item.lunarMonth} ({item.calendarProfile.lunarTradition === 'Amanta' ? 'अमान्त' : 'पूर्णिमान्त'}) · {item.paksha} {item.tithi}</p>
      <p>सौर: {item.solarMonth} · {toHindiDigits(item.sauraPravishte)} प्रविष्टे/गते · {toHindiDigits(item.sauraElapsedDays)} पूर्ण व्यतीत दिन</p>
      <p>स्थानीय तिथि प्रारम्भ: <strong>{localStart}</strong></p>
      <p>स्थानीय तिथि समाप्ति: <strong>{localEnd}</strong></p>
      <p>तिथि जाँच: {item.searchBasis === 'fixedTime'
        ? `निश्चित समय ${toHindiDigits(item.localSearchTime ?? '')} · ${localMoment}`
        : item.tithiAtSunrise ? 'सूर्योदय की तिथि' : 'सूर्योदय-दिवस में व्याप्त तिथि'} · सूर्योदय {item.sunrise}</p>
      <details className="dp-finder-proof">
        <summary>गणना प्रोफाइल, UTC और सभी मिलान देखें</summary>
        <p>UTC अवधि: {new Date(item.tithiStartUtcMs).toISOString()} से {new Date(item.tithiEndUtcMs).toISOString()}</p>
        <p>UTC जाँच क्षण: {new Date(item.tithiEvaluationUtcMs).toISOString()}</p>
        <p>अयनांश: {item.calendarProfile.ayanamsha} · स्थान: {item.calendarProfile.latitude}, {item.calendarProfile.longitude}</p>
        <p>समयक्षेत्र: {zone} · सूर्योदय परिभाषा: {item.calendarProfile.sunriseDefinition}</p>
        <p>सौर नियम: {FINDER_REGIONAL_RULE_HINDI[item.calendarProfile.sankrantiDayRule]} · चन्द्र पद्धति: {item.calendarProfile.lunarTradition}</p>
        <p>संवत् परंपरा: {item.calendarProfile.vikramTradition}
          {item.calendarProfile.vikramTradition === 'PunjabiDesiSolar' && ` (${item.calendarProfile.punjabiYearStart})`}</p>
        <p>संवत् नियम: {item.samvatRuleHindi}</p>
        <p>क्षेत्रीय सौर मास का प्रथम दिन: {toHindiDigits(item.solarFirstDayIsoDate)}</p>
        <p>संक्रांति प्रवेश (UTC): {new Date(item.sankrantiIngressUtcMs).toISOString()}</p>
        <p>गणना संस्करण: {item.calendarProfile.calculationVersion} · स्रोत: {item.calendarProfile.ephemerisSource}</p>
        {item.profileChoiceSource.map((note, i) => <p key={i}>प्रोफाइल स्पष्टीकरण: {note}</p>)}
        {item.matchDetails.length === 0 && <p>अज्ञात फ़ील्ड किसी खोज-प्रतिबंध का आधार नहीं बने।</p>}
        {item.matchDetails.map((detail,i) => <p key={`${detail.field}-${i}`}>
          मिलान — {detail.field}: दिया {detail.requested}; गणना {detail.calculated}
        </p>)}
        <p>{item.modelAccuracyNotice}</p>
      </details>
      <button type="button" onClick={() => onOpenDailyPanchang(item)}>पूरा दैनिक पंचांग देखें</button>
    </section>
  );
};

export const PanchangDateFinder: React.FC<Props> = ({
  city, lunarMonthSystem, onChangeLocation, onOpenDailyPanchang, onClose
}) => {
  const [criteria, setCriteria] = useState<PanchangDateSearchCriteria>(() => initialCriteria());
  const [items, setItems] = useState<PanchangDateSearchResult[]>([]);
  const [visibleGroups, setVisibleGroups] = useState(FINDER_GROUP_PAGE_SIZE);
  const [cacheStats, setCacheStats] = useState<{daily:FinderCacheStats;solar:FinderCacheStats}|null>(null);
  const dateGroups = useMemo(() => groupPanchangSearchResults(items), [items]);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(0);
  const [samples, setSamples] = useState<string[]>([]);
  const [noMatchReasons, setNoMatchReasons] = useState<string[]>([]);
  const [completed, setCompleted] = useState(false);
  const [progress, setProgress] = useState<{ processed: number; total: number } | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const locationKey = `${city.latitude}|${city.longitude}|${city.timezone}|${city.timezoneId}`;
  const previousLocation = useRef(locationKey);

  const stopWorker = () => {
    workerRef.current?.terminate();
    workerRef.current = null;
    setProgress(null);
  };
  useEffect(() => () => { workerRef.current?.terminate(); }, []);
  useEffect(() => {
    if (previousLocation.current === locationKey) return;
    previousLocation.current = locationKey;
    workerRef.current?.terminate();
    workerRef.current = null;
    setProgress(null);
    setItems([]);
    setVisibleGroups(FINDER_GROUP_PAGE_SIZE);
    setCacheStats(null);
    setCompleted(false);
    setError('स्थान/समयक्षेत्र बदला है। नई गणना के लिए दोबारा खोजें।');
    setUnavailable(0);
    setSamples([]);
    setNoMatchReasons([]);
  }, [locationKey]);

  const update = <K extends keyof PanchangDateSearchCriteria>(key: K, value: PanchangDateSearchCriteria[K]) => {
    stopWorker();
    setCriteria(prev => ({ ...prev, [key]: value }));
    setItems([]);
    setVisibleGroups(FINDER_GROUP_PAGE_SIZE);
    setCacheStats(null);
    setError(null);
    setCompleted(false);
    setUnavailable(0);
    setSamples([]);
    setNoMatchReasons([]);
  };

  const changeMode = (mode: FinderMode) => update('mode', mode);
  const search = (event: React.FormEvent) => {
    event.preventDefault();
    stopWorker();
    setItems([]);
    setVisibleGroups(FINDER_GROUP_PAGE_SIZE);
    setCacheStats(null);
    setCompleted(false);
    setUnavailable(0);
    setSamples([]);
    setNoMatchReasons([]);
    try {
      if (criteria.mode === 'gregorian') parseEnglishDate(criteria.englishDate);
      const scope = resolveSearchWindow(effectiveSearchCriteria(criteria));
      setProgress({ processed: 0, total: scope.totalDays });
      setError(null);
      if (typeof Worker === 'undefined') {
        throw new Error('इस उपकरण में ऑफलाइन खोज Worker उपलब्ध नहीं है; गणना शुरू नहीं की जा सकी।');
      }
      const worker = new Worker(new URL('../engine/panchangDateFinder.worker.ts', import.meta.url), { type: 'module' });
      workerRef.current = worker;
      worker.onmessage = (message: MessageEvent<
        | { type: 'progress'; processed: number; total: number; matchCount:number }
        | { type: 'chunk'; items: PanchangDateSearchResult[]; processed: number; total: number }
        | { type: 'done'; processed: number; total: number; matchCount:number;
            cacheStats:{daily:FinderCacheStats;solar:FinderCacheStats};
            unavailable: number; failureSamples: string[]; noMatchReasons: string[] }
        | { type: 'error'; message: string }
      >) => {
        if (workerRef.current !== worker) return;
        const response = message.data;
        if (response.type === 'progress') {
          setProgress({ processed: response.processed, total: response.total });
        } else if (response.type === 'chunk') {
          // Only verified matches arrive; all previous chunks remain available.
          setItems(previous => mergeFinderResultChunks(previous, response.items));
          setProgress({ processed: response.processed, total: response.total });
        } else if (response.type === 'done') {
          setCacheStats(response.cacheStats);
          setUnavailable(response.unavailable);
          setSamples(response.failureSamples);
          setNoMatchReasons(response.noMatchReasons);
          setCompleted(true);
          worker.terminate();
          workerRef.current = null;
          setProgress(null);
        } else if (response.type === 'error') {
          setError(response.message);
          worker.terminate();
          workerRef.current = null;
          setProgress(null);
        }
      };
      worker.onerror = () => {
        if (workerRef.current !== worker) return;
        setError('ऑफलाइन पंचांग गणना लोड नहीं हो सकी। कृपया ऐप की स्थानीय फाइलें जाँचें।');
        worker.terminate();
        workerRef.current = null;
        setProgress(null);
      };
      worker.postMessage({
        criteria, displayLunarConvention:lunarMonthSystem,
        latitude: city.latitude, longitude: city.longitude,
        timezone: city.timezone, timezoneId: city.timezoneId
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'गणना उपलब्ध नहीं है।');
      setProgress(null);
    }
  };

  const solarVisible = criteria.mode === 'solar' || criteria.mode === 'combined';
  const lunarVisible = criteria.mode === 'lunar' || criteria.mode === 'combined';
  const reverse = criteria.mode !== 'gregorian';
  const emptyWindowHint = criteria.vikramSamvat.trim()
    ? 'वर्ष सीमा खाली होने पर दर्ज विक्रम संवत् के आसपास के दो अंग्रेज़ी वर्षों में सत्यापित खोज की जाएगी।'
    : 'संवत् और अंग्रेज़ी वर्ष दोनों अज्ञात हों तो वर्ष-सीमा दर्ज करें; अनुमान से वर्तमान वर्ष नहीं चुना जाएगा।';

  return (
    <section data-testid="panchang-date-finder-screen" className="dp-finder" aria-label="पंचांग तारीख खोजक">
      <header className="dp-finder-header">
        <button type="button" onClick={() => { stopWorker(); onClose(); }}
          className="dp-finder-icon" aria-label="मासिक पंचांग पर वापस जाएँ"><ArrowLeft size={21}/></button>
        <div className="min-w-0 flex-1">
          <h2>पंचांग तारीख खोजक</h2>
          <p>मौजूदा खगोलीय गणना से अंग्रेज़ी तारीख खोजें</p>
        </div>
        <CalendarSearch size={25} aria-hidden="true"/>
      </header>

      <div role="tablist" aria-label="खोजक की चार विधियाँ" className="dp-finder-tabs">
        {TABS.map((tab, index) => (
          <button key={tab.id} type="button" role="tab" id={`finder-tab-${tab.id}`}
            aria-controls="finder-panel" aria-selected={criteria.mode === tab.id}
            data-testid={`finder-tab-${tab.id}`}
            className="dp-finder-tab" onClick={() => changeMode(tab.id)}>
            <span className="dp-finder-tab-number">{toHindiDigits(index + 1)}</span>{tab.label}
          </button>
        ))}
      </div>

      <form id="finder-panel" role="tabpanel" aria-labelledby={`finder-tab-${criteria.mode}`}
        className="dp-finder-form" onSubmit={search}>
        <div className="dp-finder-section">
          <h3>स्थान और समयक्षेत्र</h3>
          <p className="dp-finder-note">गणना प्रोफाइल: लाहिड़ी अयनांश · दैनिक पंचांग का मानक सूर्योदय (ऊपरी किनारा) · स्थानीय astronomy-engine · संस्करण finder-calculation-1.1.0। यह Swiss/JPL सत्यापित Ephemeris नहीं है।</p>
          <button type="button" data-testid="finder-location-selector" className="dp-finder-location"
            onClick={() => { stopWorker(); onChangeLocation(); }}>
            <MapPin size={18} aria-hidden="true"/>
            <span>{city.hindiName} · {city.timezoneId} (UTC {city.timezone >= 0 ? '+' : ''}{toHindiDigits(city.timezone)})</span>
            <span>बदलें</span>
          </button>
        </div>

        {criteria.mode === 'gregorian' && (
          <div className="dp-finder-section">
            <h3>अंग्रेज़ी तारीख</h3>
            <TextField label="अंग्रेज़ी दिनांक (DD/MM/YYYY)" testId="finder-english-date"
              value={criteria.englishDate} onChange={v => update('englishDate', v)} placeholder="२१/११/२०२६" />
            <p className="dp-finder-note">हिंदी और अंग्रेज़ी दोनों अंक लिख सकते हैं। पूरी जानकारी मौजूदा दैनिक पंचांग स्क्रीन पर खुलेगी।</p>
          </div>
        )}

        {reverse && (
          <div className="dp-finder-section">
            <h3>विक्रम संवत् — वैकल्पिक</h3>
            <div className="dp-finder-grid">
              <TextField label="विक्रम संवत् (ज्ञात हो तो)" value={criteria.vikramSamvat}
                onChange={v => update('vikramSamvat', v)} placeholder="२०८३"/>
              <SelectField label="विक्रम संवत् परम्परा" value={criteria.vikramTradition}
                onChange={v => update('vikramTradition', v as PanchangDateSearchCriteria['vikramTradition'])}
                options={[{value:'',label:'अज्ञात — सभी संवत् परंपराएँ जाँचें'},
                          { value:'Chaitradi', label:'चैत्रादि (उत्तर भारत)' },
                          { value:'GujaratiKartikadi', label:'कार्तिकादि (गुजरात)' },
                          { value:'PunjabiDesiSolar', label:'पंजाबी देसी सौर संवत् (संगरांद)' }]}/>
              {criteria.vikramTradition === 'PunjabiDesiSolar' && (
                <SelectField label="पंजाबी सौर वर्षारम्भ परम्परा" value={criteria.punjabiYearStart ?? ''}
                  onChange={v => update('punjabiYearStart', v as PanchangDateSearchCriteria['punjabiYearStart'])}
                  options={[{value:'',label:'अज्ञात — दोनों वर्षारम्भ जाँचें'},
                            {value:'Chet',label:'चेत संगरांद — मीन सौर प्रवेश'},
                            {value:'Vaisakh',label:'बैसाख संगरांद — मेष सौर प्रवेश'}]}/>
              )}
            </div>
          </div>
        )}

        {solarVisible && (
          <div className="dp-finder-section">
            <h3>सौर मास एवं प्रविष्टे/गते</h3>
            <div className="dp-finder-grid">
              <SelectField label="सौर मास (चन्द्र मास से अलग)" value={criteria.solarMonth}
                testId="finder-solar-month"
                onChange={v => update('solarMonth', v)}
                options={[{value:'',label:'अज्ञात — कोई प्रतिबंध नहीं'}, ...SOLAR_MONTH_OPTIONS.map((label, i) => ({ value: String(i), label }))]}/>
              <TextField label={criteria.solarDayNotation==='ElapsedDays'?'पूर्ण व्यतीत सौर दिन (०–३१)':'सौर प्रविष्टे/गते (१–३२)'} value={criteria.sauraPravishte}
                testId="finder-solar-day" onChange={v => update('sauraPravishte', v)} placeholder="उदा. ७"/>
            </div>
            <SelectField label="सौर दिन की अंकन-पद्धति" value={criteria.solarDayNotation??'PravishteGate'}
              onChange={v => update('solarDayNotation',v as PanchangDateSearchCriteria['solarDayNotation'])}
              options={[{value:'PravishteGate',label:'प्रविष्टे/गते — मास का क्रमांक (प्रथम दिन = १)'},
                        {value:'ElapsedDays',label:'व्यतीत सौर दिन — बीते पूर्ण दिन (प्रथम दिन = ०)'}]}/>
            <p className="dp-finder-note">प्रविष्टे और गते कई पंचांगों में समानार्थी हैं। व्यतीत दिन अलग अंकगणितीय विकल्प है; इसे किसी प्रादेशिक "गते" परंपरा के समान नहीं माना गया है।</p>
            <SelectField label="क्षेत्रीय सौर दिन-निर्णय" value={criteria.solarConvention}
              onChange={v => update('solarConvention', v as PanchangDateSearchCriteria['solarConvention'])}
              options={[{value:'',label:'अज्ञात — सभी क्षेत्रीय नियम जाँचें'},
                        {value:'NorthIndiaPravishte',label:'उत्तर भारतीय — सूर्यास्त'},
                        {value:'OdiaSunrise',label:'ओड़िया — सूर्योदय'},
                        {value:'TamilSunset',label:'तमिल — सूर्यास्त नियम'},
                        {value:'TamilAparahna',label:'केरल/मलयालम — ३/५ दिनमान अपराह्ण मॉडल'},
                        {value:'BengalMidnight',label:'बंगाल/असम — अर्धरात्रि मॉडल (स्वतंत्र पुष्टि शेष)'}]}/>
            <p className="dp-finder-note">ये सौर दिन-निर्णय के गणितीय मॉडल हैं; तमिल, मलयालम, ओड़िया, बंगाली तथा अन्य क्षेत्रों के पर्व/नववर्ष का प्रामाणिक स्थानीय निर्णय अलग हो सकता है।</p>
          </div>
        )}

        {lunarVisible && (
          <div className="dp-finder-section">
            <h3>चन्द्र मास, पक्ष और तिथि</h3>
            <div className="dp-finder-grid">
              <SelectField label="चन्द्र मास" value={criteria.lunarMonth} testId="finder-lunar-month"
                onChange={v => update('lunarMonth', v)}
                options={[{value:'',label:'अज्ञात — कोई प्रतिबंध नहीं'}, ...LUNAR_MONTH_OPTIONS.map(m => ({ value:m, label:m }))]}/>
              <SelectField label="चन्द्र मास पद्धति" value={criteria.lunarConvention}
                onChange={v => update('lunarConvention', v as PanchangDateSearchCriteria['lunarConvention'])}
                options={[{value:'',label:'अज्ञात — अमान्त और पूर्णिमान्त दोनों जाँचें'},
                          {value:'Purnimanta',label:'पूर्णिमान्त'}, {value:'Amanta',label:'अमान्त'}]}/>
              <SelectField label="मास का प्रकार (वैकल्पिक)" value={criteria.lunarMonthKind}
                onChange={v => update('lunarMonthKind', v as PanchangDateSearchCriteria['lunarMonthKind'])}
                options={[{value:'',label:'अज्ञात — सभी'}, {value:'normal',label:'साधारण मास'},
                          {value:'adhika',label:'अधिक मास'}, {value:'kshaya',label:'क्षय मास'}]}/>
              <SelectField label="पक्ष" value={criteria.paksha}
                onChange={v => update('paksha', v as PanchangDateSearchCriteria['paksha'])}
                options={[{value:'',label:'अज्ञात — कोई प्रतिबंध नहीं'},
                          {value:'Shukla',label:'शुक्ल'}, {value:'Krishna',label:'कृष्ण'}]}/>
              <SelectField label="तिथि (संबंधित पक्ष की)" value={criteria.tithi} testId="finder-tithi"
                onChange={v => update('tithi', v)}
                options={[{value:'',label:'अज्ञात — कोई प्रतिबंध नहीं'},
                          ...TITHI_OPTIONS.map((t,i) => ({value:String(i+1), label:`${toHindiDigits(i+1)} — ${t}`}))]}/>
            </div>
          </div>
        )}

        <div className="dp-finder-section">
          <h3>तिथि खोज का समय आधार</h3>
            <SelectField label="तिथि के मिलान का नियम" testId="finder-tithi-basis"
              value={criteria.tithiBasis ?? 'sunrise'}
              onChange={v => update('tithiBasis', v as PanchangDateSearchCriteria['tithiBasis'])}
              options={[{value:'sunrise',label:'केवल सूर्योदय की तिथि (उदया)'},
                        {value:'sunriseDay',label:'सूर्योदय से अगले सूर्योदय तक व्याप्त तिथि'},
                        {value:'fixedTime',label:'निश्चित स्थानीय समय की तिथि'}]}/>
            {criteria.tithiBasis === 'fixedTime' && <TextField
              label="निश्चित स्थानीय समय (HH:mm)" testId="finder-fixed-time"
              value={criteria.fixedLocalTime} onChange={v => update('fixedLocalTime',v)}
              placeholder="१४:३०" textKeyboard/>}
            <p className="dp-finder-note">निश्चित समय पर तिथि को स्थानीय IANA समयक्षेत्र से UTC में बदला जाता है; DST में अनुपस्थित समय के लिए कोई परिणाम नहीं बनाया जाता। व्याप्ति विकल्प केवल निर्दिष्ट तिथि पर लागू है। इसमें दिन में प्रवेश करने वाली या क्षय तिथि भी उसके वास्तविक संक्रमण से जाँची जाती है। चन्द्र मास बदलने पर प्रवेश क्षण का मास अलग से सत्यापित होगा। यह व्रत-पर्व का निर्णय नहीं है।</p>
        </div>

        {reverse && (
          <div className="dp-finder-section">
            <h3>वार और अंग्रेज़ी वर्ष सीमा</h3>
            <div className="dp-finder-grid">
              <SelectField label="वार (वैकल्पिक)" value={criteria.weekday}
                onChange={v => update('weekday', v)}
                options={[{value:'',label:'अज्ञात — कोई प्रतिबंध नहीं'},
                          ...WEEKDAY_OPTIONS.map((v,i) => ({value:String(i),label:v}))]}/>
              <TextField label="आरम्भ वर्ष (वैकल्पिक)" value={criteria.yearFrom}
                onChange={v => update('yearFrom', v)} placeholder="२०२६"/>
              <TextField label="अन्तिम वर्ष (वैकल्पिक)" value={criteria.yearTo}
                onChange={v => update('yearTo', v)} placeholder="२०२७"/>
            </div>
            <p className="dp-finder-note">{emptyWindowHint} अधिकतम दो लगातार अंग्रेज़ी वर्ष एक खोज में। सभी खाली विवरण अज्ञात हैं।</p>
          </div>
        )}

        <div className="dp-finder-actions">
          <button type="submit" data-testid="finder-search" className="dp-finder-submit" disabled={progress !== null}>
            <Search size={18} aria-hidden="true"/>{criteria.mode === 'gregorian' ? 'पंचांग निकालें' : 'अंग्रेज़ी तारीख खोजें'}
          </button>
          {progress && <button type="button" className="dp-finder-cancel" onClick={() => { stopWorker(); setError('खोज रोक दी गई है। अब तक मिले परिणाम सही गणना पर आधारित हैं, लेकिन पूरी वर्ष-सीमा की खोज नहीं हुई है।'); }}>
            <X size={16}/>रोकें
          </button>}
        </div>
      </form>

      <div data-testid="finder-results" className="dp-finder-results" aria-live="polite">
        {progress && <p role="status" className="dp-finder-status">
          ऑफलाइन गणना: {toHindiDigits(progress.processed)} / {toHindiDigits(progress.total)} दिन जाँचे जा रहे हैं…
        </p>}
        {error && <p role="alert" className="dp-finder-error">{error}</p>}
        {(completed || items.length > 0) && (
          <>
            <h3 data-testid="finder-group-count">{completed ? 'मिलती अंग्रेज़ी तारीखें' : 'अब तक मिली अंग्रेज़ी तारीखें (खोज जारी / आंशिक)'}: {toHindiDigits(dateGroups.length)} · कुल गणना-मिलान: {toHindiDigits(items.length)}</h3>
            {!completed && <p className="dp-finder-note" role="status">ये केवल अब तक जाँची गई तारीखों के परिणाम हैं; पूरी सीमा की खोज समाप्त नहीं हुई है।</p>}
            {completed && dateGroups.length === 0 && <div className="dp-finder-no-match" role="status" data-testid="finder-no-match">
              <p className="dp-finder-note">{unavailable > 0
                ? 'खोज आंशिक है: कुछ दिनों का आवश्यक खगोलीय प्रमाण उपलब्ध नहीं था। इसे निश्चित रूप से कोई मेल नहीं कहना उचित नहीं है।'
                : 'चुनी गई वर्ष-सीमा में सभी दी हुई शर्तों का एक साथ मेल नहीं मिला।'}</p>
              {noMatchReasons.map((reason,i) => <p key={i} className="dp-finder-note">{reason}</p>)}
              {criteria.mode !== 'gregorian' && (criteria.mode === 'lunar' || criteria.mode === 'combined') &&
                (criteria.tithi.trim() || criteria.paksha || criteria.lunarMonth.trim()) &&
                alternativeTithiBasisLabel(criteria.tithiBasis) && (
                <button type="button" className="dp-finder-alternative" data-testid="finder-alternative-basis"
                  onClick={() => update('tithiBasis', criteria.tithiBasis === 'sunrise' ? 'sunriseDay' : 'fixedTime')}>
                  {alternativeTithiBasisLabel(criteria.tithiBasis)}
                </button>
              )}
              <p className="dp-finder-note">विकल्प बदलने से खोज अपने-आप नहीं चलेगी। नई पद्धति चुनकर पुनः खोजें; पहले बताए नियम चुपचाप नहीं बदलेंगे।</p>
            </div>}
            {completed && unavailable > 0 && <p role="status" className="dp-finder-error">
              {toHindiDigits(unavailable)} दिनों की पूरी गणना उपलब्ध नहीं हुई। प्राप्त परिणाम आंशिक हो सकते हैं। {samples[0] || ''}
            </p>}
            <div className="dp-finder-result-list">
              {dateGroups.slice(0, visibleGroups).map(group => (
                <article key={group.isoDate} className="dp-finder-result dp-finder-date-group"
                  data-testid={`finder-date-${group.isoDate}`}>
                  <div className="dp-finder-result-title">
                    <strong>{toHindiDigits(group.isoDate.split('-').reverse().join('/'))} · {group.weekday}</strong>
                    <span>{toHindiDigits(group.matches.length)} अलग गणना-मिलान</span>
                  </div>
                  {group.matches.length === 1 ? (
                    <FinderResultVariant item={group.matches[0]} onOpenDailyPanchang={onOpenDailyPanchang}/>
                  ) : (
                    <details className="dp-finder-group-details">
                      <summary>{toHindiDigits(group.matches.length)} परंपराओं/तिथि-मिलानों का विवरण खोलें</summary>
                      {group.matches.map(item => <FinderResultVariant key={item.id} item={item}
                        onOpenDailyPanchang={onOpenDailyPanchang}/>)}
                    </details>
                  )}
                </article>
              ))}
            </div>
            {visibleGroups < dateGroups.length && <button type="button" className="dp-finder-show-more"
              data-testid="finder-show-more" onClick={() => setVisibleGroups(n => n + FINDER_GROUP_PAGE_SIZE)}>
              और {toHindiDigits(Math.min(FINDER_GROUP_PAGE_SIZE, dateGroups.length - visibleGroups))} तारीखें दिखाएँ
            </button>}
            {completed && cacheStats && <details className="dp-finder-proof">
              <summary>खोज के स्थानीय कैश व गणना आँकड़े</summary>
              <p>दैनिक गणना कैश: {toHindiDigits(cacheStats.daily.hits)} बार पुनः उपयोग, {toHindiDigits(cacheStats.daily.misses)} नई गणनाएँ।</p>
              <p>सौर गणना कैश: {toHindiDigits(cacheStats.solar.hits)} बार पुनः उपयोग, {toHindiDigits(cacheStats.solar.misses)} नई गणनाएँ।</p>
              <p>यह कैश केवल इस खोज की Worker मेमोरी में था; अलग स्थान या प्रोफाइल की अगली खोज में उपयोग नहीं होगा।</p>
            </details>}
          </>
        )}
      </div>
      <p className="dp-finder-footnote">नियम: चुनी गई उदया/व्याप्ति तिथि, स्थानीय खगोलीय गणना, सौर-चन्द्र परंपराएँ और IANA समयक्षेत्र। संक्रांति प्रवेश का क्षण और पर्व-पालन की तारीख अलग हो सकती हैं। कोई तारीख अनुमान से नहीं बनाई जाती।</p>
    </section>
  );
};
