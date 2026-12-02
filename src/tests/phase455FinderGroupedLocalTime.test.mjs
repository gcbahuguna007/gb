import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  groupPanchangSearchResults, formatPanchangLocalInstant, alternativeTithiBasisLabel
} from '../engine/panchangDateResultPresentation.ts';
import { summarizeSearchAbsence } from '../engine/panchangDateSearchEngine.ts';

const fixture=(isoDate,id,weekday='शनिवार')=>({isoDate,id,weekday});

test('One English date is grouped without losing independent profile alternatives',()=>{
  const original=[fixture('2026-11-22','b','रविवार'), fixture('2026-11-21','a'),
    fixture('2026-11-21','c'), fixture('2026-11-21','a')];
  const groups=groupPanchangSearchResults(original);
  assert.equal(groups.length,2);
  assert.deepEqual(groups.map(g=>g.isoDate),['2026-11-21','2026-11-22']);
  assert.deepEqual(groups[0].matches.map(m=>m.id),['a','c']);
  assert.equal(groups[0].weekday,'शनिवार');
  assert.equal(original.length,4,'Original astronomical results are never mutated');
});

test('No matches never create a placeholder or inferred date',()=>{
  assert.deepEqual(groupPanchangSearchResults([]),[]);
  assert.equal(groupPanchangSearchResults([fixture('2026-11-21','a')])[0].matches.length,1);
});

test('Local timestamp uses the supplied IANA zone, Hindi digits and the correct civil day',()=>{
  const utc=Date.UTC(2026,10,21,0,30);
  assert.match(formatPanchangLocalInstant(utc,'Asia/Kolkata'),/२१\/११\/२०२६ ०६:००.*Asia\/Kolkata/);
  assert.match(formatPanchangLocalInstant(utc,'America\/New_York'.replace('\\/','/')),/२०\/११\/२०२६ १९:३०/);
});

test('Time formatter respects a DST transition instead of fixed UTC offsets',()=>{
  const before=formatPanchangLocalInstant(Date.UTC(2026,2,8,6,59),'America/New_York');
  const after=formatPanchangLocalInstant(Date.UTC(2026,2,8,7,1),'America/New_York');
  assert.match(before,/०१:५९/);
  assert.match(after,/०३:०१/);
});

test('Absent or invalid time and zone never produce a manufactured local time',()=>{
  assert.match(formatPanchangLocalInstant(Number.NaN,'Asia/Kolkata'),/उपलब्ध नहीं/);
  assert.match(formatPanchangLocalInstant(Date.UTC(2026,10,21),'Bad\/Timezone'),/उपलब्ध नहीं/);
  assert.match(formatPanchangLocalInstant(Date.UTC(2026,10,21),''),/उपलब्ध नहीं/);
});

test('Alternative tithi basis is a user-controlled suggestion, not a silent fallback',()=>{
  assert.match(alternativeTithiBasisLabel('sunrise'),/व्याप्त/);
  assert.match(alternativeTithiBasisLabel('sunriseDay'),/निश्चित/);
  assert.equal(alternativeTithiBasisLabel('fixedTime'),null);
  assert.equal(alternativeTithiBasisLabel('unknown'),null);
});

test('Mismatch reasons distinguish number of scanned civil dates from uncertain evidence',()=>{
  const reasons=summarizeSearchAbsence(12,2,new Map([['तिथि',5],['वार',3]]));
  assert.match(reasons.join(' '),/खोज आंशिक/);
  assert.match(reasons.join(' '),/तिथि \(५ दिन\)/);
  assert.match(reasons.join(' '),/वार \(३ दिन\)/);
});

test('Grouped UI keeps exact profiles, UTC evidence and daily detail navigation',()=>{
  const view=readFileSync('src/components/PanchangDateFinder.tsx','utf8');
  const styles=readFileSync('src/index.css','utf8');
  const worker=readFileSync('src/engine/panchangDateFinder.worker.ts','utf8');
  assert.match(view,/groupPanchangSearchResults\(items\)/);
  assert.match(view,/group\.matches\.map\(item/);
  assert.match(view,/formatPanchangLocalInstant\(item\.tithiStartUtcMs/);
  assert.match(view,/formatPanchangLocalInstant\(item\.tithiEndUtcMs/);
  assert.match(view,/new Date\(item\.tithiStartUtcMs\)\.toISOString\(\)/);
  assert.match(view,/onOpenDailyPanchang\(item\)/);
  assert.match(view,/finder-alternative-basis/);
  assert.match(view,/update\('tithiBasis'/);
  assert.match(styles,/\.dp-finder-date-group/);
  assert.match(styles,/var\(--finder-border\)/);
  assert.match(worker,/finally\s*\{\s*for \(const label of dayFailures\)/);
});
