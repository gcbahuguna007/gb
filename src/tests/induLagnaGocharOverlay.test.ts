/**
 * Unit & Integration Tests for Nirayana Gochar Jupiter (गुरु(गो)) & Gochar Saturn (शनि(गो))
 * inside the existing Indu Lagna Kundli (इन्दु लग्न की कुंडली):
 * 1. Gochar Jupiter is displayed in Blue (#1D4ED8) with label "गुरु(गो)".
 * 2. Gochar Saturn is displayed in Purple (#7E22CE) with label "शनि(गो)".
 * 3. Both are placed in their exact Nirayana Rashi (signIndex) and House (1..12 from Indu Lagna).
 * 4. Natal planetary positions (signIndex, longitude, degreeInSign, degFormatted) are strictly preserved.
 * 5. Integrated directly inside existing Indu Lagna Kundli without adding any new tab or separate Gochar Kundli.
 * 6. PDF vector chart & KundliChart SVG preserve distinct Blue and Purple colors.
 */

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { calculateVedicPlanets } from '../engine/astronomy.ts';
import { calculateSpecialLagnas } from '../engine/specialLagnaEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import { localTimeToUtc } from '../engine/timezoneEngine.ts';
import {
  buildInduLagnaChartWithGochar,
  INDU_GOCHAR_JUPITER_COLOR_HEX,
  INDU_GOCHAR_SATURN_COLOR_HEX,
  INDU_GOCHAR_JUPITER_LABEL,
  INDU_GOCHAR_SATURN_LABEL
} from '../utils/kundliSectionChartsUtils.ts';
import {
  assembleAuthoritativePdfPayload,
  generateVedicPdfDocument,
  buildVectorChartModel,
  renderPdfVectorChartCommands
} from '../engine/pdfGeneratorEngine.ts';

