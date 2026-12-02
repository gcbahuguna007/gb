/**
 * PanchangDateSearchEngine — constraint-based, read-only search over observed
 * astronomical calendar days. Empty user fields remain UNKNOWN; calculation
 * profiles are explicit provenance and NEVER become inferred user constraints.
 * This engine does not import natal/dasha/PDF/cloud code.
 */
import type { PanchangInfo } from './astronomy.ts';
import { chosenSolarDayValue, type FinderSolarConvention, type FinderSolarDayNotation } from './finderSolarTraditions.ts';
import type { CalendarProfile, CalendarVikramTradition, LunarMonthConvention, PunjabiSolarYearStart } from './calendarProfile.ts';
import type { SolarCalendarDay } from './solarCalendarEngine.ts';
import type { LunarCalendarDay, LunarEphemerisAdapter, LunarTithiInterval } from './lunarCalendarEngine.ts';
import type { SamvatResolution } from './samvatResolver.ts';
import {
  parseEnglishDate, SOLAR_MONTH_OPTIONS, LUNAR_MONTH_OPTIONS,
  toAsciiDigits, toHindiDigits, type FinderCriteria, type FinderWindow
} from './panchangDateFinderEngine.ts';
import { TITHI_HINDI, tithiNumberFromElongation } from './lunarCalendarEngine.ts';

export type SearchTithiBasis = 'sunrise' | 'sunriseDay' | 'fixedTime';
export interface PanchangDateSearchCriteria extends Omit<FinderCriteria,
  'vikramTradition' | 'solarConvention' | 'lunarConvention' | 'punjabiYearStart' | 'tithiBasis'> {
  /** Empty means UNKNOWN, never implicitly Chaitradi. */
  vikramTradition: CalendarVikramTradition | '';
  /** Empty means UNKNOWN, never implicitly North Indian. */
  solarConvention: FinderSolarConvention | '';
  /** Explicit notation; never equate elapsed count with traditional गते. */
  solarDayNotation?: FinderSolarDayNotation;
  /** Empty means UNKNOWN, never implicitly Purnimanta. */
  lunarConvention: LunarMonthConvention | '';
  /** Empty means UNKNOWN; both year-start traditions must be considered if needed. */
  punjabiYearStart?: PunjabiSolarYearStart | '';
  tithiBasis: SearchTithiBasis;
  /** User-supplied wall-clock HH:mm (Hindi/Latin digits), required only for fixedTime. */
  fixedLocalTime: string;
}

export interface SearchProfileChoice {
  solarConvention: FinderSolarConvention;
  lunarConvention: LunarMonthConvention;
  vikramTradition: CalendarVikramTradition;
  punjabiYearStart: PunjabiSolarYearStart;
  /** These describe computation choices, NOT constraints supplied by the user. */
  displayOnlyChoices: string[];
}
export interface SearchMatchDetail {
  field: string;
  requested: string;
  calculated: string;
}
export interface SearchMismatch { field: string; reason: string; }
export interface SearchTithi {
  number: number;
  startUtcMs: number;
  endUtcMs: number;
  atSunrise: boolean;
  amantaMonth: string;
  purnimantaMonth: string;
  isAdhikaMonth: boolean;
  isKshayaMonth: boolean;
  evaluationUtcMs: number;
}
export interface PanchangDateSearchResult {
  id: string;
  isoDate: string;
  weekday: string;
  sunrise: string;
  tithi: string;
  paksha: string;
  lunarMonth: string;
  solarMonth: string;
  sauraPravishte: number;
  sauraElapsedDays: number;
  solarDayNotation: FinderSolarDayNotation;
  vikramSamvat: number;
  tithiStartUtcMs: number;
  tithiEndUtcMs: number;
  tithiEvaluationUtcMs: number;
  tithiAtSunrise: boolean;
  searchBasis: SearchTithiBasis;
  /** Full calendar profile used to calculate the displayed date. */
  calendarProfile: CalendarProfile;
  profileChoiceSource: string[];
  matchDetails: SearchMatchDetail[];
  localSearchTime: string | null;
  samvatRuleHindi: string;
  solarFirstDayIsoDate: string;
  sankrantiIngressUtcMs: number;
  modelAccuracyNotice: string;
}
export interface SearchDecision {
  results: PanchangDateSearchResult[];
  mismatches: SearchMismatch[];
}

