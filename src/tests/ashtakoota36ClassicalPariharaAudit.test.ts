import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateKundliMatching, areMutualNaturalFriends, moonNavamshaSignIndex,
  NAKSHATRA_NADI, PLANET_MAITRI
} from '../engine/matchmakingEngine.ts';
import { MATCHING_EDITION_REFERENCE_MATRIX } from '../engine/matchmakingEditionReferences.ts';

const padaMoon = (i: number) => (i + 0.5) * (360 / 108);
const nakMoon = (i: number) => (i + 0.5) * (360 / 27);
const component = (groom: number, bride: number, koota: string) => {
  const row = calculateKundliMatching(groom, bride).gunas.find(g => g.name === koota);
  assert.ok(row, `Missing koota ${koota}`);
  return row;
};

test('MC 6.21: exhaustive 108×108 birth-pada cases always preserve the original 36-point sum after parihara', () => {
  const maxima = [1, 2, 3, 4, 5, 6, 7, 8];
  let scanned = 0;
  let withExceptions = 0;
  for (let groom = 0; groom < 108; groom++) {
    for (let bride = 0; bride < 108; bride++) {
      const matched = calculateKundliMatching(padaMoon(groom), padaMoon(bride));
      assert.deepEqual(matched.gunas.map(k => k.maxPoints), maxima);
      for (const koota of matched.gunas) {
        assert.ok(koota.obtainedPoints >= 0 && koota.obtainedPoints <= koota.maxPoints);
        assert.equal(koota.effectivePoints, koota.obtainedPoints,
          `${koota.name}: no additional 36-guna points may be manufactured by parihara`);
      }
      const sum = matched.gunas.reduce((acc, k) => acc + k.obtainedPoints, 0);
      assert.equal(matched.totalPointsObtained, sum);
      assert.equal(matched.effectivePointsWithParihara, sum);
      assert.equal(matched.pariharaPointsAdded, 0);
      if (matched.gunas.some(k => k.hasDoshaParihara)) {
        withExceptions++;
        assert.match(matched.detailedAssessmentHindi.join(' '), /मूल 36 गुणों के अंक नहीं बदलते/);
      }
      scanned++;
    }
  }
  assert.equal(scanned, 11_664);
  assert.ok(withExceptions > 100, 'exceptions must be exercised, not only the no-dosha path');
});

test('MC 6.24 Tara: both directional 9-fold distances checked for every 27×27 Nakshatra pair', () => {
  const favorable = new Set([1, 2, 4, 6, 8, 9]);
  for (let groom = 0; groom < 27; groom++) for (let bride = 0; bride < 27; bride++) {
    const fwd = ((bride - groom + 27) % 9) + 1;
    const back = ((groom - bride + 27) % 9) + 1;
    const expected = (favorable.has(fwd) ? 1.5 : 0) + (favorable.has(back) ? 1.5 : 0);
    assert.equal(component(nakMoon(groom), nakMoon(bride), 'Tara').obtainedPoints,
      expected, `${groom}/${bride}`);
  }
});

test('MC 6.31: independent 12×12 Rashi distance checks for the six Bhakoot fault directions', () => {
  const unfavorable = new Set([2, 5, 6, 8, 9, 12]);
  for (let groom = 0; groom < 12; groom++) for (let bride = 0; bride < 12; bride++) {
    const distance = ((bride - groom + 12) % 12) + 1;
    assert.equal(component(groom * 30 + 15, bride * 30 + 15, 'Bhakoot').obtainedPoints,
      unfavorable.has(distance) ? 0 : 7, `${groom}/${bride}`);
  }
});

test('MC 6.34: 27 Nakshatras follow independently listed Adi/Madhya/Antya groups', () => {
  const adi = new Set([0, 5, 6, 11, 12, 17, 18, 23, 24]);
  const madhya = new Set([1, 4, 7, 10, 13, 16, 19, 22, 25]);
  assert.equal(adi.size + madhya.size, 18);
  for (let i = 0; i < 27; i++) {
    assert.equal(NAKSHATRA_NADI[i], adi.has(i) ? 'Adi' : madhya.has(i) ? 'Madhya' : 'Antya');
  }
});

test('MC 6.32: one-sided Friend/Neutral is not treated as mutual friendship for Bhakoot cancellation', () => {
  assert.equal(PLANET_MAITRI.Mercury.Saturn, 'Neutral');
  assert.equal(PLANET_MAITRI.Saturn.Mercury, 'Friend');
  assert.equal(areMutualNaturalFriends('Mercury', 'Saturn'), false);
  const pair = calculateKundliMatching(padaMoon(18), padaMoon(81));
  assert.equal(pair.gunas.find(k => k.name === 'Graha Maitri')?.obtainedPoints, 4);
  const bhakoot = pair.gunas.find(k => k.name === 'Bhakoot');
  assert.equal(bhakoot?.obtainedPoints, 0);
  assert.equal(bhakoot?.hasDoshaParihara, false);
  assert.equal(bhakoot?.effectivePoints, 0);
});