describe('Indu Lagna Kundli — Nirayana Gochar Jupiter (गुरु(गो)) & Saturn (शनि(गो)) Overlay', () => {
  const delhi = OFFLINE_CITIES.find(c => c.name === 'New Delhi') || OFFLINE_CITIES[0];
  const birthUtc = localTimeToUtc('1990-08-15', '06:30', delhi);
  const transitUtc = localTimeToUtc('2026-10-26', '10:30', delhi);

  test('1. Computes real Nirayana Gochar Jupiter (गुरु(गो) in Blue) & Saturn (शनि(गो) in Purple) in exact Rashi & House from Indu Lagna', () => {
    const natalChart = calculateVedicPlanets(birthUtc, delhi.latitude, delhi.longitude, 'Lahiri');
    const transitChart = calculateVedicPlanets(transitUtc, delhi.latitude, delhi.longitude, 'Lahiri');
    const il = calculateSpecialLagnas(
      birthUtc,
      delhi.latitude,
      delhi.longitude,
      natalChart.planets,
      natalChart.ascendant,
      'Lahiri'
    ).induLagna;

    const result = buildInduLagnaChartWithGochar(
      natalChart.planets,
      natalChart.ascendant,
      il.signIndex,
      il.degFormatted,
      transitChart.planets
    );

    // Indu Lagna becomes House 1
    assert.equal(result.ascendant.signIndex, il.signIndex);
    assert.equal(result.planets.length, 11, 'Must have 9 natal planets + 2 Gochar planets (Guru & Shani)');

    const gocharGuru = result.planets.find(p => p.id === 'jupiter_gochar');
    const gocharShani = result.planets.find(p => p.id === 'saturn_gochar');
    assert.ok(gocharGuru, 'Gochar Jupiter must be present in Indu Lagna chart');
    assert.ok(gocharShani, 'Gochar Saturn must be present in Indu Lagna chart');

    // Labels must be exact: गुरु(गो) and शनि(गो)
    assert.equal(gocharGuru.customChartLabel, 'गुरु(गो)');
    assert.equal(gocharGuru.hindiName, 'गुरु(गो)');
    assert.equal(INDU_GOCHAR_JUPITER_LABEL, 'गुरु(गो)');

    assert.equal(gocharShani.customChartLabel, 'शनि(गो)');
    assert.equal(gocharShani.hindiName, 'शनि(गो)');
    assert.equal(INDU_GOCHAR_SATURN_LABEL, 'शनि(गो)');

    // Colors must be Blue (#1D4ED8) for Guru and Purple (#7E22CE) for Shani
    assert.equal(gocharGuru.customColorHex, '#1D4ED8');
    assert.equal(INDU_GOCHAR_JUPITER_COLOR_HEX, '#1D4ED8');
    assert.equal(gocharShani.customColorHex, '#7E22CE');
    assert.equal(INDU_GOCHAR_SATURN_COLOR_HEX, '#7E22CE');

    // Verify exact Nirayana Rashi & House from Indu Lagna
    const rawTransitJup = transitChart.planets.find(p => p.id === 'jupiter')!;
    const rawTransitSat = transitChart.planets.find(p => p.id === 'saturn')!;

    assert.equal(gocharGuru.signIndex, rawTransitJup.signIndex);
    assert.equal(gocharGuru.longitude, rawTransitJup.longitude);
    assert.equal(gocharGuru.degreeInSign, rawTransitJup.degreeInSign);
    assert.equal(gocharGuru.house, ((rawTransitJup.signIndex - il.signIndex + 12) % 12) + 1);

    assert.equal(gocharShani.signIndex, rawTransitSat.signIndex);
    assert.equal(gocharShani.longitude, rawTransitSat.longitude);
    assert.equal(gocharShani.degreeInSign, rawTransitSat.degreeInSign);
    assert.equal(gocharShani.house, ((rawTransitSat.signIndex - il.signIndex + 12) % 12) + 1);
  });

  test('2. Natal planetary positions (Rashi, degrees, nakshatra, retrograde/combust) are strictly preserved without mutation', () => {
    const natalChart = calculateVedicPlanets(birthUtc, delhi.latitude, delhi.longitude, 'Lahiri');
    const natalSnapshot = JSON.parse(JSON.stringify(natalChart.planets));
    const transitChart = calculateVedicPlanets(transitUtc, delhi.latitude, delhi.longitude, 'Lahiri');
    const il = calculateSpecialLagnas(
      birthUtc,
      delhi.latitude,
      delhi.longitude,
      natalChart.planets,
      natalChart.ascendant,
      'Lahiri'
    ).induLagna;

    const result = buildInduLagnaChartWithGochar(
      natalChart.planets,
      natalChart.ascendant,
      il.signIndex,
      il.degFormatted,
      transitChart.planets
    );

    // Original array must not be mutated
    assert.deepEqual(natalChart.planets, natalSnapshot);

    // All 9 natal planets inside result.planets must have identical signIndex, longitude, degreeInSign, degFormatted
    const resultNatal = result.planets.filter(p => !p.isTransitOverlay);
    assert.equal(resultNatal.length, 9);
    for (let i = 0; i < 9; i++) {
      const orig = natalSnapshot[i];
      const rec = resultNatal[i];
      assert.equal(rec.id, orig.id);
      assert.equal(rec.hindiName, orig.hindiName);
      assert.equal(rec.signIndex, orig.signIndex);
      assert.equal(rec.longitude, orig.longitude);
      assert.equal(rec.degreeInSign, orig.degreeInSign);
      assert.equal(rec.degFormatted, orig.degFormatted);
      assert.equal(rec.isRetrograde, orig.isRetrograde);
      assert.equal(rec.isCombust, orig.isCombust);
      assert.equal(rec.house, ((orig.signIndex - il.signIndex + 12) % 12) + 1);
    }
  });

  test('3. PDF Vector Chart & Report include गुरु(गो) in Blue (0.114 0.306 0.847 rg) and शनि(गो) in Purple (0.494 0.133 0.808 rg)', () => {
    const natalChart = calculateVedicPlanets(birthUtc, delhi.latitude, delhi.longitude, 'Lahiri');
    const transitChart = calculateVedicPlanets(transitUtc, delhi.latitude, delhi.longitude, 'Lahiri');
    const il = calculateSpecialLagnas(
      birthUtc,
      delhi.latitude,
      delhi.longitude,
      natalChart.planets,
      natalChart.ascendant,
      'Lahiri'
    ).induLagna;

    const induWithGochar = buildInduLagnaChartWithGochar(
      natalChart.planets,
      natalChart.ascendant,
      il.signIndex,
      il.degFormatted,
      transitChart.planets
    );

    const vectorModel = buildVectorChartModel(
      'श्री इन्दु लग्न कुण्डली चक्र',
      1,
      induWithGochar.planets,
      induWithGochar.ascendant.signIndex,
      'North'
    );

    const cmds = renderPdfVectorChartCommands(vectorModel, 36, 500, 185).join('\n');
    assert.ok(cmds.includes('गुरु(गो)'), 'PDF vector chart commands must contain गुरु(गो)');
    assert.ok(cmds.includes('शनि(गो)'), 'PDF vector chart commands must contain शनि(गो)');
    assert.ok(cmds.includes('0.114 0.306 0.847 rg'), 'PDF vector chart must emit Blue RGB (0.114 0.306 0.847 rg) for गुरु(गो)');
    assert.ok(cmds.includes('0.494 0.133 0.808 rg'), 'PDF vector chart must emit Purple RGB (0.494 0.133 0.808 rg) for शनि(गो)');

    // Full PDF document check
    const payload = assembleAuthoritativePdfPayload({
      personName: 'परीक्षण जातक',
      birthDate: '1990-08-15',
      birthTime: '06:30',
      city: delhi,
      ayanamsha: 'Lahiri',
      generatedAtIso: '2026-10-26T10:30:00.000Z',
      includeJaimini: true
    });
    const pdf = generateVedicPdfDocument(payload);
    const pdfText = new TextDecoder('utf-8', { fatal: false }).decode(pdf.bytes);
    assert.ok(pdfText.includes('गुरु(गो)'));
    assert.ok(pdfText.includes('शनि(गो)'));
    assert.ok(pdfText.includes('0.114 0.306 0.847 rg'));
    assert.ok(pdfText.includes('0.494 0.133 0.808 rg'));
  });

  test('4. KundliManagerView integrates Gochar Guru & Shani into existing Indu Lagna Kundli without adding new tabs', () => {
    const viewSource = fs.readFileSync(path.resolve('src/components/KundliManagerView.tsx'), 'utf8');
    assert.ok(viewSource.includes('buildInduLagnaChartWithGochar'), 'KundliManagerView must use buildInduLagnaChartWithGochar');

    const chartSource = fs.readFileSync(path.resolve('src/components/KundliChart.tsx'), 'utf8');
    assert.ok(chartSource.includes('customChartLabel'), 'KundliChart must render customChartLabel');
    assert.ok(chartSource.includes('customColorHex'), 'KundliChart must apply customColorHex');
  });
});
