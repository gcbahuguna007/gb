/** Panchang Date Search Worker: offline, observed astronomy, all matches, no inferred inputs. */
import {
  calculateDailyPanchang, calculateLunarMonthDetails, getMoonSunDifference,
  findTithiCrossing, findSolarIngress, getSiderealSunLongitude
} from './astronomy.ts';
import { makeCalendarProfile } from './calendarProfile.ts';
import { chosenSolarDayValue } from './finderSolarTraditions.ts';
import { FinderBoundedCache, FINDER_STREAM_INTERVAL_DAYS, civilWeekdayMatches } from './panchangFinderPerformance.ts';
import { resolveSolarCalendarDay, findRegionalSolarYearStart } from './solarCalendarEngine.ts';
import { resolveLunarCalendarDay } from './lunarCalendarEngine.ts';
import { resolveSamvat } from './samvatResolver.ts';
import { finderDates, findFinderTithiMatch, type FinderCriteria } from './panchangDateFinderEngine.ts';
import {
  resolveSearchWindow, effectiveSearchCriteria, enumerateSearchProfiles, evaluateSearchCandidate,
  parseSearchNumber, resolveCivilTimeInstants, resolveTithiAtMoment,
  summarizeSearchAbsence, type PanchangDateSearchCriteria, type PanchangDateSearchResult
} from './panchangDateSearchEngine.ts';

interface SearchWorkerRequest {
  criteria:PanchangDateSearchCriteria;
  latitude:number; longitude:number; timezone:number; timezoneId:string;
  displayLunarConvention:'Amanta'|'Purnimanta';
}

const ephemeris={getMoonSunDifference,findTithiCrossing,calculateLunarMonthDetails};

