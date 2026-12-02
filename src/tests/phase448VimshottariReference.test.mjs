import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  planets, cycle, referenceUnits, days, durationPalas, durationParts, duration,
  verifyReferenceConservation,
} from '../engine/vimshottariReference.mjs';

const source = path => readFileSync(path, 'utf8');
const view = source('src/components/VimshottariToolView.tsx');
const css = source('src/index.css');
const engine = source('src/engine/vimshottariReference.mjs');

const TOTAL = 120;
const GHATIS_PER_DAY = 60;
const PALAS_PER_GHATI = 60;
const PALAS_PER_DAY = GHATIS_PER_DAY * PALAS_PER_GHATI;

test('Phase448: every cycle begins with selected planet, preserves all nine planets and complete 120 years', () => {
  assert.deepEqual(planets.map(p => p.years), [6, 10, 7, 18, 16, 19, 17, 7, 20]);
  assert.equal(planets.reduce((sum, p) => sum + p.years, 0), TOTAL);
  for (let m = 0; m < 9; m++) {
    assert.deepEqual(cycle(m), Array.from({ length: 9 }, (_, j) => (m + j) % 9));
    for (let a = 0; a < 9; a++) assert.equal(cycle(a)[0], a);
  }
  assert.throws(() => cycle(-1), RangeError);
  assert.throws(() => cycle(9), RangeError);
  assert.throws(() => cycle(1.4), RangeError);
});

test('Phase448: exact integer-pala 360-day year and all period dimensions', () => {
  assert.deepEqual(referenceUnits, {
    daysPerYear: 360, daysPerMonth: 30, ghatisPerDay: 60,
    palasPerGhati: 60, minutesPerGhati: 24, secondsPerPala: 24,
  });
  for (let m = 0; m < 9; m++) {
    assert.equal(durationPalas([m]), planets[m].years * 360 * PALAS_PER_DAY);
    for (let a = 0; a < 9; a++) {
      assert.equal(durationPalas([m,a]), 3 * planets[m].years * planets[a].years * PALAS_PER_DAY);
      for (let p = 0; p < 9; p++) {
        const exact = 90 * planets[m].years * planets[a].years * planets[p].years;
        assert.equal(durationPalas([m, a, p]), exact);
        const units = durationParts([m, a, p]);
        assert.ok(units.months < 12 && units.days < 30 && units.ghatis < 60 && units.palas < 60);
        assert.equal((units.years*360 + units.months*30 + units.days)*PALAS_PER_DAY + units.ghatis*60 + units.palas, exact);
        assert.ok(duration([m,a,p]).length > 0);
      }
    }
  }
  assert.equal(days([0,0,0]),5.4); // old reference API remains compatible
  assert.equal(duration([0]), '6 वर्ष');
  assert.equal(duration([0,0]), '3 मास 18 दिन');
  assert.equal(duration([0,0,0]), '5 दिन 24 घटिका');
  assert.equal(duration([2,2,2]), '8 दिन 34 घटिका 30 पल');
  assert.throws(() => durationPalas([]), RangeError);
  assert.throws(() => durationPalas([0,0,0,0]), RangeError);
  assert.throws(() => durationPalas([0, NaN]), RangeError);
});

test('Phase448: conservation verifies 9 mahadashas, 81 antardashas and 729 pratyantardashas exactly', () => {
  assert.deepEqual(verifyReferenceConservation(), []);
  assert.equal(cycle(0).reduce((s,i)=>s+durationPalas([i]),0), 120*360*PALAS_PER_DAY);
  for (let m=0;m<9;m++) {
    assert.equal(cycle(m).reduce((s,a)=>s+durationPalas([m,a]),0),durationPalas([m]));
    for (let a=0;a<9;a++) {
      assert.equal(cycle(a).reduce((s,p)=>s+durationPalas([m,a,p]),0),durationPalas([m,a]));
    }
  }
});

test('Phase448: selected semantic text, clickable breadcrumb and 3 styled states exist', () => {
  assert.match(view, /data-testid="dasha-selected-path"/);
  assert.match(view, /data-testid="dasha-breadcrumb-maha"/);
  assert.match(view, /data-testid="dasha-breadcrumb-antar"/);
  assert.match(view, /onClick=\{returnToMaha\}/);
  assert.match(view, /onClick=\{returnToAntar\}/);
  assert.match(view, /setAntar\(null\);\s*setPratyantar\(null\);/);
  assert.match(view, /aria-current="step"/);
  assert.match(view, /चयनित \$\{LABELS\[level\]\}/);
  assert.doesNotMatch(view, /वर्तमान महादशा|सक्रिय अन्तर्दशा|चल रही प्रत्यन्तर्दशा/);
  for (const marker of ['vimshottari-path-step','vimshottari-path-current','max-width: 379px']) assert.ok(css.includes(marker));
  for (const border of ['border-style: solid','border-style: double','border-style: dashed']) assert.ok(css.includes(border));
});

test('Phase448: standalone offline reference cannot depend on birth chart, external network or system clock', () => {
  const combined = `${view}\n${engine}`;
  assert.doesNotMatch(combined, /(?:from|import\()\s*['"][^'"]*(?:dashaEngine|birth|kundli)/i);
  assert.doesNotMatch(combined, /fetch\(|axios\.|XMLHttpRequest|localStorage|sessionStorage|new Date\(|Date\.now\(|geolocation|navigator\.onLine/);
  assert.match(view, /यह केवल ग्रहों की दशा-अवधि जानने की स्वतंत्र सारणी/);
  assert.match(view, /1 दिन = 60 घटिका/);
  assert.match(view, /1 घटिका = 60 पल/);
  assert.match(view, /1 पल = 24 सेकंड/);
  const pkg = JSON.parse(source('package.json'));
  const lock = JSON.parse(source('package-lock.json'));
  assert.ok(pkg.version.split('.').map(Number).reduce((a,n)=>a*100000+n,0)>=10004800105, 'Phase448 baseline must not regress');
  assert.equal(lock.version,pkg.version);
  assert.equal(lock.packages[''].version,pkg.version);
  assert.ok(pkg.scripts.prebuild.includes('verify-phase448-reference.mjs'));
  assert.ok(Number(source('android/app/build.gradle').match(/versionCode (\d+)/)?.[1])>=152);
  assert.ok(source('android/app/build.gradle').includes(`versionName "${pkg.version}"`));
});
