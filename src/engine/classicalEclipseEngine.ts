/**
 * सूर्यसिद्धान्त चतुर्थाध्याय (चन्द्रग्रहण) — source-traceable formula layer.
 *
 * Bapudeva Sastri, 1861 English translation, pp. 41–44, chapter IV:
 * verses 1–5 (discs and terrestrial shadow), 10–13 (grasa and half-duration),
 * 16–17 (contact names/times). Original edition may differ in interpretation.
 * https://en.wikisource.org/wiki/Page:English_translation_of_the_Surya_Siddhanta_and_the_Siddhanta_Siromani_by_Sastri,_1861.djvu/51
 * https://en.wikisource.org/wiki/Page:English_translation_of_the_Surya_Siddhanta_and_the_Siddhanta_Siromani_by_Sastri,_1861.djvu/52
 * https://en.wikisource.org/wiki/Page:English_translation_of_the_Surya_Siddhanta_and_the_Siddhanta_Siromani_by_Sastri,_1861.djvu/53
 *
 * This is NOT an independently realized traditional ephemeris: true/mean
 * daily motions, position at syzygy, and lunar latitude are externally supplied.
 * The basic symmetric half-duration neglects the separate ingress/egress
 * iterative corrections of verses 14–15. The optional iterative solver below
 * samples externally supplied time-dependent latitude and motions at each
 * contact (the source's iterative PRINCIPLE). Its astronomical correctness is
 * limited by the supplied sampler and is not an independent classical ephemeris.
 * A distinct, partially source-verified Grahalaghava formula module lives in
 * grahalaghavaEclipseEngine.ts. Its unresolved procedures must not be silently
 * substituted with this Sūryasiddhānta method.
 */
import * as Astronomy from 'astronomy-engine';

export const SIDDHANTA_LUNAR_SOURCE = {
  work: 'सूर्यसिद्धान्त',
  edition: 'Bāpūdeva Śāstrī, English translation (1861), chapter IV, pages 41–44',
  chapter: 'IV — चन्द्रग्रहणाधिकार',
  verses: '1–5, 10–17 (14–15 via explicit iterative sampler)',
  url: 'https://en.wikisource.org/wiki/Page:English_translation_of_the_Surya_Siddhanta_and_the_Siddhanta_Siromani_by_Sastri,_1861.djvu/51',
  caveat: 'मूल सूत्र लागू हैं; 14–15 का संपर्कवार परिष्कार पुनरावृत्त sampler पर निर्भर है। पूर्ण पारंपरिक ग्रह-गणना अभी शेष है।',
} as const;

const SUN_DIAMETER_YOJANA = 6500;
const MOON_DIAMETER_YOJANA = 480;
const EARTH_DIAMETER_YOJANA = 1600;
const YOJANA_PER_ARCMIN_AT_MOON = 15;

export type SiddhantaDiscInput = {
  sunTrueMotionArcminPerDay: number;
  sunMeanMotionArcminPerDay: number;
  moonTrueMotionArcminPerDay: number;
  moonMeanMotionArcminPerDay: number;
  sunRevolutions: number;
  moonRevolutions: number;
};

/** Ch. IV 1–5. The Sun's disc scaled to lunar distance is for apparent diameter;
 * the shadow subtraction uses the rectified Sun diameter at its own distance
 * compared against Earth's 1600-yojana diameter, not Sun-at-Moon diameter.
 * See original 1861 translated Sanskrit and the 2021 JAHH comparative study
 * "Diameters of the Sun, Moon and Earth's shadow" for the sign convention.
 */
