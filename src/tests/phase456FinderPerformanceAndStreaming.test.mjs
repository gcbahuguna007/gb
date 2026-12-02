import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  FinderBoundedCache,mergeFinderResultChunks,FINDER_GROUP_PAGE_SIZE,FINDER_STREAM_INTERVAL_DAYS
} from '../engine/panchangFinderPerformance.ts';
import {groupPanchangSearchResults} from '../engine/panchangDateResultPresentation.ts';

const match=(id,date='2026-11-21')=>({id,isoDate:date,weekday:'शनिवार'});

test('cache avoids recalculation for same key; does not store failed astronomical computations',()=>{
  const cache=new FinderBoundedCache(2);
  let calls=0;
  assert.deepEqual(cache.getOrCalculate('2026-11-21|NorthIndiaPravishte',()=>({n:++calls})),{n:1});
  assert.deepEqual(cache.getOrCalculate('2026-11-21|NorthIndiaPravishte',()=>({n:++calls})),{n:1});
  assert.equal(calls,1);
  assert.throws(()=>cache.getOrCalculate('unavailable',()=>{throw new Error('missing ephemeris')}),/missing ephemeris/);
  assert.equal(cache.getOrCalculate('unavailable',()=>++calls),2);
  assert.deepEqual(cache.stats,{hits:1,misses:3,evictions:0,entries:2});
});

test('bounded LRU evicts older entries, never returns wrong profile after eviction',()=>{
  const cache=new FinderBoundedCache(2);
  cache.getOrCalculate('DateA|TamilSunset',()=>1);
  cache.getOrCalculate('DateB|OdiaSunrise',()=>2);
  cache.getOrCalculate('DateA|TamilSunset',()=>9); // refresh A
  cache.getOrCalculate('DateC|TamilSunset',()=>3); // evicts B
  assert.equal(cache.getOrCalculate('DateB|OdiaSunrise',()=>4),4);
  assert.equal(cache.stats.entries,2);
  assert.equal(cache.stats.evictions,2);
  assert.throws(()=>new FinderBoundedCache(0),/कैश-सीमा/);
  assert.throws(()=>new FinderBoundedCache(99999),/कैश-सीमा/);
});

test('chunk merging preserves every distinct regional tithi variant and ignores retransmission',()=>{
  const first=[match('2026|Amanta'),match('2026|Purnimanta')];
  const second=[match('2026|Purnimanta'),match('2026|TamilSunset'),match('2026-11-22|Odia','2026-11-22')];
  const merged=mergeFinderResultChunks(first,second);
  assert.equal(merged.length,4);
  assert.deepEqual(first.map(x=>x.id),['2026|Amanta','2026|Purnimanta']);
  assert.equal(groupPanchangSearchResults(merged).length,2);
  assert.equal(groupPanchangSearchResults(merged)[0].matches.length,3);
  assert.equal(mergeFinderResultChunks(merged,second).length,4);
});

test('finder stream has finite batching and paginated UI without discarding results',()=>{
  assert.ok(FINDER_STREAM_INTERVAL_DAYS>0&&FINDER_STREAM_INTERVAL_DAYS<=30);
  assert.ok(FINDER_GROUP_PAGE_SIZE>=10&&FINDER_GROUP_PAGE_SIZE<=30);
  const worker=readFileSync('src/engine/panchangDateFinder.worker.ts','utf8');
  const ui=readFileSync('src/components/PanchangDateFinder.tsx','utf8');
  assert.match(worker,/type:'chunk',items:streamBuffer/);
  assert.match(worker,/flushStream\(\);\s*self\.postMessage\(\{type:'done'/);
  assert.match(worker,/cacheStats:\{daily:dailyCache\.stats,solar:solarCache\.stats\}/);
  assert.match(worker,/solarCache\.getOrCalculate/);
  assert.match(worker,/dailyCache\.getOrCalculate/);
  assert.match(ui,/setItems\(previous => mergeFinderResultChunks\(previous, response\.items\)\)/);
  assert.match(ui,/dateGroups\.slice\(0, visibleGroups\)/);
  assert.match(ui,/finder-show-more/);
  assert.match(ui,/खोज जारी \/ आंशिक/);
  assert.match(ui,/workerRef\.current !== worker/);
});

test('cached astronomical evidence is search-local, no persistent network or changed natal engine',()=>{
  const worker=readFileSync('src/engine/panchangDateFinder.worker.ts','utf8');
  const cache=readFileSync('src/engine/panchangFinderPerformance.ts','utf8');
  assert.doesNotMatch(worker+cache,/\bfetch\s*\(|\blocalStorage\b|\bindexedDB\b|dashaEngine|pdfGenerator|KundliManager/);
  assert.match(worker,/const dailyCache=new FinderBoundedCache/);
  assert.match(worker,/const solarCache=new FinderBoundedCache/);
  assert.match(worker,/const cacheKey=`\$\{isoDate\}\|\$\{profile\.sankrantiDayRule\}/);
  assert.match(worker,/if\(!seen\.has\(result\.id\)\)/);
});

test('UI shows no completed no-match verdict before the full scan finishes',()=>{
  const ui=readFileSync('src/components/PanchangDateFinder.tsx','utf8');
  assert.match(ui,/completed && dateGroups\.length === 0/);
  assert.match(ui,/\(completed \|\| items\.length > 0\)/);
  assert.match(ui,/stopWorker\(\); setError\('खोज रोक दी गई है/);
  assert.match(ui,/setVisibleGroups\(FINDER_GROUP_PAGE_SIZE\)/);
});

test('repeated five solar profiles across 100 days trigger 500 calculations, not 2000',()=>{
  const cache=new FinderBoundedCache(128);
  let computations=0;
  for(let day=1;day<=100;day++) {
    for(let variant=0;variant<4;variant++) {
      for(let rule=0;rule<5;rule++) {
        const key=`${day}|${rule}`;
        assert.equal(cache.getOrCalculate(key,()=>{computations++; return day*10+rule;}),day*10+rule);
      }
    }
  }
  assert.equal(computations,500); // 4 repeated choices/day, 5 real distinct keys/day
  assert.equal(cache.stats.hits,1500);
  assert.ok(cache.stats.entries<=128);
});