self.onmessage=(event:MessageEvent<SearchWorkerRequest>)=>{
  try {
    const request=event.data;
    if (!Number.isFinite(request.latitude) || Math.abs(request.latitude) > 90 ||
        !Number.isFinite(request.longitude) || Math.abs(request.longitude) > 180 ||
        !Number.isFinite(request.timezone) || Math.abs(request.timezone) > 14) {
      throw new Error('स्थान/समयक्षेत्र की वास्तविक जानकारी अमान्य है।');
    }
    new Intl.DateTimeFormat('en-US', { timeZone: request.timezoneId }).format(new Date());
    const {latitude,longitude,timezone,timezoneId}=event.data;
    const criteria=effectiveSearchCriteria(event.data.criteria);
    const requestedWeekday=parseSearchNumber(criteria.weekday,'वार',0,6);
    const scope=resolveSearchWindow(criteria);
    let streamBuffer:PanchangDateSearchResult[]=[];
    let resultCount=0;
    const seen=new Set<string>();
    // Search-scoped bounded caches; the Worker terminates on search completion.
    const dailyCache=new FinderBoundedCache<ReturnType<typeof calculateDailyPanchang>>(160);
    const solarCache=new FinderBoundedCache<ReturnType<typeof resolveSolarCalendarDay>>(256);
    const missingEvidence:string[]=[];
    const mismatchCounts=new Map<string,number>();
    let processed=0, unavailable=0;
    const regionalStarts=new Map<string,string>();
    const dates=finderDates(scope);
    const profiles=enumerateSearchProfiles(criteria,event.data.displayLunarConvention);
    // Immutable profiles: validate once per search, not thousands of times per date.
    const evaluatedProfiles=profiles.map(choice=>({choice,profile:makeCalendarProfile({
      latitude,longitude,nominalTimezoneHours:timezone,timezoneId,ayanamsha:'Lahiri',
      sunriseDefinition:'ApparentUpperLimb',sankrantiDayRule:choice.solarConvention,
      lunarTradition:choice.lunarConvention,vikramTradition:choice.vikramTradition,
      punjabiYearStart:choice.punjabiYearStart
    })}));
    if (!Number.isFinite(latitude) || Math.abs(latitude)>90 || !Number.isFinite(longitude) || Math.abs(longitude)>180 ||
        !Number.isFinite(timezone) || Math.abs(timezone)>14 || !timezoneId) {
      throw new Error('स्थान एवं IANA समयक्षेत्र का वास्तविक विवरण उपलब्ध नहीं है।');
    }
    const dailyAt=(isoDate:string)=>dailyCache.getOrCalculate(isoDate,()=>
      calculateDailyPanchang(isoDate,latitude,longitude,timezone,timezoneId));
    const solarAt=(isoDate:string,profile:ReturnType<typeof makeCalendarProfile>)=>{
      // Lunar/samvat choices do not change the solar ingress or regional first day.
      const cacheKey=`${isoDate}|${profile.sankrantiDayRule}|${profile.ayanamsha}|${profile.sunriseDefinition}|${profile.calculationVersion}`;
      return solarCache.getOrCalculate(cacheKey,()=>resolveSolarCalendarDay(
        dailyAt(isoDate),isoDate,profile,findSolarIngress,getSiderealSunLongitude));
    };
    const daySnapshot=(isoDate:string,profile:ReturnType<typeof makeCalendarProfile>)=>solarAt(isoDate,profile);
    const flushStream=()=>{
      if (!streamBuffer.length) return;
      // Transfer only new evidence; never retransmit all previous results.
      self.postMessage({type:'chunk',items:streamBuffer,processed,total:scope.totalDays});
      streamBuffer=[];
    };
    const solarStart=(isoDate:string,profile:ReturnType<typeof makeCalendarProfile>):string=>{
      const year=Number(isoDate.slice(0,4));
      const month=profile.punjabiYearStart==='Chet'?11:0;
      const key=`${year}|${month}|${profile.sankrantiDayRule}`;
      let start=regionalStarts.get(key);
      if (!start) {
        start=findRegionalSolarYearStart(year,month,(d)=>daySnapshot(d,profile));
        regionalStarts.set(key,start);
      }
      return start;
    };
    const batch=()=>{
      for(let step=0;step<4;step++){
        const date=dates.next();
        if(date.done){
          flushStream();
          self.postMessage({type:'done',processed,total:scope.totalDays,matchCount:resultCount,
            cacheStats:{daily:dailyCache.stats,solar:solarCache.stats},
            unavailable,failureSamples:missingEvidence,noMatchReasons:resultCount?[]:
              summarizeSearchAbsence(processed,unavailable,mismatchCounts)});
          return;
        }
        processed++;
        // Safe civil-day prefilter: weekdays are tied to the Gregorian civil
        // date, not to the UTC instant of sunrise. Every surviving date still
        // needs full local sunrise and astronomy verification below.
        if (!civilWeekdayMatches(date.value,requestedWeekday)) {
          mismatchCounts.set('वार',(mismatchCounts.get('वार')??0)+1);
          continue;
        }
        let anyProfileEvidence=false;
        const dayFailures=new Set<string>();
        // Count each failed condition at most once per English date, regardless
        // of how many unselected regional profiles were independently tried.
        const registerMismatch=(label:string)=>dayFailures.add(label);
        try {
          const isoDate=date.value;
          const daily=dailyAt(isoDate);
          const observed=daily.astronomicalTimestamps;
          if (observed?.sunriseObserved !== true || observed.hinduSunriseObserved !== true ||
              observed.nextSunriseObserved !== true ||
              !Number.isFinite(observed.tithiEndMs) ||
              !Number.isFinite(observed.sunriseMs) || !Number.isFinite(observed.nextSunriseMs) ||
              observed.nextSunriseMs <= observed.sunriseMs || observed.tithiEndMs <= observed.sunriseMs) {
            throw new Error('तिथि का वास्तविक संक्रमण अथवा अगला सूर्योदय उपलब्ध नहीं है।');
          }
          if (!daily.vara?.hindiName || !daily.sunrise || !Number.isInteger(daily.vara.dayNumber)) {
            throw new Error('स्थानीय वार अथवा सूर्योदय का विश्वसनीय विवरण उपलब्ध नहीं है।');
          }
          if (requestedWeekday !== null) {
            if (daily.vara?.dayNumber!==requestedWeekday) {registerMismatch('वार');continue;}
          }
          // Fast-safe elimination for a single explicitly selected tradition,
          // sunrise tithi only; all other cases are evaluated by SearchEngine.
          if (criteria.tithiBasis==='sunrise' && criteria.solarConvention && criteria.lunarConvention &&
              criteria.vikramTradition && criteria.vikramTradition!=='PunjabiDesiSolar' &&
              criteria.solarConvention!=='TamilSunset' && criteria.solarDayNotation!=='ElapsedDays') {
            if(!findFinderTithiMatch(daily,criteria as FinderCriteria)){
              registerMismatch('सौर/चन्द्र/संवत् शर्तें');continue;
            }
          }
          const lunar=resolveLunarCalendarDay(daily,
            makeCalendarProfile({latitude,longitude,nominalTimezoneHours:timezone,
              timezoneId,ayanamsha:'Lahiri',
              sankrantiDayRule:'NorthIndiaPravishte',lunarTradition:'Purnimanta',vikramTradition:'Chaitradi'}),ephemeris);
          const instants=criteria.tithiBasis==='fixedTime'
            ?resolveCivilTimeInstants(isoDate,criteria.fixedLocalTime,timezoneId):[];
          if(criteria.tithiBasis==='fixedTime' && !instants.length) {
            throw new Error('चुना हुआ स्थानीय समय DST परिवर्तन के कारण इस तारीख को मौजूद नहीं है।');
          }
          const lunarAt=(utcMs:number)=>calculateLunarMonthDetails(new Date(utcMs));
          const fixedTithis=instants.map(instant=>resolveTithiAtMoment(instant,
            {...ephemeris,calculateLunarMonthDetails:(date:Date)=>lunarAt(date.getTime())}));
          // Solar and Vikram alternatives are separately verified; unknown user
          // fields are never silently supplied to the query.
          for(const {choice,profile} of evaluatedProfiles){
            try {
              if ((choice.solarConvention==='NorthIndiaPravishte' || choice.solarConvention==='TamilSunset' || choice.solarConvention==='TamilAparahna') &&
                  observed.sunsetObserved !== true) throw new Error('क्षेत्रीय सौर नियम के लिए वास्तविक सूर्यास्त अनुपलब्ध है।');
              const solar=solarAt(isoDate,profile);
              if(criteria.solarMonth || criteria.sauraPravishte){
                const month=parseSearchNumber(criteria.solarMonth,'सौर मास',0,11);
                const notation=criteria.solarDayNotation??'PravishteGate';
                const day=parseSearchNumber(criteria.sauraPravishte,notation==='ElapsedDays'?'व्यतीत सौर दिन':'प्रविष्टे/गते',
                  notation==='ElapsedDays'?0:1,notation==='ElapsedDays'?31:32);
                if(month!==null && solar.sauraMasaIndex!==month){registerMismatch('सौर मास');anyProfileEvidence=true;continue;}
                if(day!==null && chosenSolarDayValue(solar.pravishte,notation)!==day){registerMismatch(notation==='ElapsedDays'?'व्यतीत सौर दिन':'प्रविष्टे/गते');anyProfileEvidence=true;continue;}
              }
              const start=choice.vikramTradition==='PunjabiDesiSolar'?solarStart(isoDate,profile):undefined;
              const samvat=resolveSamvat(daily,isoDate,profile,start);
              if(criteria.vikramSamvat && Number(criteria.vikramSamvat.replace(/[०-९]/g,ch=>String(ch.charCodeAt(0)-0x966)))!==samvat.value){
                registerMismatch('विक्रम संवत्');anyProfileEvidence=true;continue;
              }
              anyProfileEvidence=true;
              const found=evaluateSearchCandidate(criteria,{isoDate,daily,solar,lunar,samvat,
                profile,choice,fixedMomentTithis:fixedTithis});
              for(const result of found.results){
                if(!seen.has(result.id)) {seen.add(result.id);streamBuffer.push(result);resultCount++;}
              }
              for(const reason of found.mismatches) dayFailures.add(reason.field);
            }catch(err){
              if(missingEvidence.length<3) missingEvidence.push(err instanceof Error?err.message:'गणना उपलब्ध नहीं');
            }
          }
          if(!anyProfileEvidence) {
            unavailable++;
          }
        }catch(err){
          unavailable++;
          if(missingEvidence.length<3) missingEvidence.push(err instanceof Error?err.message:'गणना उपलब्ध नहीं');
        }finally {
          for (const label of dayFailures) {
            mismatchCounts.set(label,(mismatchCounts.get(label)??0)+1);
          }
        }
      }
      if(processed % FINDER_STREAM_INTERVAL_DAYS === 0) flushStream();
      if(processed % FINDER_STREAM_INTERVAL_DAYS === 0) {
        self.postMessage({type:'progress',processed,total:scope.totalDays,matchCount:resultCount});
      }
      setTimeout(batch, 0);
    };
    batch();
  }catch(err){
    self.postMessage({type:'error',message:err instanceof Error?err.message:'खोज उपलब्ध नहीं है।'});
  }
};