export function calculateSiddhantaLunarDiscs(input: SiddhantaDiscInput) {
  for (const [name, value] of Object.entries(input)) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new RangeError(`सूर्यसिद्धान्त: ${name} धनात्मक एवं सीमित होना चाहिए।`);
    }
  }
  const correctedSunYojana = SUN_DIAMETER_YOJANA * input.sunTrueMotionArcminPerDay / input.sunMeanMotionArcminPerDay;
  const correctedMoonYojana = MOON_DIAMETER_YOJANA * input.moonTrueMotionArcminPerDay / input.moonMeanMotionArcminPerDay;
  const sunAtMoonYojana = correctedSunYojana * input.sunRevolutions / input.moonRevolutions;
  const correctedEarthYojana = EARTH_DIAMETER_YOJANA * input.moonTrueMotionArcminPerDay / input.moonMeanMotionArcminPerDay;
  // Ch. IV 4–5: corrected Earth diameter less (corrected Sun − Earth)
  // times lunar/solar mean diameter ratio. Both denominators in YOJANAS.
  if(correctedSunYojana<=EARTH_DIAMETER_YOJANA){
    throw new RangeError('सूर्यसिद्धान्त: सूर्य स्पष्ट व्यास पृथ्वी व्यास से बड़ा अपेक्षित है।');
  }
  const shadowYojana = correctedEarthYojana -
    (correctedSunYojana - EARTH_DIAMETER_YOJANA) * MOON_DIAMETER_YOJANA / SUN_DIAMETER_YOJANA;
  if (shadowYojana <= 0) {
    throw new RangeError('सूर्यसिद्धान्त: ऋणात्मक/शून्य भूभा — इनपुट या संस्करण-संगति जाँचें।');
  }
  return {
    correctedSunYojana, correctedMoonYojana, sunAtMoonYojana, correctedEarthYojana,
    moonDiameterArcmin: correctedMoonYojana / YOJANA_PER_ARCMIN_AT_MOON,
    sunDiameterAtMoonArcmin: sunAtMoonYojana / YOJANA_PER_ARCMIN_AT_MOON,
    umbraDiameterArcmin: shadowYojana / YOJANA_PER_ARCMIN_AT_MOON,
    shadowYojana,
    source: SIDDHANTA_LUNAR_SOURCE,
    note: 'अंश: कला; रेखीय मान: योजन। यह शास्त्रीय मॉडल है, आधुनिक पृथ्वी-छाया या संपर्क समय का विकल्प नहीं।',
  };
}

export type SiddhantaContactInput = {
  moonDiameterArcmin: number;
  umbraDiameterArcmin: number;
  /** Signed lunar latitude at geocentric opposition, not a generic modern
   * minimum Sun–Moon shadow-centre distance. */
  lunarLatitudeArcmin: number;
  /** Relative daily longitudinal motion of Moon with respect to Sun. */
  relativeMotionArcminPerDay: number;
  midpointUtc?: string;
};

