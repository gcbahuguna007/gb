import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateSiddhantaLunarDiscs,calculateSiddhantaLunarContacts,
  calculateSiddhantaIterativeLunarContacts,
  calculateSiddhantaModernAssistedLunar,
  SIDDHANTA_LUNAR_SOURCE} from '../engine/classicalEclipseEngine.ts';
import {calculateGrahalaghavaLunarEclipse,GRAHALAGHAVA_SOURCE} from '../engine/grahalaghavaEclipseEngine.ts';
import {calculateChoghadiya,parsePanchangTimeDec} from '../engine/muhuratEngine.ts';
import {calculateDailyPanchang,calculateVedicPlanets,type PanchangInfo} from '../engine/astronomy.ts';
import {calculateSudarshanaPositions,calculateSudarshanaHouseMatrix,
  SUDARSHANA_POSITION_SOURCE} from '../engine/specialChakraEngine.ts';

const textInput={sunTrueMotionArcminPerDay:60,sunMeanMotionArcminPerDay:59,
  moonTrueMotionArcminPerDay:800,moonMeanMotionArcminPerDay:790,
  sunRevolutions:4320000,moonRevolutions:57753336};

test('Siddhanta IV 1–5: independently recalculated corrected discs and shadow with proper units',()=>{
  const r=calculateSiddhantaLunarDiscs(textInput);
  const sunCorrected=6500*60/59;
  const sunAtMoon=sunCorrected*4320000/57753336;
  const expectedMoon=(480*800/790)/15;
  // Independent historical derivation: shadow = corrected Earth disc −
  // (corrected Sun disc at Sun's distance − Earth disc) × 480 / 6500.
  const expectedShadow=(1600*800/790-(sunCorrected-1600)*480/6500)/15;
  assert.ok(Math.abs(r.correctedSunYojana-sunCorrected)<1e-9);
  assert.ok(Math.abs(r.sunAtMoonYojana-sunAtMoon)<1e-9);
  assert.ok(Math.abs(r.moonDiameterArcmin-expectedMoon)<1e-10);
  assert.ok(Math.abs(r.umbraDiameterArcmin-expectedShadow)<1e-10);
  assert.ok(r.umbraDiameterArcmin>r.moonDiameterArcmin);
  assert.match(r.source.verses,/1–5/);
  assert.ok(SIDDHANTA_LUNAR_SOURCE.url.includes('1861'));
  assert.throws(()=>calculateSiddhantaLunarDiscs({...textInput,moonMeanMotionArcminPerDay:0}),/धनात्मक/);
  assert.throws(()=>calculateSiddhantaLunarDiscs({...textInput,sunRevolutions:NaN}),/धनात्मक/);
});