export function parseSearchNumber(raw: string, label: string, min: number, max: number): number | null {
  const normalized = toAsciiDigits((raw ?? '').trim());
  if (!normalized) return null;
  if (!/^\d+$/.test(normalized)) throw new Error(`${label}: केवल पूर्ण संख्या भरें।`);
  const n = Number(normalized);
  if (!Number.isSafeInteger(n) || n < min || n > max) {
    throw new Error(`${label}: ${toHindiDigits(min)}–${toHindiDigits(max)} तक मान्य है।`);
  }
  return n;
}

function active<T>(value: T | '' | undefined): value is T {
  return value !== '' && value !== undefined && value !== null;
}

/** Hidden fields of another mode are not known inputs in the active mode. */
export function effectiveSearchCriteria(c:PanchangDateSearchCriteria):PanchangDateSearchCriteria {
  if(c.mode==='gregorian') return {...c, vikramSamvat:'',vikramTradition:'',punjabiYearStart:'',
    solarMonth:'',sauraPravishte:'',solarConvention:'',solarDayNotation:'PravishteGate',lunarMonth:'',lunarConvention:'',
    lunarMonthKind:'',paksha:'',tithi:'',weekday:'',yearFrom:'',yearTo:''};
  if(c.mode==='solar') return {...c,lunarMonth:'',lunarMonthKind:'',lunarConvention:'',paksha:'',tithi:''};
  if(c.mode==='lunar') return {...c,solarMonth:'',sauraPravishte:'',solarConvention:'',solarDayNotation:'PravishteGate'};
  return {...c};
}

