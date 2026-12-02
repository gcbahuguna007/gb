import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateKundliMatching, GANA_MATRIX, NAKSHATRA_GANA,
  NAKSHATRA_NADI, NAKSHATRA_YONI, SIGN_VARNA, YONI_LIST
} from '../engine/matchmakingEngine.ts';
import {
  auditMatchmakingEditionCells, EDITION_TRANSCRIPTION_SOURCES,
  getDisputedKootaEditionComparisons, getEditionVashyaClass,
  INDEPENDENTLY_LEGIBLE_PRIMARY_EXAMPLES, isEditionDirectlyCertifiedForMatching,
  NEMICHANDRA_1981_PRIMARY_VASHYA_CLASSIFICATION,
  NEMICHANDRA_1981_PRIMARY_YONI_ENMITY, NUMERIC_PRIMARY_SCAN_VERIFICATION_GATES,
  summarizeEditionCellAudit
} from '../engine/matchmakingEditionCellAudit.ts';

const cells = auditMatchmakingEditionCells();
const summary = summarizeEditionCellAudit(cells);

function select(edition: string, koota: string, bride: string, groom: string) {
  const found = cells.find(x => x.edition === edition && x.koota === koota &&
    x.brideKey === bride && x.groomKey === groom);
  assert.ok(found, `Missing ${edition}: ${koota} ${bride}/${groom}`);
  return found;
}

test('all 1080 bride/groom score cells per edition are audited individually, including Moon half-sign Vashya splits', () => {
  const expected: Record<string, number> = {
    Varna: 16, Vashya: 576, Tara: 81, Yoni: 196,
    'Graha Maitri': 49, Gana: 9, Bhakoot: 144, Nadi: 9
  };
  assert.equal(cells.length, 2160);
  assert.equal(summary.length, 16);
  for (const edition of Object.keys(EDITION_TRANSCRIPTION_SOURCES)) {
    for (const [koota, count] of Object.entries(expected)) {
      const row = summary.find(x => x.edition === edition && x.koota === koota);
      assert.equal(row?.total, count, `${edition}/${koota} matrix incomplete`);
      assert.equal(row.matching + row.differing, count);
      assert.equal(row.secondaryEvidence, count, 'every transcribed cell remains qualified evidence');
    }
  }
  for (const x of cells) {
    assert.ok([0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 7, 8].includes(x.transcribedScore));
    assert.equal(x.matches, x.appScore === x.transcribedScore);
    assert.equal(x.evidence, 'scan-linked-secondary-transcription');
  }
});

test('the transcribed editions use materially different Vashya classes; current app disagrees on source-corroborated pair', () => {
  const nem = select('bharatiya-jyotish-nemichandra', 'Vashya', 'Taurus (0–15°)', 'Pisces (0–15°)');
  assert.equal(nem.transcribedScore, 2);
  assert.equal(nem.appScore, 1);
  assert.equal(nem.matches, false);
  const mc = select('muhurta-chintamani-joshi', 'Vashya', 'Taurus (0–15°)', 'Pisces (0–15°)');
  assert.equal(mc.transcribedScore, 2);
  assert.equal(mc.matches, false);
  // Distinguishes whole-sign from half-sign category assignments.
  const sagFirst = select('bharatiya-jyotish-nemichandra', 'Vashya', 'Sagittarius (0–15°)', 'Sagittarius (15–30°)');
  assert.equal(sagFirst.transcribedScore, 0);
  assert.equal(sagFirst.appScore, 1);
  assert.equal(sagFirst.matches, false);
  assert.ok(summary.filter(x => x.koota === 'Vashya').every(x => x.differing > 0));
});

test('Yoni directional 196 cells capture alternate editions alongside the explicitly adopted Panchang convention', () => {
  assert.equal(YONI_LIST.length, 14);
  const horseSheepMc = select('muhurta-chintamani-joshi', 'Yoni', 'Horse', 'Sheep');
  assert.equal(horseSheepMc.transcribedScore, 3);
  assert.equal(horseSheepMc.appScore, 3);
  const horseSheepN = select('bharatiya-jyotish-nemichandra', 'Yoni', 'Horse', 'Sheep');
  assert.equal(horseSheepN.transcribedScore, 3);
  const catHorseMc = select('muhurta-chintamani-joshi', 'Yoni', 'Cat', 'Horse');
  const catHorseN = select('bharatiya-jyotish-nemichandra', 'Yoni', 'Cat', 'Horse');
  assert.equal(catHorseMc.transcribedScore, 2);
  assert.equal(catHorseN.transcribedScore, 3);
  const amender = select('muhurta-chintamani-joshi', 'Yoni', 'Mongoose', 'Monkey');
  assert.equal(amender.transcribedScore, 2);
  assert.match(amender.note ?? '', /संपादकीय/);
  assert.ok(summary.filter(x => x.koota === 'Yoni').every(x => x.differing > 0));
});

