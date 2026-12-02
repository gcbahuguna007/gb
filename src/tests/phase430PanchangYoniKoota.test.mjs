import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, resolve} from 'node:path';
import {
  PANCHANG_YONI_PRINTED_MATRIX, PANCHANG_YONI_DISPUTED_PAIRS,
  buildSymmetricPanchangYoniMatrix, isPanchangYoniPrintedPairDisputed
} from '../engine/panchangYoniKoota.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const engine = readFileSync(resolve(root, 'src/engine/matchmakingEngine.ts'), 'utf8');
const source = engine.split('const LEGACY_YONI_COMPATIBILITY_MATRIX:')[1]?.split('] as const;')[0];
assert.ok(source, 'Previous matrix must be retained for the 11 disputed readings');
const baseline = [...source.matchAll(/^\s*\[\s*([0-4](?:\s*,\s*[0-4]){13})\s*\]/gm)]
  .map(match => match[1].split(',').map(n => Number(n.trim())));
const result = buildSymmetricPanchangYoniMatrix(baseline);
const names = ['अश्व','गज','मेष','सर्प','श्वान','मार्जार','मूषक','गौ','महिष','व्याघ्र','मृग','वानर','नकुल','सिंह'];

function score(a,b) { return result[names.indexOf(a)][names.indexOf(b)]; }

test('Phase430: all 14x14 source cells and 27-star mapping remain explicit',()=>{
  assert.equal(baseline.length,14);
  assert.equal(PANCHANG_YONI_PRINTED_MATRIX.length,14);
  assert.equal(result.length,14);
  for(const row of [ ...baseline, ...PANCHANG_YONI_PRINTED_MATRIX, ...result ]) {
    assert.equal(row.length,14);
    for(const val of row) assert.ok(Number.isInteger(val) && val>=0 && val<=4);
  }
  assert.equal((engine.split('export const NAKSHATRA_YONI:')[1].split('] as const;')[0]
    .match(/YONI_LIST\[\d+\]/g)||[]).length,27);
  assert.match(engine,/getYoniScore\(gYoni\.index, bYoni\.index\)/);
  assert.match(engine,/buildSymmetricPanchangYoniMatrix\(LEGACY_YONI_COMPATIBILITY_MATRIX\)/);
});

test('Phase430: traditional 4 / 3 / 2 / 1 / 0 examples match photographed Panchang',()=>{
  assert.equal(score('अश्व','अश्व'),4);
  assert.equal(score('अश्व','मेष'),3);
  assert.equal(score('अश्व','गज'),2);
  assert.equal(score('अश्व','व्याघ्र'),1);
  assert.equal(score('अश्व','महिष'),0);
  assert.equal(score('अश्व','गौ'),3);
});

test('Phase430: exactly 42 reciprocal cells change; 11 ambiguous unordered pairs retain baseline',()=>{
  let changed = 0;
  for(let a=0;a<14;a++) for(let b=0;b<14;b++){
    assert.equal(result[a][b], result[b][a], `Pair score cannot depend on groom/bride order: ${names[a]}/${names[b]}`);
    const sourceSymmetric = PANCHANG_YONI_PRINTED_MATRIX[a][b] === PANCHANG_YONI_PRINTED_MATRIX[b][a];
    assert.equal(isPanchangYoniPrintedPairDisputed(a,b),!sourceSymmetric);
    if(sourceSymmetric) assert.equal(result[a][b],PANCHANG_YONI_PRINTED_MATRIX[a][b]);
    else assert.equal(result[a][b],baseline[a][b]);
    if(result[a][b] !== baseline[a][b]) changed++;
  }
  assert.equal(changed,42);
  assert.equal(PANCHANG_YONI_DISPUTED_PAIRS.length,11);
  assert.equal(PANCHANG_YONI_DISPUTED_PAIRS.every(p=>p.first < p.second),true);
});

test('Phase430: all 14 equal yoni = 4 and seven sworn-enemy pairs = 0',()=>{
  const swornEnemies = [
    ['अश्व','महिष'], ['गज','सिंह'], ['मेष','वानर'],
    ['सर्प','नकुल'], ['श्वान','मृग'], ['मार्जार','मूषक'], ['गौ','व्याघ्र']
  ];
  for(let a=0;a<14;a++)assert.equal(result[a][a],4);
  for(const [a,b] of swornEnemies){assert.equal(score(a,b),0);assert.equal(score(b,a),0);}
  assert.equal(result.flat().filter(x=>x===0).length,14);
});

test('Phase430: invalid indices and malformed 14x14 source cannot silently become a zero-dose',()=>{
  for(const invalid of [-1,14,3.1,NaN,'0']) {
    assert.throws(()=>isPanchangYoniPrintedPairDisputed(invalid,0),RangeError);
  }
  assert.throws(()=>buildSymmetricPanchangYoniMatrix([]),RangeError);
  const broken = baseline.map(row=>[...row]); broken[2][7]=1;
  assert.throws(()=>buildSymmetricPanchangYoniMatrix(broken),RangeError);
  assert.equal(Object.isFrozen(result),true);
});

test('Phase430: score, PDF and UX use the single changed Yoni matrix without new settings',()=>{
  assert.match(engine,/const yoniPoints = getYoniScore\(gYoni.index, bYoni.index\)/);
  assert.match(engine,/obtainedPoints: yoniPoints/);
  assert.match(engine,/maxPoints: 4/);
  assert.match(engine,/isDosha: yoniPoints === 0/);
  assert.match(engine,/isPanchangYoniPrintedPairDisputed/);
  assert.match(engine,/पुराना सममित अंक सुरक्षित है/);
  const pdf = readFileSync(resolve(root, 'src/engine/matchmakingPdfReport.ts'),'utf8');
  assert.match(pdf, /result\.gunas|score\.gunas|\.gunas|GunaScore/);
  const lock=JSON.parse(readFileSync(resolve(root,'package-lock.json'),'utf8'));
  const pkg=JSON.parse(readFileSync(resolve(root,'package.json'),'utf8'));
  const gradle=readFileSync(resolve(root, 'android/app/build.gradle'),'utf8');
  assert.match(pkg.version,/^\d+\.\d+\.\d+$/);
  const [major, minor, patch] = pkg.version.split('.').map(Number);
  assert.ok(major > 1 || (major === 1 && (minor > 46 || (minor === 46 && patch >= 0))));
  assert.equal(lock.version,pkg.version);
  assert.equal(lock.packages[''].version,pkg.version);
  assert.equal(gradle.match(/versionName "([^"]+)"/)?.[1],pkg.version);
  assert.ok(Number(gradle.match(/versionCode (\d+)/)?.[1])>=136);
});