/** No silent current-year fallback: require an actual civil range or VS constraint. */
export function resolveSearchWindow(c: PanchangDateSearchCriteria): FinderWindow {
  if (c.mode === 'gregorian') {
    const singleDate = parseEnglishDate(c.englishDate);
    const year = Number(singleDate.slice(0, 4));
    return { startYear: year, endYear: year, singleDate, totalDays: 1 };
  }
  if (!['solar','lunar','combined'].includes(c.mode)) throw new Error('खोज पद्धति अमान्य है।');
  const samvat = parseSearchNumber(c.vikramSamvat, 'विक्रम संवत्', 1850, 2200);
  const solar = parseSearchNumber(c.solarMonth, 'सौर मास', 0, 11);
  const notation=c.solarDayNotation??'PravishteGate';
  if (!['PravishteGate','ElapsedDays'].includes(notation)) throw new Error('सौर दिन गणना-पद्धति अमान्य है।');
  const pravishte = parseSearchNumber(c.sauraPravishte, notation==='ElapsedDays'?'व्यतीत सौर दिन':'प्रविष्टे/गते',
    notation==='ElapsedDays'?0:1, notation==='ElapsedDays'?31:32);
  const lunar = c.lunarMonth;
  const tithi = parseSearchNumber(c.tithi, 'तिथि', 1, 15);
  const weekday = parseSearchNumber(c.weekday, 'वार', 0, 6);
  if (lunar && !LUNAR_MONTH_OPTIONS.includes(lunar as typeof LUNAR_MONTH_OPTIONS[number])) throw new Error('चन्द्र मास अमान्य है।');
  if (solar !== null && !SOLAR_MONTH_OPTIONS[solar]) throw new Error('सौर मास अमान्य है।');
  if (c.lunarMonthKind && !['normal','adhika','kshaya'].includes(c.lunarMonthKind)) throw new Error('चन्द्र मास प्रकार अमान्य है।');
  if (c.paksha && !['Shukla','Krishna'].includes(c.paksha)) throw new Error('पक्ष अमान्य है।');
  if (!['sunrise','sunriseDay','fixedTime'].includes(c.tithiBasis)) throw new Error('तिथि जाँच पद्धति अमान्य है।');
  if (c.tithiBasis === 'fixedTime') parseLocalClockTime(c.fixedLocalTime);
  if (c.mode === 'solar' && solar === null && pravishte === null && samvat === null && weekday === null) {
    throw new Error('सौर खोज में कम-से-कम एक ज्ञात विवरण भरें।');
  }
  if (c.mode === 'lunar' && !lunar && !c.paksha && tithi === null && !c.lunarMonthKind && samvat === null && weekday === null) {
    throw new Error('चन्द्र खोज में कम-से-कम एक ज्ञात विवरण भरें।');
  }
  if (c.mode === 'combined' && solar === null && pravishte === null && !lunar &&
      !c.paksha && tithi === null && !c.lunarMonthKind && samvat === null && weekday === null) {
    throw new Error('संयुक्त खोज में कम-से-कम एक ज्ञात पंचांग जानकारी भरें।');
  }
  const from = parseSearchNumber(c.yearFrom, 'आरम्भ वर्ष', 1900, 2100);
  const to = parseSearchNumber(c.yearTo, 'अन्तिम वर्ष', 1900, 2100);
  if ((from === null) !== (to === null)) throw new Error('अंग्रेज़ी वर्ष सीमा में आरम्भ और अन्त दोनों भरें।');
  if (samvat === null && from === null) {
    throw new Error('वर्ष या संवत् अज्ञात होने पर अनुमान नहीं लगाया जाएगा। कृपया अंग्रेज़ी वर्ष-सीमा भरें।');
  }
  // VS year overlaps two civil years for all three currently modeled traditions.
  // Window is a SEARCH HORIZON, not an inferred Gregorian answer.
  const startYear = from ?? (samvat! - 57);
  const endYear = to ?? (samvat! - 56);
  if (startYear < 1900 || endYear > 2100 || endYear < startYear || endYear - startYear > 1) {
    throw new Error('खोज सीमा १९००–२१०० में अधिकतम दो लगातार अंग्रेज़ी वर्ष रखें।');
  }
  const totalDays = (Date.UTC(endYear+1,0,1)-Date.UTC(startYear,0,1))/86400000;
  return { startYear, endYear, totalDays };
}

export function parseLocalClockTime(raw: string): {hour:number; minute:number; normalized:string} {
  const clean = toAsciiDigits((raw ?? '').trim());
  const hit = /^(\d{1,2}):(\d{2})$/.exec(clean);
  if (!hit || +hit[1] > 23 || +hit[2] > 59) {
    throw new Error('निश्चित स्थानीय समय HH:mm में दें (जैसे १४:३०)।');
  }
  return {hour:+hit[1],minute:+hit[2],normalized:`${hit[1].padStart(2,'0')}:${hit[2]}`};
}

const zoneFormatters = new Map<string, Intl.DateTimeFormat>();
function getZoneFormatter(zone: string): Intl.DateTimeFormat {
  let f=zoneFormatters.get(zone);
  if (!f) {
    f=new Intl.DateTimeFormat('en-GB',{
      timeZone:zone, year:'numeric',month:'2-digit',day:'2-digit',
      hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
    });
    zoneFormatters.set(zone,f);
  }
  return f;
}
function zoneParts(utcMs: number, zone:string): Record<string,number> {
  const result: Record<string,number>={};
  for (const part of getZoneFormatter(zone).formatToParts(new Date(utcMs))) {
    if (['year','month','day','hour','minute','second'].includes(part.type)) result[part.type]=Number(part.value);
  }
  return result;
}
/**
 * Exact IANA civil HH:mm resolver. DST spring gaps -> no instants; autumn fold
 * -> two UTC instants. No silently guessed fixed UTC offset.
 */