/** Ch. IV 10–13, 16–17, symmetric first approximation. */
export function calculateSiddhantaLunarContacts(input: SiddhantaContactInput) {
  const {moonDiameterArcmin:m,umbraDiameterArcmin:u,
    lunarLatitudeArcmin:beta,relativeMotionArcminPerDay:v}=input;
  if (![m,u,beta,v].every(Number.isFinite) || m <= 0 || u <= 0 || v <= 0) {
    throw new RangeError('सूर्यसिद्धान्त: व्यास, विक्षेप और सापेक्ष गति के मान जाँचें।');
  }
  const halfSumArcmin=(u+m)/2;
  const halfDifferenceArcmin=Math.abs(u-m)/2;
  const impactArcmin=Math.abs(beta);
  const outerRadicand=halfSumArcmin**2-impactArcmin**2;
  const innerRadicand=halfDifferenceArcmin**2-impactArcmin**2;
  const eclipseKind=outerRadicand<0?'none':innerRadicand>=0&&u>m?'total':'partial';
  const outerHalfGhatis=outerRadicand>=0?60*Math.sqrt(outerRadicand)/v:null;
  const innerHalfGhatis=innerRadicand>=0&&u>m?60*Math.sqrt(innerRadicand)/v:null;
  const magnitude=Math.max(0,(halfSumArcmin-impactArcmin)/m);
  let midpointMs:number|null=null;
  if(input.midpointUtc!==undefined) {
    if (!/Z$/.test(input.midpointUtc))throw new RangeError('सूर्यसिद्धान्त: UTC समय Z सहित होना चाहिए।');
    midpointMs=Date.parse(input.midpointUtc);
    if(!Number.isFinite(midpointMs))throw new RangeError('सूर्यसिद्धान्त: अवैध UTC मध्यकाल।');
  }
  const offsetTime=(ghatis:number|null,sign:-1|1)=>
    ghatis===null||midpointMs===null?null:new Date(midpointMs+sign*ghatis*24*60_000).toISOString();
  return {
    eclipseKind,
    halfSumArcmin,halfDifferenceArcmin,impactArcmin,
    umbralMagnitude:magnitude,
    outerHalfGhatis,innerHalfGhatis,
    outerHalfMinutes:outerHalfGhatis===null?null:outerHalfGhatis*24,
    innerHalfMinutes:innerHalfGhatis===null?null:innerHalfGhatis*24,
    contacts: {
      U1:offsetTime(outerHalfGhatis,-1),
      U2:offsetTime(innerHalfGhatis,-1),
      MAX:midpointMs===null?null:new Date(midpointMs).toISOString(),
      U3:offsetTime(innerHalfGhatis,1),
      U4:offsetTime(outerHalfGhatis,1),
    },
    source:SIDDHANTA_LUNAR_SOURCE,
    precision:'APPROXIMATE_SYMMETRIC' as const,
    note:'श्लोक 12–13 का स्थिर गति सन्निकटन; श्लोक 14–15 का असममित iterative परिष्कार लागू नहीं। चंद्र अक्षांश यहाँ उपयुक्त शास्त्रीय विरोध-क्षण पर लेना अनिवार्य है।',
  };
}

/** Explicit time-sensitive classical inputs at a proposed contact time.
 * β and motions must come from a declared, trustworthy historical or modern
 * source, not from a hard-coded constant or interpolated fictional eclipse. */
export type SiddhantaContactSample={
  lunarLatitudeArcmin:number;
  relativeMotionArcminPerDay:number;
  moonDiameterArcmin:number;
  umbraDiameterArcmin:number;
};
export type SiddhantaContactSampler=(daysFromMidpoint:number)=>SiddhantaContactSample;

export type SiddhantaIterationStep={
  iteration:number;proposedOffsetGhatis:number;
  lunarLatitudeArcmin:number;
  relativeMotionArcminPerDay:number;
  revisedOffsetGhatis:number|null;
  differenceSeconds:number|null;
};

/** Sūryasiddhānta IV.14–15: separately iterate *before* and *after* parvānta.
 * Each iteration resamples the lunar latitude and disc dimensions at that
 * trial contact; previous symmetric half-duration is only the initial guess.
 * This is an iterative FIRST-ORDER classical geometry solver, not a numerical
 * 3-D ephemeris eclipse contact solver. The caller owns sampler provenance.
 */
