/**
 * ग्रहण अधिकार — OFFLINE astronomical eclipse engine.
 *
 * Modern contacts are calculated by Astronomy Engine 2.x (MIT license), which
 * numerically searches the Sun/Moon/Earth shadow geometry. No Swiss binary or
 * remote service is required. A classical formula is NEVER attributed to
 * Surya Siddhanta or Grahalaghava without its authenticated edition/verse.
 *
 * Time: AstroTime.ut approximates UT1 with UTC; AstroTime.tt uses the package's
 * Delta-T polynomial. Geometric eclipse contacts are tropical/geocentric for
 * lunar eclipses and tropical/topocentric for local solar eclipses. Ayanamsha
 * enters ONLY sidereal chart annotations, not search/contact calculations.
 *
 * Official algorithm documentation: https://github.com/cosinekitty/astronomy
 * NASA comparison: https://eclipse.gsfc.nasa.gov/LEcat5/LE2001-2100.html
 */
import * as Astronomy from 'astronomy-engine';
import { calculateVedicPlanets, getAyanamsha, normalizeDeg, calculateDailyPanchang,
  ensureValidAstroDate, ensureValidCoordinates } from './astronomy.ts';
import { resolveTimezoneOffset } from './timezoneEngine.ts';

const AU_KM=149_597_870.7;
const EARTH_RADIUS_KM=6378.137;
const MOON_RADIUS_KM=1737.4;
const SUN_RADIUS_KM=695_700;
const MINUTE_MS=60_000;
const HOUR_MS=3_600_000;
const RAD=Math.PI/180;
export type EclipseKind='total'|'partial'|'penumbral'|'annular'|'hybrid';
export type EclipseContactKey='P1'|'U1'|'U2'|'MAX'|'U3'|'U4'|'P4'|'C1'|'C2'|'C3'|'C4';
export type EclipseAyanamsha='Lahiri'|'Raman'|'KP'|'KP_New'|'KP_Old';
export type EclipseInput={
  startUtc:Date; latitude:number;longitude:number;heightMeters?:number;
  timezoneId:string;countPerType?:number;ayanamsha?:EclipseAyanamsha;
};
export type ContactCoordinates={
  sunTropical:number;sunSidereal:number;moonTropical:number;moonSidereal:number;
  moonEclipticLatitude:number;trueRahuSidereal:number;ketuSidereal:number;
  minNodeSeparationDegrees:number;
  sunSign:number;moonSign:number;sunNakshatra:number;moonNakshatra:number;
  sunPada:number;moonPada:number;
  apparentSolarRadiusArcmin:number;apparentMoonRadiusArcmin:number;
};
export type EclipseContact={
  key:EclipseContactKey;utc:string;local:string;
  altitudeDegrees:number|null;azimuthDegrees:number|null;
  visibleAboveHorizon:boolean|null;coordinates:ContactCoordinates;
};
export type EclipseResult={
  id:string;scope:'lunar-global'|'solar-global';
  kind:EclipseKind;source:string;engine:'Astronomy Engine 2.x (MIT, local/offline)';
  peakUtc:string;peakLocal:string;timezoneId:string;
  location:{latitude:number;longitude:number;heightMeters:number};
  contacts:Partial<Record<EclipseContactKey,EclipseContact>>;
  contactAvailability:Record<EclipseContactKey,string>;
  localVisible:boolean;localShadowCrossing:boolean|null;
  localVisibilityMinutes:number;
  umbralMagnitude:number|null;penumbralMagnitude:number|null;
  solarMagnitude:number|null;obscuration:number|null;
  geometry:{sunDistanceKm:number;moonDistanceKm:number;sunRadiusArcmin:number;
    moonRadiusArcmin:number;umbraRadiusArcmin:number|null;penumbraRadiusArcmin:number|null;
    centerSeparationArcmin:number;danjonFactor:number|null};
  durationsMinutes:{penumbral:number|null;partial:number|null;totalOrAnnular:number|null};
  limits:string[];
};
export type ClassicalClaim={text:string;suryaSiddhanta:'UNVERIFIED'|'PARTIAL'|'VERIFIED';
  grahalaghava:'UNVERIFIED'|'PARTIAL'|'VERIFIED';edition:string|null;chapter:string|null;verse:string|null;
  grahalaghavaEdition:string|null;grahalaghavaVerse:string|null;verifiedScope?:string};

