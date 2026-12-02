import { calculateJaimini } from '../engine/jaiminiEngine.ts';
import { calculateSpecialLagnas } from '../engine/specialLagnaEngine.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { calculateVedicPlanets } from '../engine/astronomy.ts';
import {
  calculateSarvatobhadraAndNakshatraVedha,
  calculateShubhaAshubhaGocharVedha,
  calculateTarabalaChakra,
  getNakshatra28FromLongitude,
  NAKSHATRAS_28,
} from '../engine/gocharAdvancedEngine.ts';

test('Gochar UI contains the 4 new sub-tabs in gochar-subtab-grid', () => {
  const kundliViewPath = path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx');
  const source = fs.readFileSync(kundliViewPath, 'utf8');

  const gocharStart = source.indexOf('data-testid="d1-section-gochar"');
  assert.ok(gocharStart > 0, 'Gochar section must exist');
  const gocharSlice = source.slice(gocharStart, gocharStart + 4500);

  assert.ok(gocharSlice.includes('data-testid="gochar-subtab-grid"'));
  assert.ok(gocharSlice.includes("{ key: 'sarvatobhadra', label: 'सर्वतोभद्र चक्र' }"));
  assert.ok(gocharSlice.includes("{ key: 'nakshatra_vedha', label: 'नक्षत्र वेध विश्लेषण' }"));
  assert.ok(gocharSlice.includes("{ key: 'shubha_ashubha_vedha', label: 'शुभ-अशुभ वेध' }"));
  assert.ok(gocharSlice.includes("{ key: 'tarabala', label: 'ताराबल चक्र' }"));
});

test('Sarvatobhadra Chakra 9x9 grid and 28-Nakshatra Vedha rays calculate accurately', () => {
  const natalChart = calculateVedicPlanets(new Date('1990-05-15T05:00:00Z'), 28.6139, 77.209);
  const transitChart = calculateVedicPlanets(new Date('2025-03-20T06:30:00Z'), 28.6139, 77.209);

  assert.equal(NAKSHATRAS_28.length, 28, 'Must have 28 Nakshatras including Abhijit');
  // Check Abhijit span around 278 degrees (Capricorn)
  const abhijitCheck = getNakshatra28FromLongitude(278.0);
  assert.equal(abhijitCheck.hindiName, 'अभिजित');
  assert.equal(abhijitCheck.row, 8);
  assert.equal(abhijitCheck.col, 2);

  const sbc = calculateSarvatobhadraAndNakshatraVedha(
    natalChart.planets,
    transitChart.planets,
    natalChart.ascendant.signIndex,
    'राकेश'
  );

  // 9x9 = 81 cells
  assert.equal(sbc.grid.length, 9);
  for (const row of sbc.grid) {
    assert.equal(row.length, 9);
  }

  // Verify 4 corner Swara cells
  assert.equal(sbc.grid[0][0].type, 'swara');
  assert.equal(sbc.grid[0][8].type, 'swara');
  assert.equal(sbc.grid[8][8].type, 'swara');
  assert.equal(sbc.grid[8][0].type, 'swara');

  // Verify 28 Nakshatra cells on perimeter
  let nakCellCount = 0;
  let rashiCellCount = 0;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (sbc.grid[r][c].type === 'nakshatra') nakCellCount++;
      if (sbc.grid[r][c].type === 'rashi') rashiCellCount++;
    }
  }
  assert.equal(nakCellCount, 28, 'Perimeter must have exactly 28 Nakshatra cells');
  assert.equal(rashiCellCount, 12, 'Inner ring must have all 12 Rashi cells');

  // Verify all 9 transit planets have 3-directional Nakshatra Vedha computed
  assert.equal(sbc.planetVedhaList.length, 9);
  for (const pv of sbc.planetVedhaList) {
    assert.ok(pv.occupiedNakshatra28.length > 0);
    assert.ok(pv.vamaVedha.targetNakshatra.length > 0);
    assert.ok(pv.sammukhaVedha.targetNakshatra.length > 0);
    assert.ok(pv.dakshinaVedha.targetNakshatra.length > 0);
  }
});

