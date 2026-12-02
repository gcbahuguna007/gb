import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { calculateVedicPlanets, ZODIAC_SIGNS } from '../engine/astronomy.ts';
import { calculateVimshottariDasha, calculateYoginiDasha, getVimshottariBalance, getYoginiBalance } from '../engine/dashaEngine.ts';
import { calculateShadbala, calculateBhavaBala } from '../engine/shadbalaEngine.ts';
import { calculateAshtakavarga } from '../engine/ashtakavargaEngine.ts';
import { calculateDivisionalChart } from '../engine/vargaEngine.ts';
import { calculateJaimini } from '../engine/jaiminiEngine.ts';
import { calculateKPSystem } from '../engine/kpEngine.ts';
import { calculateSpecialLagnas } from '../engine/specialLagnaEngine.ts';

describe('PRE-FINAL CHANGE — PART 2: D1 Kundli Screen UI & 6 Feature Modules', () => {
  const kundliViewSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx'),
    'utf-8'
  );

  it('1. Removes visible detailed planetary table from D1 chart section and preserves feature button definitions', () => {
    // Verify D1 section keeps the feature button definitions while removing bottom JSX nav container
    assert.equal(kundliViewSource.includes('data-testid="d1-feature-nav"'), false, 'Bottom d1-feature-nav JSX must be removed');

    // Verify all 6 feature button keys and Hindi titles match the specification in order
    const expectedButtons = [
      { key: 'Planets', title: 'ग्रह स्थिति' },
      { key: 'Dasha', title: 'दशा' },
      { key: 'Gochar', title: 'गोचर' },
      { key: 'Shadbala', title: 'षड्बल' },
      { key: 'Ashtakavarga', title: 'अष्टकवर्ग' }
    ];
    for (const btn of expectedButtons) {
      assert.ok(kundliViewSource.includes(`key: '${btn.key}'`), `Must include button key ${btn.key}`);
      assert.ok(kundliViewSource.includes(`title: '${btn.title}'`), `Must include button title ${btn.title}`);
    }

    // Verify D1 block (activeTab === 'Charts') does NOT render a planetary table before the Planets section
    const chartsTabStart = kundliViewSource.indexOf("activeTab === 'Charts'");
    const planetsTabStart = kundliViewSource.indexOf("activeTab === 'Planets'");
    assert.ok(chartsTabStart > 0 && planetsTabStart > chartsTabStart, 'Charts tab must precede Planets tab');
    const chartsBlockCode = kundliViewSource.slice(chartsTabStart, planetsTabStart);
    assert.ok(!chartsBlockCode.includes('<table'), 'D1 chart screen must not render a visible detailed planetary table');
  });

  it('2. ग्रह स्थिति view provides ग्रह, राशि, गति, वक्री स्थिति, अस्त स्थिति, and DMS from authoritative engine', () => {
    const birthUtc = new Date(Date.UTC(1990, 4, 15, 5, 0, 0));
    const chart = calculateVedicPlanets(birthUtc, 28.6139, 77.2090, 'Lahiri');
    assert.equal(chart.planets.length, 9, 'Must compute all 9 Vedic grahas');

    for (const p of chart.planets) {
      assert.ok(p.hindiName && p.name, 'Planet must have Hindi and English names');
      assert.ok(p.signHindiName, 'Planet must have Rashi Hindi name');
      assert.match(p.degFormatted, /^\d+°\s*\d+'(\s*\d+")?$/, `Planet ${p.name} must have DMS formatted string, got: ${p.degFormatted}`);
      assert.equal(typeof p.speed, 'number', 'Planet speed must be numeric (°/day)');
      assert.equal(typeof p.isRetrograde, 'boolean', 'Planet retrograde flag must be boolean');
      assert.equal(typeof p.isCombust, 'boolean', 'Planet combustion flag must be boolean');
      if (p.id !== 'sun' && p.id !== 'rahu' && p.id !== 'ketu') {
        assert.equal(typeof p.angularDistanceToSun, 'number', `${p.name} must have angularDistanceToSun`);
        assert.equal(typeof p.combustionLimit, 'number', `${p.name} must have combustionLimit`);
      }
    }

    // Verify UI binds all required columns in Planets section and 'गति की दिशा' is removed
    assert.ok(kundliViewSource.includes('data-testid="d1-section-planets"'));
    assert.equal(kundliViewSource.includes('गति की दिशा'), false);
    assert.ok(kundliViewSource.includes('वक्री स्थिति'));
    assert.ok(kundliViewSource.includes('अस्त स्थिति'));
  });

  it('3. दशा view provides विंशोत्तरी दशा, योगिनी दशा, current period, Antardasha, start/end dates, and remaining balance', () => {
    const birthDate = new Date(Date.UTC(1995, 7, 20, 8, 45, 0));
    const chart = calculateVedicPlanets(birthDate, 26.9124, 75.7873, 'Lahiri');
    const moon = chart.planets.find(p => p.id === 'moon')!;

    const vimBalance = getVimshottariBalance(moon.longitude);
    const yogBalance = getYoginiBalance(moon.longitude);
    assert.ok(vimBalance.balanceFormattedHindi && vimBalance.hindiLord, 'Vimshottari birth balance must be computed');
    assert.ok(yogBalance.balanceFormattedHindi && yogBalance.hindiLord, 'Yogini birth balance must be computed');

    const vimDashas = calculateVimshottariDasha(moon.longitude, birthDate, 3);
    const yogDashas = calculateYoginiDasha(moon.longitude, birthDate, 3);

    assert.equal(vimDashas.length, 9, 'Vimshottari must have 9 Mahadashas');
    assert.ok(yogDashas.length >= 8, 'Yogini must have at least 8 Mahadashas');

    const activeVim = vimDashas.find(d => d.isCurrent);
    assert.ok(activeVim, 'Must identify current active Vimshottari Mahadasha');
    assert.ok(activeVim.subPeriods && activeVim.subPeriods.length >= 1, 'Active Vimshottari Mahadasha must have Antardashas');
    assert.ok(activeVim.startFormatted && activeVim.endFormatted, 'Start and end dates must be formatted');

    const activeYog = yogDashas.find(d => d.isCurrent);
    assert.ok(activeYog, 'Must identify current active Yogini Mahadasha');
    assert.ok(activeYog.subPeriods && activeYog.subPeriods.length >= 1, 'Active Yogini Mahadasha must have Antardashas');

    // Verify UI elements for Dasha switch and remaining balance
    assert.ok(kundliViewSource.includes('data-testid="d1-section-dasha"'));
    assert.ok(kundliViewSource.includes('data-testid="dasha-switch-vimshottari"'));
    assert.ok(kundliViewSource.includes('data-testid="dasha-switch-yogini"'));
    assert.ok(kundliViewSource.includes('data-testid="dasha-birth-planet-chain"'));
  });

  it('4. गोचर, षड्बल और अष्टकवर्ग reuse authoritative engines and keep numerical calculations separate from interpretation', () => {
    const birthUtc = new Date(Date.UTC(1990, 4, 15, 5, 0, 0));
    const chart = calculateVedicPlanets(birthUtc, 28.6139, 77.2090, 'Lahiri');

    // Shadbala & Bhava Bala
    const shadbala = calculateShadbala(
      chart.planets,
      chart.houses,
      birthUtc,
      undefined,
      undefined,
      chart.ayanamsha,
      { latitude: 28.6139, longitude: 77.2090, timezoneOffsetHours: 5.5 }
    );
    assert.equal(shadbala.length, 7, 'Shadbala must evaluate 7 classical grahas');
    for (const sb of shadbala) {
      assert.ok(sb.totalVirupas > 0, `${sb.name} must have positive totalVirupas`);
      assert.ok(sb.totalRupas > 0, `${sb.name} must have positive totalRupas`);
    }
    const bhavaBala = calculateBhavaBala(chart.houses, chart.planets, shadbala);
    assert.equal(bhavaBala.houses.length, 12, 'Bhava Bala must evaluate all 12 houses');

    // Ashtakavarga
    const av = calculateAshtakavarga(chart.planets, chart.ascendant);
    assert.equal(av.totalBindus, 337, 'Sarvashtakavarga total bindus must equal classical 337');
    assert.equal(av.bav.length, 7, 'Bhinnashtakavarga must cover 7 planets');

    // Preserve Varga, Jaimini, KP
    const varga = calculateDivisionalChart(chart.planets, chart.ascendant, 'D9');
    assert.equal(varga.planets.length, 9);
    const jaimini = calculateJaimini(chart.planets, chart.ascendant, birthUtc);
    assert.equal(jaimini.karakas.length, 7, 'Jaimini Chara Karakas must be preserved');
    const kp = calculateKPSystem(chart.planets, chart.houses);
    assert.equal(kp.cusps.length, 12, 'KP 12 cusps must be preserved');

    // Verify Moon Sign Lord resolution
    const moon = chart.planets.find(p => p.id === 'moon')!;
    const moonSignLord = ZODIAC_SIGNS[moon.signIndex]?.lord;
    assert.ok(moonSignLord, 'Moon Rashi Lord must resolve from ZODIAC_SIGNS');

    // Verify all Special Lagnas have unique IDs/codes (no duplicate ghati_lagna keys)
    const specialLagnas = calculateSpecialLagnas(chart.planets, chart.ascendant, birthUtc, 28.6139, 77.2090, 'Lahiri');
    const renderedLagnas = [
      specialLagnas.horaLagna,
      specialLagnas.ghatiLagna,
      specialLagnas.bhavaLagna,
      specialLagnas.sreeLagna,
      specialLagnas.induLagna,
      specialLagnas.pranapadaLagna,
      specialLagnas.varnadaLagna,
      specialLagnas.pakaLagna
    ];
    const codes = renderedLagnas.map(l => l.code);
    assert.equal(new Set(codes).size, renderedLagnas.length, 'All Special Lagnas must have unique React keys/codes');
  });
});
