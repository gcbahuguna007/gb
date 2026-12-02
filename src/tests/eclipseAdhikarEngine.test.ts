import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateUpcomingEclipses,CLASSICAL_SOURCE_REGISTRY,eclipseContactCoordinates,eclipseNearbyRiseSet,
  eclipseTimeModel,lunarShadowGeometry,simplifiedLunarContactExample} from '../engine/eclipseEngine.ts';
import {NASA_ECLIPSE_REFERENCES} from '../../validation/nasaEclipseReference.ts';
import {summarizeNasaEclipseComparison} from '../../validation/nasaEclipseAudit.ts';
import {verifyPublishedEclipseContacts} from '../../validation/nasaUsnoEclipseContactAudit.ts';

test('NASA independently published eclipse TD/Delta-T references: 50 genuine dates, 50 events, 49 kinds, peak max 15 seconds',()=>{
  const r=summarizeNasaEclipseComparison();
  assert.equal(NASA_ECLIPSE_REFERENCES.length,50);
  assert.equal(r.eventMatches,50);
  assert.equal(r.kindMatches,49);
  assert.ok(r.maxAbsoluteDifferenceSeconds<15,r.maxAbsoluteDifferenceSeconds.toString());
  assert.equal(r.byType['lunar-total'].total,10);
  assert.equal(r.byType['lunar-partial'].total,10);
  assert.equal(r.byType['lunar-penumbral'].total,5);
  assert.equal(r.byType['solar-total'].total,10);
  assert.equal(r.byType['solar-annular'].total,10);
  assert.equal(r.byType['solar-partial'].total,5);
  assert.deepEqual(r.rows.filter(x=>!x.matchedKind).map(x=>x.catalog),['09539']);
});

test('NASA lunar 2026 and USNO Fort Worth solar 2024: all 12 independent P/U/C contacts agree to stated limits',()=>{
  const report=verifyPublishedEclipseContacts();
  assert.equal(report.total,12);
  assert.equal(report.passed,12,JSON.stringify(report.rows.filter(x=>!x.passed)));
  assert.equal(report.lunar,7);
  assert.equal(report.solar,5);
  assert.ok(report.maxAbsDifferenceSeconds<60);
});

test('Lunar: 2026 March 3 total eclipse has real P1/U1/U2/MAX/U3/U4/P4 with chronological UTC times',()=>{
  const result=calculateUpcomingEclipses({startUtc:new Date('2026-02-20T00:00:00Z'),
    latitude:28.6139,longitude:77.209,timezoneId:'Asia/Kolkata',countPerType:1});
  const lunar=result.find(x=>x.scope==='lunar-global');
  assert.ok(lunar);
  assert.equal(lunar.kind,'total');
  const seq=['P1','U1','U2','MAX','U3','U4','P4'] as const;
  const moments=seq.map(key=>Date.parse(lunar.contacts[key]?.utc??''));
  assert.ok(moments.every(Number.isFinite));
  assert.ok(moments.every((m,i)=>i===0||m>moments[i-1]));
  assert.ok((lunar.umbralMagnitude??0)>1);
  assert.equal(lunar.contactAvailability.C1.startsWith('N/A'),true);
  assert.equal(lunar.obscuration,1);
  assert.ok(lunar.contacts.U2?.coordinates.moonEclipticLatitude!==undefined);
  assert.ok(lunar.geometry.umbraRadiusArcmin!==null);
});

test('Solar: Dallas 2024-04-08 has real C1, C2, MAX, C3, C4; outside path receives no fabricated local contacts',()=>{
  const start=new Date('2024-04-01T00:00:00Z');
  const texas=calculateUpcomingEclipses({startUtc:start,latitude:32.7767,longitude:-96.797,
    timezoneId:'America/Chicago',countPerType:1}).find(x=>x.scope==='solar-global');
  assert.ok(texas);assert.equal(texas.kind,'total');
  assert.equal(texas.localVisible,true);
  assert.equal(texas.localShadowCrossing,true);
  assert.ok(texas.solarMagnitude!==null&&texas.solarMagnitude>0);
  const times=(['C1','C2','MAX','C3','C4'] as const).map(key=>Date.parse(texas.contacts[key]?.utc??''));
  assert.ok(times.every(Number.isFinite));
  assert.ok(times.every((value,i)=>i===0||value>times[i-1]));
  assert.ok((texas.durationsMinutes.totalOrAnnular??0)>1);
  const india=calculateUpcomingEclipses({startUtc:start,latitude:28.6139,longitude:77.209,
    timezoneId:'Asia/Kolkata',countPerType:1}).find(x=>x.scope==='solar-global');
  assert.ok(india);
  assert.equal(india.localShadowCrossing,false);
  assert.equal(india.contacts.C1,undefined);
  assert.equal(india.contacts.MAX,undefined); // only global peak separately
  assert.equal(india.contactAvailability.C1,'N/A — स्थानीय संपर्क नहीं');
});

test('Ayanamsha changes displayed sidereal rashis but NEVER physical contact times, magnitude or eclipse type',()=>{
  const base={startUtc:new Date('2026-02-18T00:00:00Z'),latitude:28.6139,
    longitude:77.209,timezoneId:'Asia/Kolkata',countPerType:1};
  const a=calculateUpcomingEclipses({...base,ayanamsha:'Lahiri'});
  const b=calculateUpcomingEclipses({...base,ayanamsha:'Raman'});
  assert.deepEqual(a.map(x=>x.peakUtc),b.map(x=>x.peakUtc));
  assert.deepEqual(a.map(x=>x.kind),b.map(x=>x.kind));
  assert.deepEqual(a.map(x=>x.obscuration),b.map(x=>x.obscuration));
  for(let i=0;i<a.length;i++)for(const key of Object.keys(a[i].contacts)){
    const x=a[i].contacts[key as keyof typeof a[number]['contacts']];
    const y=b[i].contacts[key as keyof typeof b[number]['contacts']];
    assert.equal(x?.utc,y?.utc);
  }
  const fixed=new Date('2026-03-03T11:34:00Z');
  const lah=eclipseContactCoordinates(fixed,28.6,77.2,'Lahiri');
  const ram=eclipseContactCoordinates(fixed,28.6,77.2,'Raman');
  assert.equal(lah.sunTropical,ram.sunTropical);
  assert.equal(lah.moonTropical,ram.moonTropical);
  assert.notEqual(lah.moonSidereal,ram.moonSidereal);
});