test('Siddhanta IV 10–13: symmetric half-duration and disappearance conditions are honest',()=>{
  const discs=calculateSiddhantaLunarDiscs(textInput);
  const mid='2026-03-03T11:30:00Z';
  const r=calculateSiddhantaLunarContacts({
    moonDiameterArcmin:discs.moonDiameterArcmin,umbraDiameterArcmin:discs.umbraDiameterArcmin,
    lunarLatitudeArcmin:18,relativeMotionArcminPerDay:800-60,midpointUtc:mid});
  const sum=(discs.umbraDiameterArcmin+discs.moonDiameterArcmin)/2;
  const difference=(discs.umbraDiameterArcmin-discs.moonDiameterArcmin)/2;
  const outer=60*Math.sqrt(sum**2-18**2)/740;
  const inner=60*Math.sqrt(difference**2-18**2)/740;
  assert.ok(Math.abs(r.outerHalfGhatis!-outer)<1e-10);
  assert.ok(Math.abs(r.innerHalfGhatis!-inner)<1e-10);
  assert.equal(r.precision,'APPROXIMATE_SYMMETRIC');
  assert.equal(r.eclipseKind,'total');
  assert.ok(Date.parse(r.contacts.U1!)<Date.parse(r.contacts.U2!));
  assert.ok(Date.parse(r.contacts.U2!)<Date.parse(r.contacts.MAX!));
  assert.ok(Date.parse(r.contacts.MAX!)<Date.parse(r.contacts.U3!));
  assert.ok(Date.parse(r.contacts.U3!)<Date.parse(r.contacts.U4!));
  const noTotal=calculateSiddhantaLunarContacts({moonDiameterArcmin:30,umbraDiameterArcmin:90,
    lunarLatitudeArcmin:35,relativeMotionArcminPerDay:720});
  assert.equal(noTotal.eclipseKind,'partial');
  assert.equal(noTotal.contacts.U2,null);
  const none=calculateSiddhantaLunarContacts({moonDiameterArcmin:30,umbraDiameterArcmin:90,
    lunarLatitudeArcmin:65,relativeMotionArcminPerDay:720});
  assert.equal(none.eclipseKind,'none');
  assert.equal(none.contacts.U1,null);
  assert.throws(()=>calculateSiddhantaLunarContacts({moonDiameterArcmin:30,umbraDiameterArcmin:90,
    lunarLatitudeArcmin:10,relativeMotionArcminPerDay:0}),/गति/);
  assert.throws(()=>calculateSiddhantaLunarContacts({moonDiameterArcmin:30,umbraDiameterArcmin:90,
    lunarLatitudeArcmin:10,relativeMotionArcminPerDay:720,midpointUtc:'2026-03-03T11:00:00'}),/UTC/);
});

test('Original Grahalaghava 1946 ch.7.3–5: independent anga diameters, shadow and Sthiti',()=>{
  const r=calculateGrahalaghavaLunarEclipse({sunTrueMotionArcminPerDay:58.75,
    moonTrueMotionArcminPerDay:800,lunarLatitudeArcmin:18,midpointUtc:'2026-03-03T11:30:00Z'});
  // Independent JAHH (2021) §6 lists GL solar (Sun motion−55)/5+10,
  // lunar Moon motion/74 and shadow [3/11·Moon + 3·Moon]−8, in angulas.
  const expectedSun=10+(58.75-55)/5;
  const expectedMoon=800/74;
  const expectedShadow=(3+3/11)*expectedMoon-8;
  assert.ok(Math.abs(r.solarBimbaAngula-expectedSun)<1e-12);
  assert.ok(Math.abs(r.lunarBimbaAngula-expectedMoon)<1e-12);
  assert.ok(Math.abs(r.shadowBimbaAngula-expectedShadow)<1e-12);
  const halfSum=(expectedMoon+expectedShadow)/2;
  const shear=18/3;
  const covered=halfSum-shear;
  const independentStithi=Math.sqrt(10*(halfSum+shear)*covered)*5/6/expectedMoon;
  assert.ok(Math.abs(r.outerHalfGhatis!-independentStithi)<1e-12);
  assert.equal(r.kind,'total');
  assert.equal(r.precision,'CLASSICAL_APPROX_SYMMETRIC');
  assert.match(r.source.edition,/1946/);
  assert.ok(GRAHALAGHAVA_SOURCE.url.includes('grahalaghava.7'));
  assert.ok(Date.parse(r.contacts.U1!)<Date.parse(r.contacts.U2!));
  assert.ok(Date.parse(r.contacts.U3!)<Date.parse(r.contacts.U4!));
  // This edition is NOT interchangeable with a different transcription of
  // verse 7.3 using solar bimba = 2×sunMotion/11.
  assert.ok(Math.abs(r.solarBimbaAngula-2*58.75/11)>0.02);
});