test('Shubha-Ashubha Gochar Vedha enforces classical Vedha pairs and Sun-Saturn / Moon-Mercury exceptions', () => {
  const baseChart = calculateVedicPlanets(new Date('1990-05-15T05:00:00Z'), 28.6139, 77.209);
  const natalMoonSign = 0; // Mesha (Aries)

  // Construct synthetic transit positions to test exact classical rules:
  // 1) Sun in 3rd from Moon (signIndex 2 = Mithuna) -> Shubha house (3), Vedha house is 9th (signIndex 8 = Dhanu)
  //    Put Saturn in 9th (signIndex 8). Because Sun & Saturn have classical exception, Sun MUST NOT be Vedha-blocked!
  // 2) Jupiter in 2nd from Moon (signIndex 1 = Vrishabha) -> Shubha house (2), Vedha house is 12th (signIndex 11 = Meena)
  //    Put Mars in 12th (signIndex 11). Mars obstructs Jupiter -> Jupiter MUST be Vedha-blocked!
  const customTransits = baseChart.planets.map((p) => {
    const id = p.id.toLowerCase();
    if (id === 'sun') return { ...p, signIndex: 2 }; // 3rd house from Mesha
    if (id === 'saturn') return { ...p, signIndex: 8 }; // 9th house from Mesha (Sun's vedha house, but exempt!)
    if (id === 'jupiter') return { ...p, signIndex: 1 }; // 2nd house from Mesha
    if (id === 'mars') return { ...p, signIndex: 11 }; // 12th house from Mesha (Jupiter's vedha house!)
    return { ...p, signIndex: 0 };
  });

  const result = calculateShubhaAshubhaGocharVedha(natalMoonSign, 0, customTransits);
  assert.equal(result.rows.length, 9);

  const sunRow = result.rows.find((r) => r.planetId.toLowerCase() === 'sun')!;
  assert.equal(sunRow.houseFromMoon, 3);
  assert.equal(sunRow.isRawShubha, true);
  assert.equal(sunRow.isVedhaBlocked, false, 'Saturn in 9th must not block Sun in 3rd due to Sun-Saturn exception');
  assert.ok(sunRow.exemptPlanetsInVedhaHouse.includes('शनि'));
  assert.equal('finalStatusType' in sunRow, false, 'Predictive verdicts must not be generated');

  const jupRow = result.rows.find((r) => r.planetId.toLowerCase() === 'jupiter')!;
  assert.equal(jupRow.houseFromMoon, 2);
  assert.equal(jupRow.isRawShubha, true);
  assert.equal(jupRow.isVedhaBlocked, true, 'Mars in 12th must block Jupiter in 2nd');
  assert.ok(jupRow.obstructingPlanets.includes('मंगल'));
  assert.equal('detailedPhala' in jupRow, false, 'Predictive prose must not be generated');
});

test('Tarabala Chakra computes 9 Taras across 3 Paryayas (27 Nakshatras) accurately', () => {
  const natalChart = calculateVedicPlanets(new Date('1990-05-15T05:00:00Z'), 28.6139, 77.209);
  const transitChart = calculateVedicPlanets(new Date('2025-03-20T06:30:00Z'), 28.6139, 77.209);

  const janmaNakIdx = 3; // Rohini (index 3)
  const tarabala = calculateTarabalaChakra(janmaNakIdx, 1, transitChart.planets, natalChart.planets);

  assert.equal(tarabala.janmaNakshatraIndex, 3);
  assert.equal(tarabala.janmaNakshatraHindi, 'रोहिणी');
  assert.equal(tarabala.taraMatrix.length, 9, 'Must have 9 Tara rows');

  // Row 0 is Janma Tara (1st, 10th, 19th from Rohini)
  // Rohini = 3 -> Paryaya 1 = 3 (रोहिणी), Paryaya 2 = (3+9)%27 = 12 (हस्त), Paryaya 3 = (3+18)%27 = 21 (श्रवण)
  const janmaTaraRow = tarabala.taraMatrix[0];
  assert.equal(janmaTaraRow.tara.taraName, 'जन्म तारा');
  assert.equal(janmaTaraRow.paryaya1.nakshatraHindi, 'रोहिणी');
  assert.equal(janmaTaraRow.paryaya2.nakshatraHindi, 'हस्त');
  assert.equal(janmaTaraRow.paryaya3.nakshatraHindi, 'श्रवण');

  // Row 1 is Sampat Tara (2nd, 11th, 20th)
  const sampatTaraRow = tarabala.taraMatrix[1];
  assert.equal(sampatTaraRow.tara.taraName, 'सम्पत तारा');
  assert.equal(sampatTaraRow.tara.isAuspicious, true);
  assert.equal(sampatTaraRow.paryaya1.nakshatraHindi, 'मृगशिरा');

  assert.equal(tarabala.planetTarabalaRows.length, 9);
  for (const pRow of tarabala.planetTarabalaRows) {
    assert.ok(pRow.distanceFromJanma >= 1 && pRow.distanceFromJanma <= 27);
    assert.ok(pRow.taraNumber >= 1 && pRow.taraNumber <= 9);
    assert.ok([1, 2, 3].includes(pRow.paryaya));
  }
});

test('Arudha Lagna data flow is unified across Jaimini, SpecialLagna, and KundliManagerView', () => {
  const natalChart = calculateVedicPlanets(new Date('1990-05-15T05:00:00Z'), 28.6139, 77.209);

  const jaimini = calculateJaimini(natalChart.planets, natalChart.ascendant, new Date('1990-05-15T05:00:00Z'));
  const special = calculateSpecialLagnas(
    new Date('1990-05-15T05:00:00Z'),
    28.6139,
    77.209,
    natalChart.planets,
    natalChart.ascendant,
    'Lahiri'
  );

  // jaimini.arudhaLagna, jaimini.allArudhas[0], and special.arudhaLagna must all agree
  assert.equal(jaimini.arudhaLagna.signIndex, jaimini.allArudhas[0].signIndex);
  assert.equal(jaimini.arudhaLagna.signHindiName, jaimini.allArudhas[0].signHindiName);
  assert.equal(jaimini.arudhaLagna.houseLordName, jaimini.allArudhas[0].houseLordName);
  assert.equal(jaimini.arudhaLagna.lordSignIndex, jaimini.allArudhas[0].lordSignIndex);
  assert.ok(jaimini.arudhaLagna.exceptionRuleHindi && jaimini.arudhaLagna.exceptionRuleHindi.length > 0);
  assert.equal(special.arudhaLagna.signIndex, jaimini.arudhaLagna.signIndex);
  assert.equal(special.arudhaLagna.house, jaimini.arudhaLagna.houseFromLagna);
});