export function resolveCivilTimeInstants(isoDate: string, time: string, timezoneId: string): number[] {
  const date=parseEnglishDate(isoDate);
  const {hour,minute}=parseLocalClockTime(time);
  const [year,month,day]=date.split('-').map(Number);
  const nominal=Date.UTC(year,month-1,day,hour,minute);
  const instants=new Set<number>();
  // Collect distinct UTC offsets around the civil date; unusual half-hour DST
  // and historic offsets are handled via actual Intl zone data.
  for (const delta of [-48,-36,-24,-12,0,12,24,36,48]) {
    const anchor=nominal+delta*3600000;
    const v=zoneParts(anchor,timezoneId);
    const wallMs=Date.UTC(v.year,v.month-1,v.day,v.hour,v.minute,v.second);
    const offset=wallMs-anchor;
    const instant=nominal-offset;
    const actual=zoneParts(instant,timezoneId);
    if (actual.year===year && actual.month===month && actual.day===day &&
        actual.hour===hour && actual.minute===minute) instants.add(instant);
  }
  return [...instants].sort((a,b)=>a-b);
}

const SOLAR_RULES: FinderSolarConvention[]=['NorthIndiaPravishte','OdiaSunrise','TamilSunset','TamilAparahna','BengalMidnight'];
const LUNAR_RULES: LunarMonthConvention[]=['Purnimanta','Amanta'];
/** A blank tradition is a wildcard only when matching that field. */
export function enumerateSearchProfiles(
  c:PanchangDateSearchCriteria,
  displayLunarConvention:LunarMonthConvention='Purnimanta'
): SearchProfileChoice[] {
  const hasSolarConstraint=Boolean(c.solarMonth.trim() || c.sauraPravishte.trim());
  const hasLunarConstraint=Boolean(c.lunarMonth || c.lunarMonthKind);
  const hasSamvatConstraint=Boolean(c.vikramSamvat.trim());
  const solars: FinderSolarConvention[]=active(c.solarConvention)
    ? [c.solarConvention] : hasSolarConstraint ? SOLAR_RULES : ['NorthIndiaPravishte'];
  const lunars: LunarMonthConvention[]=active(c.lunarConvention)
    ? [c.lunarConvention] : hasLunarConstraint ? LUNAR_RULES : [displayLunarConvention];
  const samvats: Array<{v:CalendarVikramTradition;p:PunjabiSolarYearStart}>=[];
  if (active(c.vikramTradition)) {
    if (c.vikramTradition==='PunjabiDesiSolar') {
      for (const p of active(c.punjabiYearStart)?[c.punjabiYearStart]:['Chet','Vaisakh'] as PunjabiSolarYearStart[])
        samvats.push({v:'PunjabiDesiSolar',p});
    } else samvats.push({v:c.vikramTradition,p:'Chet'});
  } else if (hasSamvatConstraint) {
    samvats.push({v:'Chaitradi',p:'Chet'},{v:'GujaratiKartikadi',p:'Chet'});
    for (const p of ['Chet','Vaisakh'] as PunjabiSolarYearStart[]) samvats.push({v:'PunjabiDesiSolar',p});
  } else samvats.push({v:'Chaitradi',p:'Chet'});
  const result:SearchProfileChoice[]=[];
  for (const s of solars) for (const l of lunars) for (const v of samvats) {
    const displayOnlyChoices:string[]=[];
    if (!active(c.solarConvention) && !hasSolarConstraint) displayOnlyChoices.push('सौर परंपरा अज्ञात — विवरण हेतु उत्तर भारतीय नियम; खोज-प्रतिबंध नहीं');
    if (!active(c.lunarConvention) && !hasLunarConstraint) displayOnlyChoices.push('चन्द्र पद्धति अज्ञात — विवरण हेतु मौजूदा पंचांग पद्धति; खोज-प्रतिबंध नहीं');
    if (!active(c.vikramTradition) && !hasSamvatConstraint) displayOnlyChoices.push('संवत् परंपरा अज्ञात — विवरण हेतु चैत्रादि; खोज-प्रतिबंध नहीं');
    result.push({solarConvention:s,lunarConvention:l,vikramTradition:v.v,punjabiYearStart:v.p,displayOnlyChoices});
  }
  return result;
}