test('Independent published GL 2021 table: all 11 Moon diameters agree to one pratyaṅgula',()=>{
  // Uma et al., JAHH 24(1) 2021, Table 5, Moon motion (kalā/day) and
  // Grahalāghava bimba in (aṅgula, pratyaṅgula, third sexagesimal unit).
  const published:[number,number,number,number][]=[
    [857,11,34,52],[842,11,22,42],[827,11,10,32],
    [813,10,59,11],[800,10,48,39],[787,10,38,0],
    [774,10,27,34],[762,10,17,50],[750,10,8,6],
    [738,9,58,22],[727,9,49,27]
  ];
  const deviations:{motion:number;thirdUnit:number}[]=[];
  for(const [motion,a,p,v] of published){
    const actual=calculateGrahalaghavaLunarEclipse({sunTrueMotionArcminPerDay:59,
      moonTrueMotionArcminPerDay:motion,lunarLatitudeArcmin:0});
    const ref=a+p/60+v/3600;
    const deviation=Math.abs(actual.lunarBimbaAngula-ref)*3600;
    deviations.push({motion,thirdUnit:deviation});
    // The 787′ published row prints 10|38|00; direct /74 yields
    // 10|38|06.486..., an evident 6.49-third-unit table discrepancy.
    assert.ok(deviation<60, // one pratyaṅgula = 60 third-unit ticks
      `${motion}: ${actual.lunarBimbaAngula} vs published ${ref}`);
  }
  assert.ok(deviations.every(x=>x.thirdUnit<7));
  assert.ok(Math.abs(deviations.find(x=>x.motion===787)!.thirdUnit-6.486486486)<0.001);
});

test('Grahalaghava: partial/no-contact and impossible motion inputs do not fabricate totality',()=>{
  const input={sunTrueMotionArcminPerDay:60,moonTrueMotionArcminPerDay:790};
  const partial=calculateGrahalaghavaLunarEclipse({...input,lunarLatitudeArcmin:30});
  assert.equal(partial.kind,'partial');
  assert.equal(partial.contacts.U2,null);
  const none=calculateGrahalaghavaLunarEclipse({...input,lunarLatitudeArcmin:100});
  assert.equal(none.kind,'none');
  assert.equal(none.outerHalfGhatis,null);
  assert.throws(()=>calculateGrahalaghavaLunarEclipse({...input,lunarLatitudeArcmin:NaN}),/गतियाँ/);
  assert.throws(()=>calculateGrahalaghavaLunarEclipse({sunTrueMotionArcminPerDay:800,
    moonTrueMotionArcminPerDay:790,lunarLatitudeArcmin:0}),/गति/);
});

test('Siddhanta IV 14–15: separate ingress/egress iterations reproduce constant-data limit',()=>{
  const input={moonDiameterArcmin:32,umbraDiameterArcmin:90,
    lunarLatitudeArcmin:18,relativeMotionArcminPerDay:730,
    midpointUtc:'2026-03-03T11:30:00Z'};
  const reference=calculateSiddhantaLunarContacts(input);
  const r=calculateSiddhantaIterativeLunarContacts(input,()=>({
    moonDiameterArcmin:32,umbraDiameterArcmin:90,
    lunarLatitudeArcmin:18,relativeMotionArcminPerDay:730}),
    {toleranceSeconds:0.01,samplerSource:'constant regression input'});
  assert.equal(r.converged,true);
  assert.equal(r.details.U1.iterations,1);
  assert.equal(r.details.U4.iterations,1);
  for(const key of ['U1','U2','U3','U4'] as const){
    assert.ok(Math.abs(Date.parse(r.contacts[key]!)-Date.parse(reference.contacts[key]!))<=1);
  }
});