export function calculateSiddhantaIterativeLunarContacts(
  input:SiddhantaContactInput & {midpointUtc:string},
  sample:SiddhantaContactSampler,
  options?:{toleranceSeconds?:number;maxIterations?:number;samplerSource?:string}
){
  const toleranceSeconds=options?.toleranceSeconds??0.1;
  const maxIterations=options?.maxIterations??30;
  if(!Number.isFinite(toleranceSeconds)||toleranceSeconds<=0||
      !Number.isInteger(maxIterations)||maxIterations<1||maxIterations>200){
    throw new RangeError('सूर्यसिद्धान्त: पुनरावृत्ति की सहनसीमा/संख्या अमान्य है।');
  }
  const midpointMs=Date.parse(input.midpointUtc);
  if(!/Z$/.test(input.midpointUtc)||!Number.isFinite(midpointMs)){
    throw new RangeError('सूर्यसिद्धान्त: वैध Z-सहित UTC मध्यकाल चाहिए।');
  }
  const initial=calculateSiddhantaLunarContacts(input);
  type Phase='outer'|'inner';
  function iterate(phase:Phase,side:-1|1){
    let gh=phase==='outer'?initial.outerHalfGhatis:initial.innerHalfGhatis;
    const trace:SiddhantaIterationStep[]=[];
    if(gh===null)return {offsetGhatis:null,utc:null,converged:false,iterations:0,trace,reason:'N/A — यह चरण नहीं बनता'};
    for(let i=0;i<maxIterations;i++){
      const state=sample(side*gh/60); // 60 ghaṭikās = one solar day
      if(!state||![state.lunarLatitudeArcmin,state.relativeMotionArcminPerDay,
        state.moonDiameterArcmin,state.umbraDiameterArcmin].every(Number.isFinite)||
        state.relativeMotionArcminPerDay<=0||state.moonDiameterArcmin<=0||state.umbraDiameterArcmin<=0){
        throw new RangeError('सूर्यसिद्धान्त: संपर्क-समय के लिए वैध, स्रोतगत शर/गति/बिंब नहीं मिले।');
      }
      const radius=phase==='outer'
        ?(state.moonDiameterArcmin+state.umbraDiameterArcmin)/2
        : (state.umbraDiameterArcmin-state.moonDiameterArcmin)/2;
      const radicand=radius**2-state.lunarLatitudeArcmin**2;
      if(radius<0||radicand<0){
        return {offsetGhatis:null,utc:null,converged:false,iterations:i+1,trace,
          reason:'N/A — परिष्कृत समय पर संपर्क का ज्यामितीय अस्तित्व नहीं'};
      }
      const revised=60*Math.sqrt(radicand)/state.relativeMotionArcminPerDay;
      const differenceSeconds=Math.abs(revised-gh)*24*60;
      trace.push({iteration:i+1,proposedOffsetGhatis:gh,
        lunarLatitudeArcmin:state.lunarLatitudeArcmin,
        relativeMotionArcminPerDay:state.relativeMotionArcminPerDay,
        revisedOffsetGhatis:revised,differenceSeconds});
      gh=revised;
      if(differenceSeconds<=toleranceSeconds){
        return {offsetGhatis:gh,utc:new Date(midpointMs+side*gh*24*60_000).toISOString(),
          converged:true,iterations:i+1,trace,reason:null};
      }
    }
    // Never label a contact accurate if a solver failed to converge.
    return {offsetGhatis:null,utc:null,converged:false,iterations:maxIterations,trace,
      reason:'N/A — पुनरावृत्ति निर्धारित सीमा तक स्थिर नहीं हुई'};
  }
  const U1=iterate('outer',-1);
  const U4=iterate('outer',1);
  const U2=iterate('inner',-1);
  const U3=iterate('inner',1);
  const contacts={U1:U1.utc,U2:U2.utc,MAX:new Date(midpointMs).toISOString(),U3:U3.utc,U4:U4.utc};
  const available=[U1,U2,U3,U4].filter(x=>x.utc!==null);
  const ordered=available.length===0||
    (U1.utc!==null&&U4.utc!==null&&Date.parse(U1.utc)<midpointMs&&midpointMs<Date.parse(U4.utc)&&
      (U2.utc===null||Date.parse(U1.utc)<Date.parse(U2.utc))&&
      (U3.utc===null||Date.parse(U3.utc)<Date.parse(U4.utc)));
  if(!ordered)throw new RangeError('सूर्यसिद्धान्त: परिष्कृत संपर्क-क्रम असंगत है।');
  return {
    contacts,details:{U1,U2,U3,U4},
    outerSymmetricBaseGhatis:initial.outerHalfGhatis,
    innerSymmetricBaseGhatis:initial.innerHalfGhatis,
    kind:initial.eclipseKind,
    converged:available.length>0&&[U1,U4].every(x=>x.converged)&&
      (initial.innerHalfGhatis===null||[U2,U3].every(x=>x.converged)),
    source:SIDDHANTA_LUNAR_SOURCE,
    samplerSource:options?.samplerSource??'UNSPECIFIED_EXTERNAL_DATA',
    precision:'ITERATIVE_CONTACTS_SOURCE_DEPENDENT' as const,
    note:'प्रवेश एवं मोक्ष में अलग समय पर शर/गति/बिंब पुनर्गणित। यह सूर्यसिद्धान्त की पुनरावृत्ति-प्रक्रिया है; स्रोत-प्रमाणित पारंपरिक ग्रह-स्पष्ट गणित के बिना इसकी वास्तविक खगोलीय सेकंड-शुद्धता प्रमाणित नहीं।',
  };
}