test('primary printed 1981 Gana example corrects groom Deva / bride Rakshasa to zero', () => {
  assert.equal(GANA_MATRIX.Deva.Rakshasa, 0);
  assert.equal(GANA_MATRIX.Rakshasa.Deva, 1);
  for (const edition of Object.keys(EDITION_TRANSCRIPTION_SOURCES)) {
    assert.equal(select(edition, 'Gana', 'Rakshasa', 'Deva').appScore, 0);
    assert.equal(select(edition, 'Gana', 'Rakshasa', 'Deva').transcribedScore, 0);
    assert.equal(select(edition, 'Gana', 'Deva', 'Rakshasa').transcribedScore, 1);
  }
  const result = calculateKundliMatching(26.5 * (360 / 27), 2.5 * (360 / 27));
  const gana = result.gunas.find(x => x.name === 'Gana');
  assert.equal(gana?.obtainedPoints, 0, 'Revati groom / Krittika bride must be zero');
  assert.equal(gana?.isDosha, true);
  assert.equal(INDEPENDENTLY_LEGIBLE_PRIMARY_EXAMPLES.find(x => x.koota === 'Gana')?.points, 0);
});

test('other documented source table comparisons match the engine scoring conventions', () => {
  for (const edition of Object.keys(EDITION_TRANSCRIPTION_SOURCES)) {
    for (const koota of ['Varna', 'Tara', 'Graha Maitri', 'Gana', 'Bhakoot', 'Nadi']) {
      const row = summary.find(x => x.edition === edition && x.koota === koota);
      assert.equal(row?.differing, 0, `${edition}: ${koota} differs unexpectedly`);
    }
  }
});

test('source audit openly distinguishes readable primary examples from scan-linked transcriptions', () => {
  assert.equal(INDEPENDENTLY_LEGIBLE_PRIMARY_EXAMPLES.length, 4);
  assert.ok(INDEPENDENTLY_LEGIBLE_PRIMARY_EXAMPLES.every(x => x.url.includes('jainqq.org')));
  assert.ok(Object.values(EDITION_TRANSCRIPTION_SOURCES).every(x =>
    x.scannedOriginalUrl.includes('archive.org') && x.caveat.includes('लिप्यंतरण')));
  assert.ok(cells.some(x => x.note?.includes('संपादकीय')));
});

test('live 36-guna engine agrees with audited app columns across all 27×27 real nakshatra pairs', () => {
  const zodiac = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  const varnaNames = ['Shudra', 'Vaishya', 'Kshatriya', 'Brahmin'];
  const nadiNames = ['Adi', 'Madhya', 'Antya'];
  const nadiName = (n: string) => nadiNames.find(x => x.toLowerCase() === n.toLowerCase()) ?? n;
  const index = new Map(cells.filter(x => x.edition === 'muhurta-chintamani-joshi')
    .map(x => [`${x.koota}|${x.brideKey}|${x.groomKey}`, x.appScore]));
  const fromAudit = (koota: string, bride: string, groom: string) => {
    const key = `${koota}|${bride}|${groom}`;
    const value = index.get(key);
    assert.notEqual(value, undefined, `missing ${key}`);
    return value;
  };
  const moonAt = (n: number) => (n + 0.5) * (360 / 27);
  const vashyaLabel = (longitude: number) => {
    const sign = Math.floor(longitude / 30);
    const half = (longitude % 30) < 15 ? '0–15°' : '15–30°';
    return `${zodiac[sign]} (${half})`;
  };
  for (let groom = 0; groom < 27; groom++) for (let bride = 0; bride < 27; bride++) {
    const groomMoon = moonAt(groom), brideMoon = moonAt(bride);
    const score = calculateKundliMatching(groomMoon, brideMoon);
    const groomSign = Math.floor(groomMoon / 30), brideSign = Math.floor(brideMoon / 30);
    const pairings = [
      ['Varna', varnaNames[SIGN_VARNA[brideSign] - 1], varnaNames[SIGN_VARNA[groomSign] - 1]],
      ['Vashya', vashyaLabel(brideMoon), vashyaLabel(groomMoon)],
      ['Yoni', NAKSHATRA_YONI[bride].animal, NAKSHATRA_YONI[groom].animal],
      ['Gana', NAKSHATRA_GANA[bride], NAKSHATRA_GANA[groom]],
      ['Bhakoot', zodiac[brideSign], zodiac[groomSign]],
      ['Nadi', nadiName(NAKSHATRA_NADI[bride]), nadiName(NAKSHATRA_NADI[groom])]
    ] as const;
    for (const [koota, bKey, gKey] of pairings) {
      const real = score.gunas.find(x => x.name === koota);
      assert.equal(real?.obtainedPoints, fromAudit(koota, bKey, gKey), `${koota} ${groom}/${bride}`);
    }
    const tara = score.gunas.find(x => x.name === 'Tara');
    assert.ok(tara);
    const gTara = tara.groomValue.match(/तारा (\d+)/u)?.[1];
    const bTara = tara.brideValue.match(/तारा (\d+)/u)?.[1];
    assert.ok(gTara && bTara);
    assert.equal(tara.obtainedPoints, fromAudit('Tara', bTara, gTara));
    const graha = score.gunas.find(x => x.name === 'Graha Maitri');
    assert.ok(graha);
    assert.equal(graha.obtainedPoints, fromAudit('Graha Maitri',
      graha.brideValue.split(' ')[0], graha.groomValue.split(' ')[0]));
  }
});

