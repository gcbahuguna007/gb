import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  toAsciiDigits, toHindiDigits, parseEnglishDate, resolveFinderWindow,
  matchesFinderCriteria, toFinderResult, finderDates
} from '../engine/panchangDateFinderEngine.ts';

const criteria = (mode = 'combined', overrides = {}) => ({
  mode, englishDate:'', vikramSamvat:'', vikramTradition:'Chaitradi',
  solarMonth:'', sauraPravishte:'', solarConvention:'NorthIndiaPravishte',
  lunarMonth:'', lunarConvention:'Purnimanta', lunarMonthKind:'',
  paksha:'', tithi:'', weekday:'', yearFrom:'', yearTo:'', ...overrides
});
// Deterministic matching fixtures ONLY, never shown as astronomical results in the app.
const fixture = {
  tithi:{ number: 22, paksha:'Krishna', hindiName:'सप्तमी', pakshaHindi:'कृष्ण' },
  vara:{ dayNumber:3, hindiName:'बुधवार' }, sunrise:'06:30',
  samvat:{ vikramSamvat:2083, gujaratiVikramSamvat:2082, masaPurnimanta:'कार्तिक', masaAmavasyanta:'आश्विन' },
  sauraVivaran:{ conventions:{
    NorthIndiaPravishte:{ sauraMasaIndex:6, sauraMasaHindi:'तुला (कार्तिक सौर)', dayOfMonth:9 },
    OdiaSunrise:{ sauraMasaIndex:6, sauraMasaHindi:'तुला (कार्तिक सौर)', dayOfMonth:8 }
  } },
  astronomicalTimestamps:{ hinduSunriseObserved:true, sunriseObserved:true, nextSunriseObserved:true, sunsetObserved:true,
    hinduSunriseMs:Date.UTC(2026,10,21,1), nextSunriseMs:Date.UTC(2026,10,22,1),
    tithiEndMs:Date.UTC(2026,10,21,22), nextTithiEndMs:Date.UTC(2026,10,22,20), timezoneId:'Asia/Kolkata' }
};