function lunarNameMatches(actual:string, requested:string, kind:string): boolean {
  if (requested) {
    if (!(actual===requested || actual===`अधिक ${requested}` || actual===`क्षय ${requested}` ||
      actual.startsWith(`क्षय ${requested}-`) || actual.endsWith(`-${requested}`))) return false;
  }
  if (kind==='adhika') return actual.startsWith('अधिक ');
  if (kind==='kshaya') return actual.startsWith('क्षय ');
  if (kind==='normal') return !/^(अधिक|क्षय) /.test(actual);
  return true;
}

/** Exact tithi at the selected UTC moment, even before that civil date's sunrise. */
export function resolveTithiAtMoment(utcMs:number, ephemeris:LunarEphemerisAdapter): SearchTithi {
  if (!Number.isFinite(utcMs)) throw new Error('निश्चित समय का UTC क्षण उपलब्ध नहीं है।');
  const theta=ephemeris.getMoonSunDifference(new Date(utcMs));
  const number=tithiNumberFromElongation(theta);
  const begin=ephemeris.findTithiCrossing(new Date(utcMs),((number-1)*12)%360,false).getTime();
  const end=ephemeris.findTithiCrossing(new Date(utcMs),(number*12)%360,true).getTime();
  if (!Number.isFinite(begin) || !Number.isFinite(end) || begin>=utcMs || end<=utcMs || end-begin>2*86400000) {
    throw new Error('निश्चित समय की वास्तविक तिथि-सीमा नहीं मिली।');
  }
  const a=ephemeris.getMoonSunDifference(new Date(begin));
  const b=ephemeris.getMoonSunDifference(new Date(end));
  const delta=(x:number,y:number)=>((x-y+540)%360+360)%360-180;
  if (!Number.isFinite(a)||!Number.isFinite(b) ||
      Math.abs(delta(a,((number-1)*12)%360))>0.02 ||
      Math.abs(delta(b,(number*12)%360))>0.02) {
    throw new Error('निश्चित समय पर तिथि संक्रमण-सीमा सत्यापित नहीं है।');
  }
  const month=ephemeris.calculateLunarMonthDetails(new Date(utcMs));
  if (!month?.amantaName || !month?.purnimantaName) throw new Error('इस क्षण चन्द्र मास उपलब्ध नहीं है।');
  return {number,startUtcMs:begin,endUtcMs:end,atSunrise:false,
    amantaMonth:month.amantaName,purnimantaMonth:month.purnimantaName,
    isAdhikaMonth:month.isAdhika,isKshayaMonth:month.isKshaya,
    evaluationUtcMs:utcMs};
}
export function tithiFromObservedInterval(item:LunarTithiInterval, evaluationUtcMs:number):SearchTithi {
  return {number:item.tithiNumber,startUtcMs:item.beginUtcMs,endUtcMs:item.endUtcMs,
    atSunrise:item.atSunrise,amantaMonth:item.amantaMonth,purnimantaMonth:item.purnimantaMonth,
    isAdhikaMonth:item.isAdhikaMonth,isKshayaMonth:item.isKshayaMonth,
    evaluationUtcMs};
}

export interface SearchDayEvidence {
  isoDate:string;
  daily:PanchangInfo;
  solar:SolarCalendarDay;
  lunar:LunarCalendarDay;
  samvat:SamvatResolution;
  profile:CalendarProfile;
  choice:SearchProfileChoice;
  /** Provided by Worker for an instant query, resolved through IANA timezone. */
  fixedMomentTithis?:SearchTithi[];
}