const CLASSICAL_ITEMS=['पर्वकाल','सूर्य-चंद्र स्पष्ट','पात','विक्षेप एवं चंद्र शर','बिंबमान',
  'भूभा','मानैक्यार्ध','मानान्तरार्ध','स्थिति','विमर्द','स्पर्श','सम्मिलन',
  'परम ग्रहण','उन्मिलन','मोक्ष','ग्रासमान'] as const;

/** Traceably implemented portions only. PARTIAL never promises full classical
 * planetary ephemerides or the unequal contact corrections of IV.14–15. */
const SIDDHANTA_VERSE_BY_ITEM:Record<string,string>={
  'बिंबमान':'IV.1–3', 'भूभा':'IV.4–5',
  'मानैक्यार्ध':'IV.12', 'मानान्तरार्ध':'IV.12',
  'स्थिति':'IV.12–15', 'विमर्द':'IV.12–15',
  'स्पर्श':'IV.16', 'सम्मिलन':'IV.17', 'परम ग्रहण':'IV.16',
  'उन्मिलन':'IV.17', 'मोक्ष':'IV.16', 'ग्रासमान':'IV.10–11'
};
const GRAHALAGHAVA_VERSE_BY_ITEM:Record<string,string>={
  'बिंबमान':'7.3', 'भूभा':'7.3', 'मानैक्यार्ध':'7.4',
  'मानान्तरार्ध':'7.5', 'स्थिति':'7.5', 'विमर्द':'7.5',
  'स्पर्श':'7.7', 'सम्मिलन':'7.7', 'परम ग्रहण':'7.7',
  'उन्मिलन':'7.7', 'मोक्ष':'7.7', 'ग्रासमान':'7.4',
};
export const CLASSICAL_SOURCE_REGISTRY:readonly ClassicalClaim[]=CLASSICAL_ITEMS.map(text=>{
  const verse=SIDDHANTA_VERSE_BY_ITEM[text];
  const grahaVerse=GRAHALAGHAVA_VERSE_BY_ITEM[text];
  return {text,suryaSiddhanta:verse?'PARTIAL':'UNVERIFIED',grahalaghava:grahaVerse?'PARTIAL':'UNVERIFIED',
    edition:verse?'Bāpūdeva Śāstrī (1861), English translation':null,
    chapter:verse?'चतुर्थ — चन्द्रग्रहणाधिकार':null,
    verse:verse??null,
    grahalaghavaEdition:grahaVerse?'Kapileśvara Śāstrī (1946), Kashi Sanskrit Series':null,
    grahalaghavaVerse:grahaVerse??null,
    verifiedScope:verse?'शास्त्रीय चंद्रग्रहण गणितीय परत; सूर्यसिद्धान्त 14–15 को स्वतंत्र स्रोत-सैंपल देकर iterative सुधारा जाता है, पूर्ण पारम्परिक ग्रहगणित अभी शेष।':undefined};
});

function validTimezone(timezoneId:string):string {
  if(!timezoneId?.trim())throw new RangeError('ग्रहण: IANA समय क्षेत्र आवश्यक है।');
  try {new Intl.DateTimeFormat('en-US',{timeZone:timezoneId}).format(new Date());}
  catch {throw new RangeError(`ग्रहण: अमान्य IANA समय क्षेत्र ${timezoneId}`);}
  return timezoneId;
}