/** Optional OFFLINE modern ephemeris as a declared data supplier for the
 * ancient formula. This is a HYBRID comparison, never a classical independent
 * reconstruction. Great-eclipse peak ≠ necessarily exact parvānta. */
export function calculateSiddhantaModernAssistedLunar(midpointUtc:string){
  const ms=Date.parse(midpointUtc);
  if(!/Z$/.test(midpointUtc)||!Number.isFinite(ms)){
    throw new RangeError('सूर्यसिद्धान्त तुलना: वैध UTC ग्रहण-मध्य चाहिए।');
  }
  const meanSunArcminDay=58+58/60;
  const meanMoonArcminDay=790+35/60;
  const revolutionsSun=4_320_000;
  const revolutionsMoon=57_753_336;
  const angularMotion=(a:number,b:number)=>(((b-a+540)%360)-180)*60;
  const sampler:SiddhantaContactSampler=(daysFromMidpoint)=>{
    const t=ms+daysFromMidpoint*86400_000;
    const before=new Date(t-43200_000),after=new Date(t+43200_000);
    const sunMotion=angularMotion(Astronomy.SunPosition(before).elon,Astronomy.SunPosition(after).elon);
    const moonMotion=angularMotion(Astronomy.EclipticGeoMoon(before).lon,Astronomy.EclipticGeoMoon(after).lon);
    const moonLat=Astronomy.EclipticGeoMoon(new Date(t)).lat*60;
    const discs=calculateSiddhantaLunarDiscs({
      sunTrueMotionArcminPerDay:sunMotion,sunMeanMotionArcminPerDay:meanSunArcminDay,
      moonTrueMotionArcminPerDay:moonMotion,moonMeanMotionArcminPerDay:meanMoonArcminDay,
      sunRevolutions:revolutionsSun,moonRevolutions:revolutionsMoon
    });
    return {lunarLatitudeArcmin:moonLat,relativeMotionArcminPerDay:moonMotion-sunMotion,
      moonDiameterArcmin:discs.moonDiameterArcmin,umbraDiameterArcmin:discs.umbraDiameterArcmin};
  };
  const initial=sampler(0);
  const calculated=calculateSiddhantaIterativeLunarContacts({...initial,midpointUtc},sampler,{
    toleranceSeconds:0.1,maxIterations:30,
    samplerSource:'Astronomy Engine geocentric ECT lunar latitude + finite-difference velocities (hybrid, offline)'
  });
  return {...calculated,meanSpeedReference:'Sūryasiddhānta motions: Sun 58′58″/day, Moon 790′35″/day; revolutions 4,320,000 / 57,753,336',
    comparisonOnly:true as const,
    caveat:'इनपुट आधुनिक Astronomy Engine से आए हैं। सूर्यसिद्धान्त की अलग पारंपरिक ग्रह-स्पष्ट गणना नहीं; Greatest Eclipse को पर्वान्त का सटीक पर्याय न मानें; NASA contact सटीकता सिद्ध नहीं।'};
}