test('Siddhanta IV 14–15: changing lunar latitude gives DISTINCT before/after contacts',()=>{
  const input={moonDiameterArcmin:32,umbraDiameterArcmin:90,
    lunarLatitudeArcmin:18,relativeMotionArcminPerDay:730,
    midpointUtc:'2026-03-03T11:30:00Z'};
  const rate=50; // regression-only change in arcminutes per day
  const sampler=(daysFromMiddle:number)=>({
    moonDiameterArcmin:32,umbraDiameterArcmin:90,
    lunarLatitudeArcmin:18+rate*daysFromMiddle,relativeMotionArcminPerDay:730});
  const r=calculateSiddhantaIterativeLunarContacts(input,sampler,
    {toleranceSeconds:0.005,samplerSource:'test linear-latitude data'});
  assert.equal(r.converged,true);
  assert.ok(r.details.U1.iterations>1);
  assert.ok(r.details.U4.iterations>1);
  assert.notEqual(r.details.U1.offsetGhatis,r.details.U4.offsetGhatis);
  assert.ok(r.details.U1.offsetGhatis!>r.details.U4.offsetGhatis!);
  // Independently solve f(ghaṭī)=0 using BISECTION, not the fixed-point iteration.
  const halfSum=(32+90)/2;
  function bisection(side:-1|1){
    let a=0,b=10;
    for(let i=0;i<60;i++){
      const mid=(a+b)/2;
      const beta=18+rate*side*mid/60;
      const f=mid*730/60-Math.sqrt(halfSum**2-beta**2);
      if(f>0)b=mid;else a=mid;
    }
    return (a+b)/2;
  }
  assert.ok(Math.abs(r.details.U1.offsetGhatis!-bisection(-1))*1440<0.01);
  assert.ok(Math.abs(r.details.U4.offsetGhatis!-bisection(1))*1440<0.01);
});

test('Iterative solver fails closed for invalid, impossible or unconverged input',()=>{
  const input={moonDiameterArcmin:32,umbraDiameterArcmin:90,
    lunarLatitudeArcmin:18,relativeMotionArcminPerDay:730,
    midpointUtc:'2026-03-03T11:30:00Z'};
  const impossible=calculateSiddhantaIterativeLunarContacts(input,()=>({
    moonDiameterArcmin:32,umbraDiameterArcmin:90,
    lunarLatitudeArcmin:100,relativeMotionArcminPerDay:730}));
  assert.equal(impossible.contacts.U1,null);
  assert.equal(impossible.converged,false);
  assert.match(impossible.details.U4.reason??'',/ज्यामितीय/);
  const notConverged=calculateSiddhantaIterativeLunarContacts(input,d=>({
    moonDiameterArcmin:32,umbraDiameterArcmin:90,
    lunarLatitudeArcmin:18+50*d,relativeMotionArcminPerDay:730}),
  {maxIterations:1,toleranceSeconds:0.001});
  assert.equal(notConverged.contacts.U1,null);
  assert.equal(notConverged.converged,false);
  assert.throws(()=>calculateSiddhantaIterativeLunarContacts(input,()=>({
    moonDiameterArcmin:32,umbraDiameterArcmin:90,
    lunarLatitudeArcmin:NaN,relativeMotionArcminPerDay:730})),/स्रोतगत/);
  assert.throws(()=>calculateSiddhantaIterativeLunarContacts(input,()=>({
    moonDiameterArcmin:32,umbraDiameterArcmin:90,
    lunarLatitudeArcmin:18,relativeMotionArcminPerDay:730}),
    {maxIterations:0}),/संख्या/);
});

test('Actual 2026 lunar event: OFFLINE modern-supported Siddhanta iteration converges and marks provenance',()=>{
  const oldFetch=globalThis.fetch;
  try{
    globalThis.fetch=(()=>{throw Error('Network forbidden');}) as typeof fetch;
    const r=calculateSiddhantaModernAssistedLunar('2026-03-03T11:34:00Z');
    assert.equal(r.comparisonOnly,true);
    assert.equal(r.precision,'ITERATIVE_CONTACTS_SOURCE_DEPENDENT');
    assert.equal(r.converged,true);
    assert.equal(r.kind,'total');
    assert.ok(r.details.U1.iterations>1);
    assert.ok(r.details.U4.iterations>1);
    assert.ok(r.samplerSource.includes('Astronomy Engine'));
    assert.notEqual(r.details.U1.offsetGhatis,r.details.U4.offsetGhatis);
    assert.ok(Date.parse(r.contacts.U1!)<Date.parse(r.contacts.U2!));
    assert.ok(Date.parse(r.contacts.U2!)<Date.parse(r.contacts.MAX));
    assert.ok(Date.parse(r.contacts.MAX)<Date.parse(r.contacts.U3!));
    assert.ok(Date.parse(r.contacts.U3!)<Date.parse(r.contacts.U4!));
  } finally {globalThis.fetch=oldFetch;}
});