export function eclipseTimeModel(date:Date,timezoneId:string){
  const time= Astronomy.MakeTime(ensureValidAstroDate(date,'eclipseTimeModel'));
  const zone=validTimezone(timezoneId);
  const local=new Intl.DateTimeFormat('hi-IN-u-nu-latn',{timeZone:zone,
    year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',
    hourCycle:'h23'}).format(date);
  return {utc:date.toISOString(),local,timezoneId:zone,
    julianDayUT:2451545+time.ut,julianDayTT:2451545+time.tt,
    deltaTSeconds:(time.tt-time.ut)*86400,
    ut1IsApproximate:true,model:'Astronomy Engine Espenak/Meeus ΔT polynomial; UTC≈UT1'};
}

function clamp(x:number){return Math.min(1,Math.max(-1,x));}
function vectorLength(v:{x:number;y:number;z:number}):number {
  return Math.hypot(v.x,v.y,v.z);
}
function angularDistance(a:{x:number;y:number;z:number},b:{x:number;y:number;z:number}):number {
  return Math.acos(clamp((a.x*b.x+a.y*b.y+a.z*b.z)/(vectorLength(a)*vectorLength(b))))/RAD;
}
function bodyAltitude(body:Astronomy.Body,date:Date,obs:Astronomy.Observer){
  const eq=Astronomy.Equator(body,date,obs,true,true);
  const horizontal=Astronomy.Horizon(date,obs,eq.ra,eq.dec,'normal');
  return {altitude:horizontal.altitude,azimuth:horizontal.azimuth};
}

function dateAdd(date:Date,minutes:number):Date {return new Date(date.getTime()+minutes*MINUTE_MS);}
function dateISO(date:Date):string{return date.toISOString();}
function localTime(date:Date,zone:string):string{return eclipseTimeModel(date,zone).local;}
function nakshatra(longitude:number):number {return Math.floor(normalizeDeg(longitude)/(360/27));}
function pada(longitude:number):number {return Math.floor((normalizeDeg(longitude)%(360/27))/(360/108))+1;}

export function eclipseContactCoordinates(date:Date,lat:number,lon:number,ayanamsha:EclipseAyanamsha='Lahiri'):ContactCoordinates{
  const sun=Astronomy.SunPosition(date); // apparent, true ecliptic/equinox of date (ECT)
  const moon=Astronomy.EclipticGeoMoon(date); // ECT, geocentric
  const jd=2451545+Astronomy.MakeTime(date).ut;
  const ayan=getAyanamsha(jd,ayanamsha);
  const chart=calculateVedicPlanets(date,lat,lon,ayanamsha,{nodeMode:'True',houseSystem:'WholeSign'});
  const trueRahu=chart.planets.find(p=>p.id==='rahu');
  if(!trueRahu)throw new Error('ग्रहण: राहु देशांतर उपलब्ध नहीं।');
  const sunSid=normalizeDeg(sun.elon-ayan),moonSid=normalizeDeg(moon.lon-ayan);
  const angularSep=(x:number,y:number)=>Math.abs(((x-y+540)%360)-180);
  const ketu=normalizeDeg(trueRahu.longitude+180);
  const ds=vectorLength(Astronomy.GeoVector(Astronomy.Body.Sun,date,true))*AU_KM;
  const dm=moon.dist*AU_KM;
  return {
    sunTropical:sun.elon,sunSidereal:sunSid,moonTropical:moon.lon,
    moonSidereal:moonSid,moonEclipticLatitude:moon.lat,
    trueRahuSidereal:trueRahu.longitude,ketuSidereal:ketu,
    minNodeSeparationDegrees:Math.min(angularSep(moonSid,trueRahu.longitude),angularSep(moonSid,ketu)),
    sunSign:Math.floor(sunSid/30),moonSign:Math.floor(moonSid/30),
    sunNakshatra:nakshatra(sunSid),moonNakshatra:nakshatra(moonSid),
    sunPada:pada(sunSid),moonPada:pada(moonSid),
    apparentSolarRadiusArcmin:Math.atan(SUN_RADIUS_KM/ds)/RAD*60,
    apparentMoonRadiusArcmin:Math.atan(MOON_RADIUS_KM/dm)/RAD*60
  };
}

