import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { calculateUpcomingEclipses } from '../engine/eclipseEngine.ts';

const NASA_SOLAR_2026_AUG12_UT = '2026-08-12T17:45:53.800Z';
const NASA_LUNAR_2026_AUG28_UT = '2026-08-28T04:12:49.000Z';
// Independent NASA GSFC predictions, not derived from astronomy-engine:
// https://eclipse.gsfc.nasa.gov/SEbeselm/SEbeselm2001/SE2026Aug12Tbeselm.html
// https://eclipse.gsfc.nasa.gov/LEplot/LEplot2001/LE2026Aug28P.pdf
const NASA_LUNAR_CONTACTS_UT: Record<string, string> = {
  P1: '2026-08-28T01:23:55Z',
  U1: '2026-08-28T02:33:48Z',
  U4: '2026-08-28T05:51:55Z',
  P4: '2026-08-28T07:01:41Z'
};
const secondsApart = (actual: string, expected: string) => Math.abs(Date.parse(actual) - Date.parse(expected)) / 1000;

describe('Phase 65 — cold-start bundle and independent NASA comparison', () => {
  it('confirms 2026 Aug 12 solar and Aug 28 lunar eclipses against NASA GSFC UT timings', () => {
    const results = calculateUpcomingEclipses({
      startUtc: new Date('2026-08-01T00:00:00Z'),
      latitude: 65.225,
      longitude: -25.2283,
      timezoneId: 'Atlantic/Reykjavik',
      countPerType: 1
    });
    const solar = results.find(event => event.scope === 'solar-global');
    const lunar = results.find(event => event.scope === 'lunar-global');
    assert.ok(solar && lunar);
    assert.equal(solar.kind, 'total');
    assert.equal(lunar.kind, 'partial');
    assert.ok(secondsApart(solar.peakUtc, NASA_SOLAR_2026_AUG12_UT) < 15, solar.peakUtc);
    assert.ok(secondsApart(lunar.peakUtc, NASA_LUNAR_2026_AUG28_UT) < 10, lunar.peakUtc);
    for (const [contact, nasaUtc] of Object.entries(NASA_LUNAR_CONTACTS_UT)) {
      const actual = lunar.contacts[contact as keyof typeof lunar.contacts]?.utc;
      assert.ok(actual, `${contact} is missing`);
      assert.ok(secondsApart(actual, nasaUtc) < 30, `${contact}: ${actual} vs NASA ${nasaUtc}`);
    }
  });

  it('keeps Firebase out of first-page module preloads and lowers initial JavaScript transfer', () => {
    const html = fs.readFileSync('dist/index.html', 'utf8');
    assert.doesNotMatch(html, /firebase-sdk-/);
    const js = [...html.matchAll(/\b(?:src|href)="(\/assets\/[^"?]+\.js)"/g)]
      .map(match => match[1]);
    assert.ok(js.length >= 1);
    const bytes = js.reduce((total, url) => {
      const content = fs.readFileSync(path.join('dist', url.slice(1)));
      return total + gzipSync(content).length;
    }, 0);
    assert.ok(bytes / 1024 < 260, `Initial JavaScript is ${(bytes / 1024).toFixed(1)} KiB gzip`);
    const appSource = fs.readFileSync('src/App.tsx', 'utf8');
    assert.match(appSource, /const AuthProfileModal = lazy\(/);
    assert.match(appSource, /import\('\.\/engine\/cloudSyncEngine\.ts'\)/);
  });

  it('has one current main JS file and exactly the assets referenced in the app shell', () => {
    const assetNames = fs.readdirSync('dist/assets');
    assert.equal(assetNames.filter(name => /^index-[\w-]+\.js$/.test(name)).length, 1);
    const html = fs.readFileSync('dist/index.html', 'utf8');
    for (const [, asset] of html.matchAll(/(?:src|href)="(\/assets\/[^"?]+)"/g)) {
      assert.ok(fs.existsSync(path.join('dist', asset.slice(1))), `${asset} not present`);
    }
    const serviceWorker = fs.readFileSync('dist/sw.js', 'utf8');
    assert.match(serviceWorker, /firebase-sdk-/);
  });
});