/** Deterministic constraint intersection. Every accepted value is calculated evidence. */
export function evaluateSearchCandidate(c:PanchangDateSearchCriteria, evidence:SearchDayEvidence):SearchDecision {
  const {daily,solar,lunar,samvat,profile,choice,isoDate}=evidence;
  const mismatches:SearchMismatch[]=[];
  const details:SearchMatchDetail[]=[];
  const test=(field:string,requested:string,calculated:string,ok:boolean)=>{
    if (!ok) mismatches.push({field,reason:`${field}: माँगा ${requested}, गणना में ${calculated}`});
    else details.push({field,requested,calculated});
  };
  if (c.mode==='gregorian') test('अंग्रेज़ी तारीख',parseEnglishDate(c.englishDate),isoDate,parseEnglishDate(c.englishDate)===isoDate);
  const weekday=parseSearchNumber(c.weekday,'वार',0,6);
  if (weekday!==null) test('वार',String(weekday),String(daily.vara?.dayNumber),weekday===daily.vara?.dayNumber);
  const solarMonth=parseSearchNumber(c.solarMonth,'सौर मास',0,11);
  if (solarMonth!==null) test('सौर मास',SOLAR_MONTH_OPTIONS[solarMonth],solar.sauraMasaHindi,solar.sauraMasaIndex===solarMonth);
  const notation=c.solarDayNotation??'PravishteGate';
  const solarDay=parseSearchNumber(c.sauraPravishte,notation==='ElapsedDays'?'व्यतीत सौर दिन':'प्रविष्टे/गते',
    notation==='ElapsedDays'?0:1,notation==='ElapsedDays'?31:32);
  if (solarDay!==null) {
    const calculated=chosenSolarDayValue(solar.pravishte,notation);
    test(notation==='ElapsedDays'?'व्यतीत सौर दिन':'प्रविष्टे/गते',String(solarDay),String(calculated),solarDay===calculated);
  }
  const vk=parseSearchNumber(c.vikramSamvat,'विक्रम संवत्',1850,2200);
  if (vk!==null) test('विक्रम संवत्',String(vk),String(samvat.value),vk===samvat.value);
  // A supplied tradition is verified exactly; an unknown tradition is not used as a constraint.
  if (active(c.vikramTradition)) test('संवत् परंपरा',c.vikramTradition,choice.vikramTradition,c.vikramTradition===choice.vikramTradition);
  if (c.vikramTradition==='PunjabiDesiSolar' && active(c.punjabiYearStart)) {
    test('पंजाबी वर्षारम्भ',c.punjabiYearStart,choice.punjabiYearStart,c.punjabiYearStart===choice.punjabiYearStart);
  }
  if (active(c.solarConvention)) test('सौर पद्धति',c.solarConvention,choice.solarConvention,c.solarConvention===choice.solarConvention);
  if (active(c.lunarConvention)) test('चन्द्र पद्धति',c.lunarConvention,choice.lunarConvention,c.lunarConvention===choice.lunarConvention);
  if (c.mode!=='gregorian' && mismatches.length) return {results:[],mismatches};

  const tithis:SearchTithi[] = c.tithiBasis==='fixedTime'
    ? (evidence.fixedMomentTithis??[])
    : c.tithiBasis==='sunrise'
      ? lunar.occurrences.filter(x=>x.atSunrise).map(x=>tithiFromObservedInterval(x,lunar.sunriseUtcMs))
      : lunar.occurrences.map(x=>tithiFromObservedInterval(x,x.overlapBeginUtcMs));
  if (!tithis.length) return {results:[],mismatches:[...mismatches,{field:'तिथि',reason:'चुनी हुई समय-पद्धति की खगोलीय तिथि उपलब्ध नहीं है।'}]};
  const selectedTithi=parseSearchNumber(c.tithi,'तिथि',1,15);
  const results:PanchangDateSearchResult[]=[];
  const tithiMismatches:SearchMismatch[]=[];
  for (const tithi of tithis) {
    const localDetails=[...details];
    const tithiErrors:SearchMismatch[]=[];
    const check=(field:string,requested:string,calculated:string,ok:boolean)=>{
      if (!ok) tithiErrors.push({field,reason:`${field}: माँगा ${requested}, गणना में ${calculated}`});
      else localDetails.push({field,requested,calculated});
    };
    const actualPaksha=tithi.number<=15?'Shukla':'Krishna';
    if (c.paksha) check('पक्ष',c.paksha,actualPaksha,c.paksha===actualPaksha);
    if (selectedTithi!==null) check('तिथि',String(selectedTithi),String((tithi.number-1)%15+1),selectedTithi===(tithi.number-1)%15+1);
    const month=choice.lunarConvention==='Amanta'?tithi.amantaMonth:tithi.purnimantaMonth;
    if (c.lunarMonth || c.lunarMonthKind) check('चन्द्र मास',`${c.lunarMonth||'कोई भी'} ${c.lunarMonthKind||''}`.trim(),month,lunarNameMatches(month,c.lunarMonth,c.lunarMonthKind));
    if (tithiErrors.length) {tithiMismatches.push(...tithiErrors);continue;}
    if (c.tithiBasis==='fixedTime' && !evidence.fixedMomentTithis?.length) continue;
    const localSearchTime=c.tithiBasis==='fixedTime'?parseLocalClockTime(c.fixedLocalTime).normalized:null;
    if (localSearchTime) localDetails.push({field:'निश्चित स्थानीय समय',requested:localSearchTime,calculated:new Date(tithi.evaluationUtcMs).toISOString()+' UTC'});
    const result:PanchangDateSearchResult={
      id:`${isoDate}|${choice.solarConvention}|${choice.lunarConvention}|${choice.vikramTradition}|${choice.punjabiYearStart}|${tithi.evaluationUtcMs}`,
      isoDate,weekday:daily.vara?.hindiName??'',sunrise:daily.sunrise??'',
      tithi:TITHI_HINDI[tithi.number-1],paksha:tithi.number<=15?'शुक्ल पक्ष':'कृष्ण पक्ष',lunarMonth:month,
      solarMonth:solar.sauraMasaHindi,sauraPravishte:solar.pravishte,
      sauraElapsedDays:solar.pravishte-1,solarDayNotation:notation,vikramSamvat:samvat.value,
      tithiStartUtcMs:tithi.startUtcMs,tithiEndUtcMs:tithi.endUtcMs,
      tithiEvaluationUtcMs:tithi.evaluationUtcMs,tithiAtSunrise:tithi.atSunrise,
      searchBasis:c.tithiBasis,calendarProfile:profile,profileChoiceSource:choice.displayOnlyChoices,
      matchDetails:localDetails,localSearchTime,samvatRuleHindi:samvat.ruleHindi,
      solarFirstDayIsoDate:solar.firstDayIsoDate,
      sankrantiIngressUtcMs:solar.precedingIngressUtcMs,modelAccuracyNotice:solar.accuracyNotice
    };
    results.push(result);
    // A date/profile with no explicitly specified tithi should not generate
    // duplicate records for every tithi appearing during one Hindu day.
    if (!c.tithi.trim() && !c.paksha && !c.lunarMonth && !c.lunarMonthKind && c.tithiBasis==='sunriseDay') break;
  }
  return {results,mismatches:results.length?[]:[...mismatches,...tithiMismatches]};
}

export function summarizeSearchAbsence(
  processed:number,unavailable:number,failures:ReadonlyMap<string,number>
):string[] {
  const messages:string[]=[];
  if (unavailable>0) messages.push(`${toHindiDigits(unavailable)} तारीखों पर आवश्यक खगोलीय प्रमाण उपलब्ध नहीं था; खोज आंशिक है।`);
  const ranked=[...failures.entries()].sort((a,b)=>b[1]-a[1]);
  if (ranked.length) messages.push(`दी गई शर्तें किसी एक तारीख पर एक साथ नहीं मिलीं। अधिक अंतर: ${ranked.slice(0,3).map(([k,v])=>`${k} (${toHindiDigits(v)} दिन)`).join(', ')}।`);
  if (!messages.length) messages.push(`${toHindiDigits(processed)} तारीखें जाँची गईं; दिए गए विवरण का कोई संयुक्त मेल नहीं मिला। वर्ष-सीमा या ज्ञात जानकारी बदलकर खोजें।`);
  return messages;
}