function contact(key:EclipseContactKey,date:Date,body:Astronomy.Body,obs:Astronomy.Observer,
  zone:string,ayan:EclipseAyanamsha):EclipseContact {
  const alt=bodyAltitude(body,date,obs);
  return {key,utc:dateISO(date),local:localTime(date,zone),
    altitudeDegrees:alt.altitude,azimuthDegrees:alt.azimuth,
    visibleAboveHorizon:alt.altitude>0,
    coordinates:eclipseContactCoordinates(date,obs.latitude,obs.longitude,ayan)};
}

function visibilityMinutes(begin:Date,end:Date,body:Astronomy.Body,obs:Astronomy.Observer):number{
  if(end.getTime()<=begin.getTime())return 0;
  // Trapezoid samples, five minutes at most, including both endpoints.
  const intervals=Math.max(1,Math.ceil((end.getTime()-begin.getTime())/(5*MINUTE_MS)));
  const minutes=(end.getTime()-begin.getTime())/MINUTE_MS/intervals;
  let visible=0;
  for(let i=0;i<=intervals;i++){
    const date=new Date(begin.getTime()+(end.getTime()-begin.getTime())*i/intervals);
    if(bodyAltitude(body,date,obs).altitude>0)visible+=(i===0||i===intervals?0.5:1)*minutes;
  }
  return Number(visible.toFixed(2));
}

/** Independent simple Earth shadow cones for magnitude diagnosis (NOT timing). */
export function lunarShadowGeometry(date:Date){
  const sun=Astronomy.GeoVector(Astronomy.Body.Sun,date,true);
  const moon=Astronomy.GeoMoon(date);
  const ds=vectorLength(sun)*AU_KM,dm=vectorLength(moon)*AU_KM;
  const separation=angularDistance(moon,{x:-sun.x,y:-sun.y,z:-sun.z});
  // Danjon enlargement is a documented modeling choice, not a measured constant.
  const factor=1.02;
  const umbralKm=(EARTH_RADIUS_KM-dm*(SUN_RADIUS_KM-EARTH_RADIUS_KM)/ds)*factor;
  const penumbralKm=(EARTH_RADIUS_KM+dm*(SUN_RADIUS_KM+EARTH_RADIUS_KM)/ds)*factor;
  const dmRad=Math.atan(MOON_RADIUS_KM/dm);
  const sepRad=separation*RAD;
  const umbralRad=Math.atan(umbralKm/dm);
  const penumbralRad=Math.atan(penumbralKm/dm);
  const umbralMagnitude=(umbralRad+dmRad-sepRad)/(2*dmRad);
  const penumbralMagnitude=(penumbralRad+dmRad-sepRad)/(2*dmRad);
  return {sunDistanceKm:ds,moonDistanceKm:dm,
    sunRadiusArcmin:Math.atan(SUN_RADIUS_KM/ds)/RAD*60,
    moonRadiusArcmin:dmRad/RAD*60,umbraRadiusArcmin:umbralRad/RAD*60,
    penumbraRadiusArcmin:penumbralRad/RAD*60,
    centerSeparationArcmin:separation*60,danjonFactor:factor,
    umbralMagnitude,penumbralMagnitude};
}

function solarGeometry(date:Date,obs:Astronomy.Observer){
  const sun=Astronomy.Equator(Astronomy.Body.Sun,date,obs,true,true);
  const moon=Astronomy.Equator(Astronomy.Body.Moon,date,obs,true,true);
  const sunVec=sun.vec,moonVec=moon.vec;
  const sep=angularDistance(sunVec,moonVec);
  const sunKm=sun.dist*AU_KM,moonKm=moon.dist*AU_KM;
  const sr=Math.atan(SUN_RADIUS_KM/sunKm)/RAD*60;
  const mr=Math.atan(MOON_RADIUS_KM/moonKm)/RAD*60;
  return {sunDistanceKm:sunKm,moonDistanceKm:moonKm,sunRadiusArcmin:sr,moonRadiusArcmin:mr,
    umbraRadiusArcmin:null,penumbraRadiusArcmin:null,centerSeparationArcmin:sep*60,danjonFactor:null,
    magnitude:Math.max(0,(sr+mr-sep*60)/(2*sr))};
}