test('Unicode Hindi and English digit normalization', () => {
  assert.equal(toAsciiDigits('२०८३ ١٢'), '2083 12');
  assert.equal(toHindiDigits('2026-11-21'), '२०२६-११-२१');
});
test('Gregorian parser validates leap-day and accepts Hindi input', () => {
  assert.equal(parseEnglishDate('२९/०२/२०२४'), '2024-02-29');
  assert.equal(parseEnglishDate('2026-11-21'), '2026-11-21');
  assert.throws(() => parseEnglishDate('२९/०२/२०२६'), /कैलेंडर तारीख मौजूद नहीं/);
  assert.throws(() => parseEnglishDate('1900-02-29'), /कैलेंडर तारीख मौजूद नहीं/);
  assert.throws(() => parseEnglishDate('2026-13-01'), /अमान्य/);
});
test('Gregorian mode is a single valid day', () => {
  const w=resolveFinderWindow(criteria('gregorian',{englishDate:'२१/११/२०२६'}),2026);
  assert.deepEqual([...finderDates(w)], ['2026-11-21']);
});
test('Empty details are unknown; combined search must have a constraint', () => {
  assert.throws(() => resolveFinderWindow(criteria(), 2026), /कम-से-कम एक/);
  assert.equal(resolveFinderWindow(criteria('combined',{weekday:'०'}),2026).startYear,2026);
});
test('When no year range is given, calendar year is explicit fallback; Vikram derives candidate years only', () => {
  assert.deepEqual([resolveFinderWindow(criteria('solar',{solarMonth:'6'}),2026).startYear,
    resolveFinderWindow(criteria('solar',{solarMonth:'6'}),2026).endYear], [2026,2026]);
  const v = resolveFinderWindow(criteria('solar',{solarMonth:'6',vikramSamvat:'२०८३'}),2026);
  assert.deepEqual([v.startYear,v.endYear], [2026,2027]);
  assert.equal([...finderDates(v)].length, 365*2);
});
test('Unbounded search, invalid year and one-sided range fail explicitly', () => {
  assert.throws(()=>resolveFinderWindow(criteria('lunar',{tithi:'7',yearFrom:'2026',yearTo:'2028'}),2026),/अधिकतम दो/);
  assert.throws(()=>resolveFinderWindow(criteria('lunar',{tithi:'7',yearFrom:'2026'}),2026),/दोनों वर्ष/);
  assert.throws(()=>resolveFinderWindow(criteria('lunar',{tithi:'16'}),2026),/तिथि/);
});
test('Solar and lunar calendars use separate fields and regional choices', () => {
  assert.ok(matchesFinderCriteria(fixture,criteria('solar',{solarMonth:'6',sauraPravishte:'९'})));
  assert.ok(!matchesFinderCriteria(fixture,criteria('solar',{solarMonth:'6',sauraPravishte:'८'})));
  assert.ok(matchesFinderCriteria(fixture,criteria('solar',{solarMonth:'6',sauraPravishte:'८',solarConvention:'OdiaSunrise'})));
  assert.ok(!matchesFinderCriteria(fixture,criteria('solar',{solarMonth:'5',sauraPravishte:'9'})));
  assert.ok(matchesFinderCriteria(fixture,criteria('lunar',{lunarMonth:'कार्तिक',lunarConvention:'Purnimanta',paksha:'Krishna',tithi:'७'})));
  assert.ok(!matchesFinderCriteria(fixture,criteria('lunar',{lunarMonth:'कार्तिक',lunarConvention:'Amanta'})));
  assert.ok(matchesFinderCriteria(fixture,criteria('lunar',{lunarMonth:'आश्विन',lunarConvention:'Amanta'})));
});
test('Vikram tradition, weekday and partial intersection are all constraints', () => {
  assert.ok(matchesFinderCriteria(fixture,criteria('combined',{vikramSamvat:'२०८३',weekday:'३',solarMonth:'6',lunarMonth:'कार्तिक'})));
  assert.ok(!matchesFinderCriteria(fixture,criteria('combined',{vikramSamvat:'२०८३',vikramTradition:'GujaratiKartikadi'})));
  assert.ok(matchesFinderCriteria(fixture,criteria('combined',{vikramSamvat:'२०८२',vikramTradition:'GujaratiKartikadi'})));
  assert.ok(!matchesFinderCriteria(fixture,criteria('combined',{weekday:'4'})));
});
test('Adhika and kshaya are never silently conflated with normal lunar month', () => {
  assert.ok(matchesFinderCriteria(fixture,criteria('lunar',{lunarMonth:'कार्तिक',lunarMonthKind:'normal'})));
  const adhika={...fixture,samvat:{...fixture.samvat, masaPurnimanta:'अधिक कार्तिक'}};
  assert.ok(matchesFinderCriteria(adhika,criteria('lunar',{lunarMonth:'कार्तिक',lunarMonthKind:'adhika'})));
  assert.ok(!matchesFinderCriteria(adhika,criteria('lunar',{lunarMonth:'कार्तिक',lunarMonthKind:'normal'})));
});
test('No inferred solar day or unavailable sunrise may be presented as a result', () => {
  const request=criteria('solar',{solarMonth:'6'});
  assert.throws(()=>toFinderResult({...fixture,sauraVivaran:undefined},'2026-11-21',request),/उपलब्ध नहीं/);
  assert.throws(()=>toFinderResult({...fixture,astronomicalTimestamps:{hinduSunriseObserved:false}},'2026-11-21',request),/सूर्योदय उपलब्ध नहीं/);
  const found=toFinderResult(fixture,'2026-11-21',request);
  assert.equal(found.sauraPravishte,9);
  assert.equal(found.lunarMonth,'कार्तिक');
});
test('Only dedicated Worker creates astronomical results, source integration keeps existing calendar and Back', () => {
  const view=readFileSync('src/components/DailyPanchangView.tsx','utf8');
  const finder=readFileSync('src/components/PanchangDateFinder.tsx','utf8');
  const worker=readFileSync('src/engine/panchangDateFinder.worker.ts','utf8');
  assert.match(view,/data-testid="panchang-finder-btn"/);
  assert.doesNotMatch(view,/data-testid="compact-date-selection-popup"/);
  assert.match(view,/onOpenDailyPanchang=\{\(match\) =>/);
  assert.match(view,/setSauraDayConvention\(underlyingSolarConvention\(match\.calendarProfile\.sankrantiDayRule\)\)/);
  assert.match(view,/if \(isFinderOpen\)[\s\S]*?e\.preventDefault\(\)/);
  for (const name of ['gregorian','solar','lunar','combined']) assert.match(finder,new RegExp(`id: '${name}'`));
  assert.match(worker,/calculateDailyPanchang\(/);
  assert.match(worker,/findFinderTithiMatch/);
  assert.doesNotMatch(worker,/dashaEngine|KundliManager|pdfGenerator|fetch\(/);
});