test('IANA timezone handles DST and negative offsets; UT/TT/DeltaT are explicitly labeled approximate',()=>{
  const utc=new Date('2024-04-08T18:18:29Z');
  const c=eclipseTimeModel(utc,'America/Chicago');
  assert.ok(c.local.includes('13:18:29'),c.local);
  assert.ok(c.deltaTSeconds>50&&c.deltaTSeconds<100);
  assert.ok(c.julianDayTT>c.julianDayUT);
  assert.equal(c.ut1IsApproximate,true);
  assert.throws(()=>eclipseTimeModel(utc,'Earth/Invalid'),/समय क्षेत्र/);
  assert.throws(()=>calculateUpcomingEclipses({startUtc:utc,latitude:99,longitude:0,
    timezoneId:'Asia/Kolkata'}),/अक्षांश|coordinate|range/i);
});

test('Synthetic simplified regression retains explicitly non-physical time and contact radicand guards',()=>{
  const r=simplifiedLunarContactExample();
  assert.equal(r.synthetic,true);
  assert.equal(r.classicVerified,false);
  assert.ok(Math.abs(r.halfSumArcmin-62.289)<1e-8);
  assert.ok(Math.abs(r.halfDiffArcmin-30.044)<1e-8);
  const reference={U1:'2026-01-01T15:08:20Z',U2:'2026-01-01T16:21:38Z',
    U3:'2026-01-01T17:46:22Z',U4:'2026-01-01T18:59:40Z'};
  for(const [key,val] of Object.entries(reference)){
    const got=r.contacts[key as keyof typeof r.contacts];
    assert.ok(got);
    assert.ok(Math.abs(Date.parse(got)-Date.parse(val))<3_000,`${key}: ${got}`);
  }
  const missing=simplifiedLunarContactExample({...{
    sunLongitude:318.5,moonLongitude:138.5,ketuLongitude:134.5,
    sunMotionArcminDay:60,moonMotionArcminDay:790,
    moonDiameterArcmin:32.245,umbraDiameterArcmin:92.333,
    estimatedShearArcmin:45,midpoint:'2026-01-01T17:04:00Z'
  }});
  assert.equal(missing.contacts.U2,null);
  assert.equal(missing.contacts.U3,null);
});

test('Classical registry separates source-backed 1861 Siddhanta and 1946 Grahalaghava from unfinished ephemerides',()=>{
  assert.equal(CLASSICAL_SOURCE_REGISTRY.length,16);
  assert.ok(CLASSICAL_SOURCE_REGISTRY.every(r=>r.grahalaghava!=='VERIFIED'));
  assert.ok(CLASSICAL_SOURCE_REGISTRY.every(r=>r.suryaSiddhanta!=='VERIFIED'));
  const partial=CLASSICAL_SOURCE_REGISTRY.filter(r=>r.suryaSiddhanta==='PARTIAL');
  const grahaPartial=CLASSICAL_SOURCE_REGISTRY.filter(r=>r.grahalaghava==='PARTIAL');
  assert.equal(partial.length,12);
  assert.equal(grahaPartial.length,12);
  assert.ok(grahaPartial.every(r=>r.grahalaghavaEdition?.includes('1946')&&r.grahalaghavaVerse));
  assert.ok(partial.every(r=>r.verse&&r.edition&&r.verifiedScope));
  assert.equal(CLASSICAL_SOURCE_REGISTRY.find(r=>r.text==='विक्षेप एवं चंद्र शर')?.suryaSiddhanta,'UNVERIFIED');
  const g=lunarShadowGeometry(new Date('2026-03-03T11:34:00Z'));
  assert.ok(g.umbraRadiusArcmin>g.moonRadiusArcmin);
  assert.ok(g.umbralMagnitude>1);
});

test('Offline: real lunar and solar contacts, horizon crossings, and positions compute with fetch disabled',()=>{
  const originalFetch=globalThis.fetch;
  const originalXHR=(globalThis as {XMLHttpRequest?:unknown}).XMLHttpRequest;
  try{
    globalThis.fetch=(()=>{throw Error('Network access prohibited in eclipse offline test');}) as typeof fetch;
    (globalThis as {XMLHttpRequest?:unknown}).XMLHttpRequest=undefined;
    const r=calculateUpcomingEclipses({startUtc:new Date('2026-02-18T00:00:00Z'),
      latitude:28.6139,longitude:77.209,timezoneId:'Asia/Kolkata',countPerType:1});
    assert.equal(r.length,2);
    assert.ok(r.every(x=>x.peakUtc.endsWith('Z')));
    assert.ok(r.flatMap(x=>Object.values(x.contacts)).every(c=>c.coordinates.sunSidereal>=0));
    const horizon=eclipseNearbyRiseSet(r[0]);
    assert.ok(horizon.sunrise&&horizon.sunset&&horizon.moonrise&&horizon.moonset);
  }finally{
    globalThis.fetch=originalFetch;
    (globalThis as {XMLHttpRequest?:unknown}).XMLHttpRequest=originalXHR;
  }
});
