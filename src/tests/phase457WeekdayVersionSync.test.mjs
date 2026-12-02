import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, mkdirSync, mkdtempSync, writeFileSync, cpSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {civilWeekdayMatches} from '../engine/panchangFinderPerformance.ts';

const read=(file)=>readFileSync(file,'utf8');
const pkg=JSON.parse(read('package.json'));
const lock=JSON.parse(read('package-lock.json'));
const gradle=read('android/app/build.gradle');

test('Phase457: weekday prefilter only excludes nonmatching Gregorian dates, independent of time zone',()=>{
  assert.equal(civilWeekdayMatches('2026-11-21',6),true); // Saturday
  assert.equal(civilWeekdayMatches('2026-11-21',0),false);
  assert.equal(civilWeekdayMatches('2026-11-22',0),true); // Sunday
  assert.equal(civilWeekdayMatches('2024-02-29',4),true); // leap-year Thursday
  assert.equal(civilWeekdayMatches('2026-03-08',0),true); // US DST forward
  assert.equal(civilWeekdayMatches('2026-11-01',0),true); // US DST fold
  assert.equal(civilWeekdayMatches('2026-11-21',null),true); // unknown -> no filter
  assert.throws(()=>civilWeekdayMatches('2026-11-21',7),/वार/);
  assert.throws(()=>civilWeekdayMatches('2026-02-30',1),/अमान्य/);
  assert.throws(()=>civilWeekdayMatches('2026-1-01',4),/अमान्य/);
});

test('Phase457: weekday prefilter never skips astronomical verification for surviving dates',()=>{
  const worker=read('src/engine/panchangDateFinder.worker.ts');
  assert.match(worker,/const requestedWeekday=parseSearchNumber\(criteria\.weekday/);
  assert.match(worker,/civilWeekdayMatches\(date\.value,requestedWeekday\)/);
  const fast=worker.indexOf('civilWeekdayMatches(date.value,requestedWeekday)');
  const actual=worker.indexOf('const daily=dailyAt(isoDate)',fast);
  const compare=worker.indexOf('daily.vara?.dayNumber!==requestedWeekday',actual);
  assert.ok(fast>=0 && actual>fast && compare>actual);
  assert.match(worker,/mismatchCounts\.set\('वार',\(mismatchCounts\.get\('वार'\)\?\?0\)\+1\)/);
  assert.doesNotMatch(worker,/\bfetch\s*\(|indexedDB|dashaEngine|kundliManager|pdfGenerator/);
});

test('Phase457: version synchronized across package, lockfile and Android manifest',()=>{
  assert.match(pkg.version,/^\d+\.\d+\.\d+$/);
  assert.ok(pkg.version.split('.').map(Number).reduce((a,n)=>a*100000+n,0)>=10004800106);
  assert.equal(lock.version,pkg.version);
  assert.equal(lock.packages[''].version,pkg.version);
  const code=Number(gradle.match(/\bversionCode\s+(\d+)/)?.[1]);
  assert.ok(code>=153);
  assert.ok(gradle.includes(`versionName "${pkg.version}"`));
  assert.match(pkg.scripts.prebuild,/sync-app-version\.mjs --check/);
  assert.ok(pkg.scripts['verify:app-version'].includes('--check'));
  assert.ok(pkg.scripts['bump:app-version'].includes('--bump'));
});

test('Phase457: sync script rejects mismatches and bumps versions in isolated fixture',()=>{
  const root=mkdtempSync(join(tmpdir(),'phase457-version-'));
  try {
    mkdirSync(join(root,'scripts'));
    mkdirSync(join(root,'android','app'),{recursive:true});
    cpSync('scripts/sync-app-version.mjs',join(root,'scripts','sync-app-version.mjs'));
    writeFileSync(join(root,'package.json'),JSON.stringify({name:pkg.name,version:pkg.version})+'\n');
    writeFileSync(join(root,'package-lock.json'),JSON.stringify({name:pkg.name,version:pkg.version,packages:{'':{version:pkg.version}}})+'\n');
    writeFileSync(join(root,'android/app/build.gradle'),`android { versionCode 153\n versionName "${pkg.version}" }\n`);
    const cmd=join(root,'scripts/sync-app-version.mjs');
    const run=(...args)=>execFileSync(process.execPath,[cmd,...args],{encoding:'utf8'});
    assert.match(run('--check'),/App version synced/);
    assert.match(run('--bump'),/153 -> 154/);
    const parts = pkg.version.split('.').map(Number);
    const expectedNext = `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
    assert.equal(JSON.parse(read(join(root,'package.json'))).version, expectedNext);
    assert.equal(JSON.parse(read(join(root,'package-lock.json'))).packages[''].version, expectedNext);
    assert.match(run('--check'),/154/);
    writeFileSync(join(root,'android/app/build.gradle'),`android { versionCode 154\n versionName "0.0.0" }\n`);
    assert.throws(()=>run('--check'),/Version mismatch/);
  } finally {rmSync(root,{recursive:true,force:true});}
});