test('Published NASA 2026 lunar contact comparison explicitly records classical-hybrid minute-scale discrepancies',()=>{
  // NASA GSFC, 2026-03-03 Total Lunar Eclipse contact chart (UT).
  // https://eclipse.gsfc.nasa.gov/LEplot/LEplot2001/LE2026Mar03T.pdf
  // The comparison is a *negative accuracy check*: these hybrid contacts
  // MUST NOT be represented as achieving modern 60-second tolerances.
  const expected={U1:'2026-03-03T09:50:00Z',U2:'2026-03-03T11:04:26Z',
    U3:'2026-03-03T12:02:45Z',U4:'2026-03-03T13:17:10Z'} as const;
  const r=calculateSiddhantaModernAssistedLunar('2026-03-03T11:33:37Z');
  assert.equal(r.converged,true);
  const errors=Object.entries(expected).map(([key,reference])=>{
    const actual=r.contacts[key as keyof typeof expected];
    assert.ok(actual,`${key}: classical hybrid contact missing`);
    return {contact:key,errorSeconds:(Date.parse(actual!)-Date.parse(reference))/1000};
  });
  assert.ok(errors.every(x=>x.errorSeconds<0));
  assert.ok(errors.some(x=>Math.abs(x.errorSeconds)>300),
    'Independent NASA comparison must expose the remaining minutes of error');
  assert.ok(errors.some(x=>Math.abs(x.errorSeconds)>60));
});

// Drik Panchang's independent Sun→Sat day/night table:
// https://www.drikpanchang.com/tutorials/muhurat/daily/choghadiya-muhurat.html
test('All seven weekdays: published Choghadiya day/night sequences; night does NOT reuse day cycle',()=>{
  const day=[
    'Udveg,Char,Labh,Amrit,Kaal,Shubh,Rog,Udveg',
    'Amrit,Kaal,Shubh,Rog,Udveg,Char,Labh,Amrit',
    'Rog,Udveg,Char,Labh,Amrit,Kaal,Shubh,Rog',
    'Labh,Amrit,Kaal,Shubh,Rog,Udveg,Char,Labh',
    'Shubh,Rog,Udveg,Char,Labh,Amrit,Kaal,Shubh',
    'Char,Labh,Amrit,Kaal,Shubh,Rog,Udveg,Char',
    'Kaal,Shubh,Rog,Udveg,Char,Labh,Amrit,Kaal'
  ];
  const night=[
    'Shubh,Amrit,Char,Rog,Kaal,Labh,Udveg,Shubh',
    'Char,Rog,Kaal,Labh,Udveg,Shubh,Amrit,Char',
    'Kaal,Labh,Udveg,Shubh,Amrit,Char,Rog,Kaal',
    'Udveg,Shubh,Amrit,Char,Rog,Kaal,Labh,Udveg',
    'Amrit,Char,Rog,Kaal,Labh,Udveg,Shubh,Amrit',
    'Rog,Kaal,Labh,Udveg,Shubh,Amrit,Char,Rog',
    'Labh,Udveg,Shubh,Amrit,Char,Rog,Kaal,Labh'
  ];
  for(let weekday=0;weekday<7;weekday++) {
    const sample={sunrise:'06:30 AM',sunset:'05:30 PM',nextSunrise:'06:31 AM (+1 दिन)',
      vara:{dayNumber:weekday}} as PanchangInfo;
    const r=calculateChoghadiya(sample);
    assert.equal(r.dayChoghadiya.map(x=>x.name).join(','),day[weekday]);
    assert.equal(r.nightChoghadiya.map(x=>x.name).join(','),night[weekday]);
    assert.ok(Math.abs(parsePanchangTimeDec(r.nightChoghadiya[7].endTime)-(24+6+31/60))<0.02);
  }
});