function contactAvailability(contacts:Partial<Record<EclipseContactKey,EclipseContact>>,solar:boolean){
  const out={} as Record<EclipseContactKey,string>;
  for(const key of ['P1','U1','U2','MAX','U3','U4','P4','C1','C2','C3','C4'] as const){
    out[key]=contacts[key]?'available':
      solar&&key.startsWith('C')?'N/A — स्थानीय संपर्क नहीं':
      solar?'N/A — सूर्यग्रहण में चंद्र-छाया चरण नहीं':
      key.startsWith('C')?'N/A — चंद्रग्रहण में सूर्य संपर्क नहीं':'N/A — यह चरण नहीं बनता';
  }
  return out;
}

function lunarEvent(info:Astronomy.LunarEclipseInfo,obs:Astronomy.Observer,zone:string,
  ayan:EclipseAyanamsha):EclipseResult{
  const peak=info.peak.date;
  const raw:Partial<Record<EclipseContactKey,Date>>={
    P1:dateAdd(peak,-info.sd_penum),P4:dateAdd(peak,info.sd_penum),MAX:peak
  };
  if(info.sd_partial>0){raw.U1=dateAdd(peak,-info.sd_partial);raw.U4=dateAdd(peak,info.sd_partial);}
  if(info.sd_total>0){raw.U2=dateAdd(peak,-info.sd_total);raw.U3=dateAdd(peak,info.sd_total);}
  const contacts:Partial<Record<EclipseContactKey,EclipseContact>>={};
  for(const [key,date] of Object.entries(raw)){
    if(date)contacts[key as EclipseContactKey]=contact(key as EclipseContactKey,date,Astronomy.Body.Moon,obs,zone,ayan);
  }
  const vis=visibilityMinutes(raw.P1!,raw.P4!,Astronomy.Body.Moon,obs);
  const geo=lunarShadowGeometry(peak);
  const limits=['UTC≈UT1; ΔT polynomial affects comparison with NASA TT/TD.',
    'Contact times are Astronomy Engine numerical searches, not classical Surya Siddhanta verses.',
    'Umbra/Penumbra magnitude uses independently calculated 1.02 Danjon cone; it need not match NASA shadow enlargement convention.'];
  return {id:`lunar-${peak.toISOString().slice(0,10)}`,scope:'lunar-global',kind:info.kind as EclipseKind,
    source:'Astronomy Engine SearchLunarEclipse',engine:'Astronomy Engine 2.x (MIT, local/offline)',
    peakUtc:dateISO(peak),peakLocal:localTime(peak,zone),timezoneId:zone,
    location:{latitude:obs.latitude,longitude:obs.longitude,heightMeters:obs.height},
    contacts,contactAvailability:contactAvailability(contacts,false),
    localVisible:vis>0,localShadowCrossing:null,localVisibilityMinutes:vis,
    umbralMagnitude:geo.umbralMagnitude,penumbralMagnitude:geo.penumbralMagnitude,
    solarMagnitude:null,obscuration:info.obscuration,
    geometry:geo,durationsMinutes:{penumbral:info.sd_penum*2,
      partial:info.sd_partial>0?info.sd_partial*2:null,
      totalOrAnnular:info.sd_total>0?info.sd_total*2:null},limits};
}

