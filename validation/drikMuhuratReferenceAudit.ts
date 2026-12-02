/** One independently published day-Panchang fixture; the reference is never imported by runtime code. */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { calculateDailyPanchang } from '../src/engine/astronomy.ts';
import { calculateInauspiciousTimings, parsePanchangTimeDec } from '../src/engine/muhuratEngine.ts';

type EventKey = 'sunrise'|'sunset'|'rahuStart'|'rahuEnd'|'yamaStart'|'yamaEnd'|
  'gulikaStart'|'gulikaEnd'|'durmuhurta1Start'|'durmuhurta1End'|
  'durmuhurta2Start'|'durmuhurta2End'|'varjyamStart'|'varjyamEnd'|
  'bhadraStart'|'bhadraEnd';

type DrikReference = {
  sourceURL: string; date: string;
  location: {latitude:number; longitude:number; timezone:string; offsetHours:number};
  expectedTithi: string; expectedNakshatra: string; expectedBhadraVasa:string;
  events: Record<EventKey,string>; timeToleranceMinutes:number;
};

export type DrikMuhuratRow = {
  event: EventKey; expectedHHMM:string; actualHHMM:string;
  absoluteDifferenceMinutes:number; toleranceMinutes:number;
  result:'PASS'|'FAIL'; source:string;
};

const fixture07=JSON.parse(readFileSync(new URL('./drikMuhuratReference.json',import.meta.url),'utf8')) as DrikReference;
const fixture20=JSON.parse(readFileSync(new URL('./drikMuhuratReference2026-11-20.json',import.meta.url),'utf8')) as DrikReference;

const hhmmToMinutes=(hhmm:string):number=>{
  const [hh,mm]=hhmm.split(':').map(Number);
  return hh*60+mm;
};
const timeToHHMM=(dec:number):string=>{
  const minutes=Math.round(dec*60);
  return `${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(((minutes%60)+60)%60).padStart(2,'0')}`;
};

export function buildDrikMuhuratReferenceMatrix(date: '2026-11-07'|'2026-11-20'='2026-11-07'): DrikMuhuratRow[] {
  const fixture=date==='2026-11-07'?fixture07:fixture20;
  const p=calculateDailyPanchang(fixture.date, fixture.location.latitude,
    fixture.location.longitude,fixture.location.offsetHours,fixture.location.timezone);
  const m=calculateInauspiciousTimings(p);
  if (p.tithi.name!==fixture.expectedTithi || p.nakshatra.name!==fixture.expectedNakshatra) {
    throw new Error(`Drik tithi/nakshatra divergence: ${p.tithi.name}, ${p.nakshatra.name}`);
  }
  if (!p.bhadra?.hasBhadra || !p.bhadra.vasaHindi.includes(fixture.expectedBhadraVasa)) {
    throw new Error(`Drik Bhadra-vasa divergence: ${p.bhadra?.vasaHindi ?? 'not calculated'}`);
  }
  const bhadraIsFirst=p.karana.name.includes('Vishti');
  const bhadraIsSecond=!bhadraIsFirst && Boolean(p.karana.secondKarana?.name.includes('Vishti'));
  const start=bhadraIsFirst?p.karana.startTime
    :bhadraIsSecond?p.karana.endTime:p.karana.secondKarana?.endTime;
  const end=bhadraIsFirst?p.karana.endTime
    :bhadraIsSecond?p.karana.secondKarana?.endTime:p.karana.thirdKarana?.endTime;
  const values:Record<EventKey,number>={
    sunrise:parsePanchangTimeDec(p.sunrise), sunset:parsePanchangTimeDec(p.sunset),
    rahuStart:m.rahuKaalWindow.startDec, rahuEnd:m.rahuKaalWindow.endDec,
    yamaStart:m.yamagandaWindow.startDec, yamaEnd:m.yamagandaWindow.endDec,
    gulikaStart:m.gulikaWindow.startDec, gulikaEnd:m.gulikaWindow.endDec,
    durmuhurta1Start:m.durmuhurtaWindows[0].startDec,
    durmuhurta1End:m.durmuhurtaWindows[0].endDec,
    durmuhurta2Start:m.durmuhurtaWindows[1].startDec,
    durmuhurta2End:m.durmuhurtaWindows[1].endDec,
    varjyamStart:m.varjyamWindows[0].startDec,
    varjyamEnd:m.varjyamWindows[0].endDec,
    bhadraStart:parsePanchangTimeDec(start), bhadraEnd:parsePanchangTimeDec(end)
  };
  return (Object.keys(fixture.events) as EventKey[]).map(event=>{
    const expected=fixture.events[event];
    const actual=values[event];
    const difference=Math.abs(actual*60-hhmmToMinutes(expected));
    return {
      event,expectedHHMM:expected,actualHHMM:timeToHHMM(actual),
      absoluteDifferenceMinutes:Number(difference.toFixed(4)),
      toleranceMinutes:fixture.timeToleranceMinutes,
      result:difference<=fixture.timeToleranceMinutes?'PASS':'FAIL',source:fixture.sourceURL
    };
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]) {
  const rows=[...buildDrikMuhuratReferenceMatrix('2026-11-07'),...buildDrikMuhuratReferenceMatrix('2026-11-20')];
  if(process.argv.includes('--write')) {
    writeFileSync(new URL('./drikMuhuratComparisonResults.json',import.meta.url),
      JSON.stringify({references:[fixture07.sourceURL,fixture20.sourceURL],rows},null,2)+'\n');
  }
  console.log(`Drik Panchang 32 endpoints: ${rows.filter(r=>r.result==='PASS').length}/${rows.length} PASS; max ${Math.max(...rows.map(r=>r.absoluteDifferenceMinutes)).toFixed(2)} min`);
  if(rows.some(r=>r.result==='FAIL')) process.exitCode=1;
}