test('Real local sunrise: next-day sunrise is propagated for Choghadiya day/night 8-fold division',()=>{
  const p=calculateDailyPanchang(new Date('2026-11-07T12:00:00Z'),28.6139,77.209,'Asia/Kolkata');
  assert.ok(p.nextSunrise?.includes('दिन'),p.nextSunrise);
  const r=calculateChoghadiya(p);
  assert.equal(r.dayChoghadiya.length,8);
  assert.equal(r.nightChoghadiya.length,8);
  assert.equal(r.nightChoghadiya[0].name,'Labh');
  assert.ok(parsePanchangTimeDec(r.nightChoghadiya.at(-1)?.endTime)>24);
});

test('Published independent Drik New Delhi 2026-11-07: 16 night Choghadiya endpoints within 2 min',()=>{
  const p=calculateDailyPanchang('2026-11-07',28.6139,77.209,'Asia/Kolkata');
  const slots=calculateChoghadiya(p).nightChoghadiya;
  // https://www.drikpanchang.com/muhurat/choghadiya.html
  // Archived observed website table (Sunset 17:32, following sunrise 06:38).
  const starts=['05:32 PM','07:10 PM','08:48 PM','10:27 PM',
    '12:05 AM (+1 दिन)','01:43 AM (+1 दिन)','03:22 AM (+1 दिन)','05:00 AM (+1 दिन)'];
  const ends=['07:10 PM','08:48 PM','10:27 PM','12:05 AM (+1 दिन)',
    '01:43 AM (+1 दिन)','03:22 AM (+1 दिन)','05:00 AM (+1 दिन)','06:38 AM (+1 दिन)'];
  assert.equal(slots.length,8);
  for(let i=0;i<8;i++){
    assert.ok(Math.abs(parsePanchangTimeDec(slots[i].startTime)-parsePanchangTimeDec(starts[i]))<=2/60,
      `start ${i}: ${slots[i].startTime} vs ${starts[i]}`);
    assert.ok(Math.abs(parsePanchangTimeDec(slots[i].endTime)-parsePanchangTimeDec(ends[i]))<=2/60,
      `end ${i}: ${slots[i].endTime} vs ${ends[i]}`);
  }
});

test('Choghadiya does not invent twelve-hour polar sunrise or sunset',()=>{
  const missing={sunrise:'ध्रुवीय दिन',sunset:'ध्रुवीय दिन',isPolarDay:true,
    vara:{dayNumber:0}} as PanchangInfo;
  const r=calculateChoghadiya(missing);
  assert.deepEqual(r,{dayChoghadiya:[],nightChoghadiya:[]});
});

test('BPHS 74.4–7 Sudarshana: three concentric circles agree at all 12 houses',()=>{
  const chart=calculateVedicPlanets(new Date('1990-01-01T12:00:00Z'),28.6139,77.209);
  const circles=calculateSudarshanaPositions(chart.planets,4);
  const matrix=calculateSudarshanaHouseMatrix(chart.planets,4);
  assert.ok(circles&&matrix);
  assert.equal(circles.length,3);
  assert.equal(matrix.length,12);
  assert.deepEqual(circles.map(x=>x.key),['lagna','moon','sun']);
  assert.equal(circles[0].houses[0].sign,4);
  assert.ok(matrix.every((row,i)=>row.house===i+1));
  assert.ok(matrix.every((row,i)=>JSON.stringify(row.lagna)===JSON.stringify(circles[0].houses[i])&&
    JSON.stringify(row.chandra)===JSON.stringify(circles[1].houses[i])&&
    JSON.stringify(row.surya)===JSON.stringify(circles[2].houses[i])));
  assert.ok(SUDARSHANA_POSITION_SOURCE.url.includes('chapter-74'));
  assert.equal(calculateSudarshanaHouseMatrix(chart.planets,12),null);
});