function solarEvent(global:Astronomy.GlobalSolarEclipseInfo,local:Astronomy.LocalSolarEclipseInfo|null,
  obs:Astronomy.Observer,zone:string,ayan:EclipseAyanamsha):EclipseResult{
  const peak=global.peak.date;
  const localPeak=local?.peak.time.date;
  const contacts:Partial<Record<EclipseContactKey,EclipseContact>>={};
  if(local){
    const times:Partial<Record<EclipseContactKey,Date>>={
      C1:local.partial_begin.time.date,C2:local.total_begin?.time.date,
      MAX:local.peak.time.date,C3:local.total_end?.time.date,C4:local.partial_end.time.date
    };
    for(const [key,date] of Object.entries(times)){
      if(date)contacts[key as EclipseContactKey]=contact(key as EclipseContactKey,date,Astronomy.Body.Sun,obs,zone,ayan);
    }
  }
  const geom=solarGeometry(localPeak??peak,obs);
  const vis=local?visibilityMinutes(local.partial_begin.time.date,local.partial_end.time.date,Astronomy.Body.Sun,obs):0;
  return {id:`solar-${peak.toISOString().slice(0,10)}`,scope:'solar-global',
    kind:global.kind as EclipseKind,source:'Astronomy Engine SearchGlobalSolarEclipse / SearchLocalSolarEclipse',
    engine:'Astronomy Engine 2.x (MIT, local/offline)',peakUtc:dateISO(peak),
    peakLocal:localTime(peak,zone),timezoneId:zone,
    location:{latitude:obs.latitude,longitude:obs.longitude,heightMeters:obs.height},
    contacts,contactAvailability:contactAvailability(contacts,true),
    localVisible:vis>0,localShadowCrossing:Boolean(local),localVisibilityMinutes:vis,
    umbralMagnitude:null,penumbralMagnitude:null,
    solarMagnitude:local?geom.magnitude:null,obscuration:local?.obscuration??null,
    geometry:geom,durationsMinutes:{penumbral:null,
      partial:local?(local.partial_end.time.date.getTime()-local.partial_begin.time.date.getTime())/MINUTE_MS:null,
      totalOrAnnular:local?.total_begin&&local.total_end?
        (local.total_end.time.date.getTime()-local.total_begin.time.date.getTime())/MINUTE_MS:null},
    limits:['Global peak is not a local contact; C1–C4 exist only when the location intersects a solar eclipse.',
      'Hybrid classification is not exposed by this Astronomy Engine API; NASA may classify the global event as hybrid.',
      'Near-horizon refraction and weather affect actual visibility.']};
}

export function calculateUpcomingEclipses(input:EclipseInput):EclipseResult[]{
  const start=ensureValidAstroDate(input.startUtc,'calculateUpcomingEclipses');
  const {lat,lon}=ensureValidCoordinates(input.latitude,input.longitude,'calculateUpcomingEclipses');
  const zone=validTimezone(input.timezoneId);
  const height=input.heightMeters??0;
  if(!Number.isFinite(height)||height< -500||height>9000)throw new RangeError('अमान्य ऊँचाई');
  const count=input.countPerType??3;
  if(!Number.isInteger(count)||count<1||count>20)throw new RangeError('ग्रहण संख्या 1–20 के बीच हो');
  const ayan=input.ayanamsha??'Lahiri';
  const obs=new Astronomy.Observer(lat,lon,height);
  const out:EclipseResult[]=[];
  let lunar=Astronomy.SearchLunarEclipse(start);
  for(let i=0;i<count;i++){
    out.push(lunarEvent(lunar,obs,zone,ayan));
    if(i<count-1)lunar=Astronomy.NextLunarEclipse(lunar.peak);
  }
  let global=Astronomy.SearchGlobalSolarEclipse(start);
  // Calculate next local solar eclipse just once, advancing as needed.
  let local=Astronomy.SearchLocalSolarEclipse(start,obs);
  for(let i=0;i<count;i++){
    const target=global.peak.date.getTime();
    while(local.peak.time.date.getTime()<target-2*24*HOUR_MS){
      local=Astronomy.NextLocalSolarEclipse(local.peak.time,obs);
    }
    const matching=Math.abs(local.peak.time.date.getTime()-target)<2*24*HOUR_MS?local:null;
    out.push(solarEvent(global,matching,obs,zone,ayan));
    if(i<count-1)global=Astronomy.NextGlobalSolarEclipse(global.peak);
  }
  return out.sort((a,b)=>a.peakUtc.localeCompare(b.peakUtc));
}