test('1981 printed Vashya prose determines all category boundaries independently of app defaults', () => {
  const cases: readonly [number, string][] = [
    [2, 'Chatushpada'], [35, 'Chatushpada'], [125, 'Chatushpada'],
    [65, 'Dvipada'], [155, 'Dvipada'], [185, 'Dvipada'],
    [245, 'Dvipada'], [255, 'Chatushpada'],
    [275, 'Chatushpada'], [285, 'Jalachara'],
    [95, 'Keeta'], [215, 'Sarpa'], [307, 'Jalachara'], [347, 'Jalachara']
  ];
  for (const [longitude, expected] of cases) {
    assert.equal(getEditionVashyaClass('bharatiya-jyotish-nemichandra', longitude), expected);
  }
  assert.equal(getEditionVashyaClass('bharatiya-jyotish-nemichandra', -1), 'Jalachara');
  assert.equal(getEditionVashyaClass('bharatiya-jyotish-nemichandra', 360 + 95), 'Keeta');
  assert.match(NEMICHANDRA_1981_PRIMARY_VASHYA_CLASSIFICATION.evidenceKind, /not-numeric-point-chart/);
});

test('user-facing version comparison and PDF use same input scores but never silently alter the live score', () => {
  const data = getDisputedKootaEditionComparisons(345, 35);
  assert.equal(data.length, 2);
  const v = data.find(x => x.koota === 'Vashya');
  assert.ok(v);
  assert.equal(v.currentAppScore, 1);
  assert.equal(v.sourceTranscriptionScores['muhurta-chintamani-joshi'], 2);
  assert.equal(v.sourceTranscriptionScores['bharatiya-jyotish-nemichandra'], 2);
  assert.equal(v.matchesBothSources, false);
  const engine = calculateKundliMatching(345, 35);
  assert.equal(engine.gunas.find(x => x.name === 'Vashya')?.obtainedPoints, v.currentAppScore);
  assert.throws(() => getDisputedKootaEditionComparisons(NaN, 35), RangeError);
});

test('1981 original readable prose independently confirms all seven Yoni enmity pairs, not every printed numeric cell', () => {
  const animals = new Map(YONI_LIST.map(y => [y.animal, y.index]));
  for (const [a, b] of NEMICHANDRA_1981_PRIMARY_YONI_ENMITY.swornEnemyPairs) {
    const first = animals.get(a), second = animals.get(b);
    assert.notEqual(first, undefined);
    assert.notEqual(second, undefined);
    assert.equal(YONI_LIST[first!].swornEnemy, b);
    assert.equal(YONI_LIST[second!].swornEnemy, a);
    assert.equal(select('bharatiya-jyotish-nemichandra', 'Yoni', a, b).transcribedScore, 0);
    assert.equal(select('bharatiya-jyotish-nemichandra', 'Yoni', b, a).transcribedScore, 0);
  }
  assert.match(NEMICHANDRA_1981_PRIMARY_YONI_ENMITY.evidenceKind, /not-full-numeric/);
});

test('original scanned numeric charts are not auto-certified by secondary OCR/transcriptions', () => {
  for (const [edition, checks] of Object.entries(NUMERIC_PRIMARY_SCAN_VERIFICATION_GATES)) {
    assert.equal(checks.vashya.verified, false);
    assert.equal(checks.yoni.verified, false);
    assert.equal(isEditionDirectlyCertifiedForMatching(edition as keyof typeof NUMERIC_PRIMARY_SCAN_VERIFICATION_GATES), false);
  }
});