test('MC 6.32: distinguishes identical sign-ruler exception from conditional mutual-friend exception', () => {
  const oneRuler = calculateKundliMatching(padaMoon(0), padaMoon(68));
  assert.equal(oneRuler.gunas[6].obtainedPoints, 0);
  assert.equal(oneRuler.gunas[7].obtainedPoints, 0, 'Nadi purity is not silently assumed');
  assert.equal(oneRuler.gunas[6].hasDoshaParihara, true, 'identical Moon sign ruler');
  const mutualFriends = calculateKundliMatching(padaMoon(0), padaMoon(36));
  assert.equal(mutualFriends.gunas[6].obtainedPoints, 0);
  assert.equal(mutualFriends.gunas[7].obtainedPoints, 8);
  assert.equal(mutualFriends.gunas[6].hasDoshaParihara, true);
  assert.equal(mutualFriends.gunas[6].effectivePoints, 0);
});

test('Navamsha sign calculation handles sign boundaries and full-circle wrapping', () => {
  assert.equal(moonNavamshaSignIndex(0), 0);
  assert.equal(moonNavamshaSignIndex(30), 9);
  assert.equal(moonNavamshaSignIndex(60), 6);
  assert.equal(moonNavamshaSignIndex(360), 0);
  assert.equal(moonNavamshaSignIndex(-360), 0);
  assert.equal(moonNavamshaSignIndex(-0.001), 11);
  assert.throws(() => moonNavamshaSignIndex(NaN), RangeError);
});

test('MC 6.33: Moon Navamsha lord friendship can exempt Gana despite unfriendly Rashi lords', () => {
  // Groom Moon: Ashwini first pada; bride Moon: Krittika fourth pada.
  const groom = padaMoon(0), bride = padaMoon(11);
  assert.equal(moonNavamshaSignIndex(groom), 0); // Mars
  assert.equal(moonNavamshaSignIndex(bride), 11); // Jupiter
  assert.equal(areMutualNaturalFriends('Mars', 'Jupiter'), true);
  const gana = component(groom, bride, 'Gana');
  assert.equal(gana.obtainedPoints, 0);
  assert.equal(gana.hasDoshaParihara, true);
  assert.equal(gana.effectivePoints, 0);
  assert.match(gana.doshaExceptionHindi ?? '', /नवांश.*6\.33/);
});

test('MC 6.36: all three documented Nadi exceptions are independent of the unchanged 0/8 score', () => {
  for (const [g, b, explanation] of [
    [9, 12, 'राशि'],      // same Moon sign, different Nakshatra
    [8, 9, 'नक्षत्र'],    // same Nakshatra, different Moon signs
    [0, 1, 'चरण']         // same Nakshatra and Moon sign, different padas
  ] as const) {
    const nadi = component(padaMoon(g), padaMoon(b), 'Nadi');
    assert.equal(nadi.obtainedPoints, 0);
    assert.equal(nadi.effectivePoints, 0);
    assert.equal(nadi.hasDoshaParihara, true);
    assert.match(nadi.doshaExceptionHindi ?? '', new RegExp(explanation));
  }
  const samePada = component(padaMoon(0), padaMoon(0), 'Nadi');
  assert.equal(samePada.obtainedPoints, 0);
  assert.equal(samePada.hasDoshaParihara, false);
});

test('Classical source register correctly cites MC 6.36 (not 6.35) for Nadi/Gana exceptions', () => {
  const nadi = MATCHING_EDITION_REFERENCE_MATRIX.find(r => r.koota === 'Nadi');
  const gana = MATCHING_EDITION_REFERENCE_MATRIX.find(r => r.koota === 'Gana');
  assert.match(nadi?.originalVerses ?? '', /6\.36/);
  assert.match(gana?.originalVerses ?? '', /6\.36/);
  assert.doesNotMatch(nadi?.originalVerses ?? '', /6\.35/);
  assert.ok(MATCHING_EDITION_REFERENCE_MATRIX.some(r => r.koota === 'Vashya' && r.sourceStatus === 'convention-unverified'));
  assert.ok(MATCHING_EDITION_REFERENCE_MATRIX.some(r => r.koota === 'Yoni' && r.sourceStatus === 'convention-unverified'));
});