export function eclipsePanchang(event:EclipseResult){
  const peak=new Date(event.peakUtc);
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:event.timezoneId,
    year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(peak);
  const part=(type:string)=>parts.find(p=>p.type===type)?.value??'';
  const date=`${part('year')}-${part('month')}-${part('day')}`;
  return calculateDailyPanchang(date,event.location.latitude,event.location.longitude,
    resolveTimezoneOffset(peak,event.timezoneId,event.location.longitude/15),event.timezoneId);
}

/** Nearby physical rise/set instants; no fixed-offset approximation. */
export function eclipseNearbyRiseSet(event:EclipseResult){
  const date=new Date(event.peakUtc);
  const obs=new Astronomy.Observer(event.location.latitude,event.location.longitude,event.location.heightMeters);
  const start=new Date(date.getTime()-18*HOUR_MS);
  const find=(body:Astronomy.Body,direction:-1|1)=>{
    const t=Astronomy.SearchRiseSet(body,obs,direction,start,2);
    return t?{utc:t.date.toISOString(),local:localTime(t.date,event.timezoneId)}:null;
  };
  return {sunrise:find(Astronomy.Body.Sun,+1),sunset:find(Astronomy.Body.Sun,-1),
    moonrise:find(Astronomy.Body.Moon,+1),moonset:find(Astronomy.Body.Moon,-1)};
}

/** A synthetic geometry regression, explicitly NOT a real eclipse. */
export function simplifiedLunarContactExample(input={
  sunLongitude:318.5,moonLongitude:138.5,ketuLongitude:134.5,
  sunMotionArcminDay:60,moonMotionArcminDay:790,
  moonDiameterArcmin:32.245,umbraDiameterArcmin:92.333,
  estimatedShearArcmin:21,midpoint:'2026-01-01T17:04:00Z'
}){
  const sum=(input.umbraDiameterArcmin+input.moonDiameterArcmin)/2;
  const diff=Math.abs(input.umbraDiameterArcmin-input.moonDiameterArcmin)/2;
  const b=Math.abs(input.estimatedShearArcmin);
  const speed=Math.abs(input.moonMotionArcminDay-input.sunMotionArcminDay);
  if(speed<=0)throw new RangeError('शून्य सापेक्ष गति');
  const outer=b<=sum?Math.sqrt(Math.max(0,sum*sum-b*b)):null;
  const inner=b<=diff?Math.sqrt(Math.max(0,diff*diff-b*b)):null;
  const mid=new Date(input.midpoint);
  ensureValidAstroDate(mid,'simplifiedLunarContactExample');
  const shift=(distance:number|null,sign:-1|1)=>distance===null?null:
    dateISO(new Date(mid.getTime()+sign*distance/speed*24*HOUR_MS));
  return {synthetic:true,source:'Unattributed Euclidean straight-line/constant-speed illustration',
    classicVerified:false,nonPhysicalCalendar:true,
    centerAngularShearArcmin:b,halfSumArcmin:sum,halfDiffArcmin:diff,
    outerOffsetMinutes:outer===null?null:outer/speed*1440,
    innerOffsetMinutes:inner===null?null:inner/speed*1440,
    contacts:{U1:shift(outer,-1),U2:shift(inner,-1),MAX:dateISO(mid),
      U3:shift(inner,+1),U4:shift(outer,+1)},
    note:'β यहाँ केवल सरलीकृत न्यूनतम केंद्र-दूरी का इनपुट है; इसे हर वास्तविक परिस्थिति में चंद्र अक्षांश न मानें।'};
}
