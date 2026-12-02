import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { resolveVerifiedIshtakala } from '../engine/phase375SunriseIshtakala.mjs';

const engine = readFileSync(new URL('../engine/kundliPanchangVivaranEngine.ts', import.meta.url), 'utf8');
const astro = readFileSync(new URL('../engine/astronomy.ts', import.meta.url), 'utf8');

function between(source, from, until) {
  const start = source.indexOf(from);
  const end = source.indexOf(until, start + from.length);
  assert.ok(start >= 0 && end > start, `${from} → ${until} must exist in source`);
  return source.slice(start, end);
}
const hinduSource = between(astro, '  const civilDayOfWeek = new Date(Date.UTC(targetYear', '  // 3. Nakshatra');
const civilSource = between(engine, '  const civilWeekdayIdx = new Date(', '  // Place clean display');
const elapsedSource = between(engine, '  const verifiedIshta = resolveVerifiedIshtakala({', '  // Dinamana & Ratrimana').replace('const ishtakalaGp: GhatiPalaValue =', 'const ishtakalaGp =');
const janmaRows = between(engine, '  const section1Fields: KeyValueField[] = [', '  // Section 2:');
const HINDU_WEEKDAYS = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];

function atBirth(year, month, day, hour, minute=0, sunriseHour=6) {
  const birth = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const sunrise = new Date(Date.UTC(year, month - 1, day, sunriseHour));
  const prior = new Date(sunrise.getTime() - 86_400_000);
  const context = {Date, resolveVerifiedIshtakala, targetYear:year, targetMonth:month, targetDay:day,
    dateInput:birth, sunriseEvent:{date:sunrise}, hinduSunriseEvent:{date:sunrise}, HINDU_WEEKDAYS,
    ts:{sunriseMs:sunrise.getTime(),prevSunriseMs:prior.getTime(),sunriseObserved:true,previousSunriseObserved:true,
      hinduSunriseMs:sunrise.getTime(),previousHinduSunriseMs:prior.getTime(),
      hinduSunriseObserved:true,previousHinduSunriseObserved:true},
    formatGhatiPalaColon:(ghati,pala)=>`${String(ghati).padStart(2,"0")}: ${String(pala).padStart(2,"0")}`,
    localDetails:{year,month,day},
    birthUtcMs:birth.getTime(), sunriseUtcMs:sunrise.getTime(), prevSunriseUtcMs:prior.getTime(),
    msToGhatiPala:ms=>{
      const totalPalas=Math.round(Math.max(0,ms)/24_000);
      return {ghati:Math.floor(totalPalas/60),pala:totalPalas%60,totalPalas};
    }
  };
  const hindu = vm.runInNewContext(`${hinduSource}\n({hindu:VARA_NAMES[hinduDayOfWeek].hindiName,isBeforeSunrise})`,context);
  context.panchang={vara:{hindiName:hindu.hindu}};
  context.verifiedIshta = resolveVerifiedIshtakala({birthUtcMs:birth.getTime(),sunriseUtcMs:sunrise.getTime(),
    previousSunriseUtcMs:prior.getTime(),sunriseObserved:true,previousSunriseObserved:true});
  const civil = vm.runInNewContext(`${civilSource}\n({civilWeekdayHindi,hinduVaraHindi})`,context);
  const elapsed = vm.runInNewContext(`${elapsedSource}\n({ghati:ishtakalaGp.ghati,pala:ishtakalaGp.pala})`,context);
  return {...hindu,...civil,...elapsed};
}

test('Phase371 02:00 Tuesday: midnight civil Vara is Tuesday while sunrise Hindu Vara remains Monday',()=>{
  const row=atBirth(2026,11,17,2);
  assert.equal(row.civilWeekdayHindi,'मंगलवार');
  assert.equal(row.hinduVaraHindi,'सोमवार');
  assert.equal(row.isBeforeSunrise,true);
  assert.deepEqual({ghati:row.ghati,pala:row.pala},{ghati:50,pala:0});
});

test('Phase371 07:00 Tuesday: both Vara names are Tuesday after sunrise and elapsed is 02:30 Ghati-Pala',()=>{
  const row=atBirth(2026,11,17,7);
  assert.equal(row.civilWeekdayHindi,'मंगलवार');
  assert.equal(row.hinduVaraHindi,'मंगलवार');
  assert.equal(row.isBeforeSunrise,false);
  assert.deepEqual({ghati:row.ghati,pala:row.pala},{ghati:2,pala:30});
});

test('Phase371 precisely at midnight civil weekday switches while sunrise-based Hindu Vara does not',()=>{
  const before=atBirth(2026,11,16,23,59);
  const after=atBirth(2026,11,17,0,0);
  assert.equal(before.civilWeekdayHindi,'सोमवार');
  assert.equal(after.civilWeekdayHindi,'मंगलवार');
  assert.equal(before.hinduVaraHindi,'सोमवार');
  assert.equal(after.hinduVaraHindi,'सोमवार');
});

test('Phase371 precisely at sunrise Hindu Vara switches, with zero elapsed Ghati-Pala',()=>{
  const before=atBirth(2026,11,17,5,59);
  const after=atBirth(2026,11,17,6,0);
  assert.equal(before.hinduVaraHindi,'सोमवार');
  assert.equal(after.hinduVaraHindi,'मंगलवार');
  assert.equal(after.ghati,0);
  assert.equal(after.pala,0);
});

test('Phase371 the two distinct weekday rows are Hindi-labelled and Hindu Vara preserves Ghati-Pala formatting',()=>{
  assert.match(janmaRows,/key: 'birthDay',\s*labelHindi: 'वार \(अंग्रेजी\)',\s*displayValue: civilWeekdayHindi,\s*subValue: 'रात 12 बजे बदलता है'/);
  assert.match(janmaRows,/key: 'vara',\s*labelHindi: 'वार \(हिंदू\)',\s*displayValue: verifiedIshta.verified/);
  assert.match(janmaRows,/\$\{hinduVaraHindi\} — \$\{ishtakalaDisplay\} घटी-पल/);
  assert.match(janmaRows,/subValue: 'सूर्योदय पर बदलता है; घटी-पल सूर्योदय से जन्म तक का समय है'/);
  assert.doesNotMatch(janmaRows, /\b(?:Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\b/);
});
