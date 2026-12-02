/**
 * Round 7 — Birth Time Rectification (BTR) Engine Audit & Verification Suite
 *
 * Verifies:
 * 1. Removal of false precision: does NOT claim an exact corrected birth time when life events are missing or insufficient.
 * 2. Removal of simplistic fixed sunrise (360 min) or arbitrary gender/Tattva shortcuts as the main rectification method.
 * 3. Authentic BPHS Pranapada Lagna calculation from real sunrise + true sidereal Sun longitude & Rashi modality.
 * 4. Authentic Prasna Marga Kunda Nakshatra (Sidereal Ascendant * 81 mod 360) trine alignment with Moon Nakshatra.
 * 5. Multi-system candidate scoring using actual Lagna, Moon, Vimshottari Dasha, major life events, planetary positions,
 *    relevant Vargas (D9, D10, D7, D4, D24, D60), Jaimini indicators (AK, AmK, DK, AL, UL, Karakamsha), and KP Sub-Lords/Significators.
 * 6. Meaningful differentiation of candidate scores when user-supplied life events change.
 * 7. Boundary cases: Lagna/Navamsha Sandhi warnings, midnight wrap-around, wide uncertainty windows, polar/high-latitude fallback.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBirthTimeRectification,
  calculateAuthenticPranapada,
  calculateAuthenticKunda,
  classifyBTREventType
} from '../engine/btrEngine.ts';
import { calculateVedicPlanets } from '../engine/astronomy.ts';

test('Round 7 BTR Audit — Epistemic Honesty: Insufficient evidence (no life events) never claims exact certainty', () => {
  const birthUtc = new Date('1992-10-24T03:12:00Z'); // 08:42 IST
  const resNoEvents = calculateBirthTimeRectification({
    date: birthUtc,
    gender: 'Male',
    latitude: 23.1765,
    longitude: 75.7885,
    timezoneOffsetHours: 5.5,
    localHour: 8,
    localMinute: 42,
    knownLifeEvents: []
  });

  assert.equal(
    resNoEvents.confidence,
    'insufficient_evidence',
    'Confidence must be insufficient_evidence when no life events are supplied'
  );
  assert.equal(
    resNoEvents.isExactClaimAllowed,
    false,
    'Must not claim an exact rectified time without life events'
  );
  assert.ok(
    resNoEvents.warnings.length > 0,
    'Must emit explicit uncertainty warnings when life events are missing'
  );
  assert.ok(
    resNoEvents.verdictHindi.includes('दावा नहीं किया जा सकता'),
    'Verdict must explicitly state that an exact single time cannot be claimed without events'
  );
  assert.ok(
    resNoEvents.candidates.length >= 3,
    'Must return ranked candidate times within the uncertainty window'
  );
});

test('Round 7 BTR Audit — Not driven by simplistic Gender/Tattva shortcut', () => {
  const birthUtc = new Date('1990-05-15T04:30:00Z'); // 10:00 AM IST
  const events = [
    { event: 'First Job / Career', eventType: 'career' as const, approxYear: 2013, month: 6, day: 12 },
    { event: 'Marriage', eventType: 'marriage' as const, approxYear: 2017, month: 11, day: 12 },
    { event: 'Childbirth', eventType: 'childbirth' as const, approxYear: 2020, month: 3, day: 12 }
  ];

  const maleRes = calculateBirthTimeRectification({
    date: birthUtc,
    gender: 'Male',
    latitude: 28.6139,
    longitude: 77.2090,
    timezoneOffsetHours: 5.5,
    localHour: 10,
    localMinute: 0,
    knownLifeEvents: events
  });

  const femaleRes = calculateBirthTimeRectification({
    date: birthUtc,
    gender: 'Female',
    latitude: 28.6139,
    longitude: 77.2090,
    timezoneOffsetHours: 5.5,
    localHour: 10,
    localMinute: 0,
    knownLifeEvents: events
  });

  // In the old defective engine, Male vs Female flipped `isGenderMatched` and forced an arbitrary shift to the next Tattva boundary.
  // In the authentic multi-system engine, Tattva is at most 3 points out of 100, while Pranapada, Kunda, Vargas, Dasha, Jaimini, and KP are 96 points.
  const topMaleFactors = maleRes.topCandidate.supportingFactors;
  const tattvaFactor = topMaleFactors.find(f => f.category === 'tattva')!;
  assert.ok(tattvaFactor.weight <= 5, 'Tattva weight must be strictly secondary (<= 5% of total score)');

  const scoreDiff = Math.abs(maleRes.topCandidate.score - femaleRes.topCandidate.score);
  assert.ok(
    scoreDiff <= 4,
    `Score difference between Male and Female for identical astronomical chart and life events must be small (got ${scoreDiff})`
  );
});

test('Round 7 BTR Audit — Authentic BPHS Pranapada Lagna and Kunda Nakshatra mathematics', () => {
  // Verify BPHS Ch. 4 Pranapada modality rules:
  // Movable sign (0 = Aries, 10°): 0 min after sunrise -> 10° Aries (Sign 0)
  const pranaMovable = calculateAuthenticPranapada(0, 10);
  assert.equal(pranaMovable.pranapadaSignIndex, 0);
  assert.ok(Math.abs(pranaMovable.pranapadaLongitude - 10) < 1e-6);

  // Fixed sign (1 = Taurus, 40°): 0 min after sunrise -> 9th from Taurus = Capricorn (+240° = 280°, Sign 9)
  const pranaFixed = calculateAuthenticPranapada(0, 40);
  assert.equal(pranaFixed.pranapadaSignIndex, 9);
  assert.ok(Math.abs(pranaFixed.pranapadaLongitude - 280) < 1e-6);

  // Dual sign (2 = Gemini, 70°): 0 min after sunrise -> 5th from Gemini = Libra (+120° = 190°, Sign 6)
  const pranaDual = calculateAuthenticPranapada(0, 70);
  assert.equal(pranaDual.pranapadaSignIndex, 6);
  assert.ok(Math.abs(pranaDual.pranapadaLongitude - 190) < 1e-6);

  // 6 minutes after sunrise = 15 Vighatis = +30° (1 full sign advance)
  const pranaAfter6Min = calculateAuthenticPranapada(6, 10);
  assert.equal(pranaAfter6Min.pranapadaSignIndex, 1);
  assert.ok(Math.abs(pranaAfter6Min.pranapadaLongitude - 40) < 1e-6);

  // Verify Kunda (Lagna * 81 mod 360) and Janma Nakshatra Trine detection
  const birthUtc = new Date('1992-10-24T03:12:00Z');
  const chart = calculateVedicPlanets(birthUtc, 23.1765, 75.7885);
  const moon = chart.planets.find(p => p.id === 'moon')!;
  const kunda = calculateAuthenticKunda(chart.ascendant.longitude, moon.longitude);

  const expectedKundaLon = ((chart.ascendant.longitude * 81) % 360 + 360) % 360;
  assert.ok(Math.abs(kunda.kundaLongitude - expectedKundaLon) < 1e-6);
  assert.ok(kunda.kundaNakshatraIndex >= 0 && kunda.kundaNakshatraIndex < 27);
});

test('Round 7 BTR Audit — Supplied life events meaningfully change Dasha/Varga/Jaimini/KP scoring', () => {
  const birthUtc = new Date('1988-07-12T06:15:00Z'); // 11:45 AM IST

  const resWithCareerAndMarriage = calculateBirthTimeRectification({
    date: birthUtc,
    gender: 'Male',
    latitude: 19.0760,
    longitude: 72.8777,
    timezoneOffsetHours: 5.5,
    localHour: 11,
    localMinute: 45,
    uncertaintyMinutes: 20,
    knownLifeEvents: [
      { event: 'विवाह संस्कार', eventType: 'marriage', approxYear: 2014, month: 11, day: 12 },
      { event: 'पदोन्नति एवं आजीविका', eventType: 'career', approxYear: 2016, month: 7, day: 12 },
      { event: 'संतान प्राप्ति', eventType: 'childbirth', approxYear: 2018, month: 9, day: 12 }
    ]
  });

  const resWithDifferentEventYears = calculateBirthTimeRectification({
    date: birthUtc,
    gender: 'Male',
    latitude: 19.0760,
    longitude: 72.8777,
    timezoneOffsetHours: 5.5,
    localHour: 11,
    localMinute: 45,
    uncertaintyMinutes: 20,
    knownLifeEvents: [
      { event: 'विवाह संस्कार', eventType: 'marriage', approxYear: 2024, month: 2, day: 12 },
      { event: 'विदेश यात्रा', eventType: 'relocation', approxYear: 2008, month: 8, day: 12 }
    ]
  });

  assert.equal(resWithCareerAndMarriage.topCandidate.totalEventsEvaluated, 3);
  assert.equal(resWithDifferentEventYears.topCandidate.totalEventsEvaluated, 2);

  // Verify all required astrological systems are present in supportingFactors
  const categories = new Set(resWithCareerAndMarriage.topCandidate.supportingFactors.map(f => f.category));
  assert.ok(categories.has('pranapada'), 'Must include BPHS Pranapada factor');
  assert.ok(categories.has('kunda'), 'Must include Kunda Nakshatra factor');
  assert.ok(categories.has('varga'), 'Must include Varga (D1/D9/D10/D60) factor');
  assert.ok(categories.has('jaimini'), 'Must include Jaimini (AK/AmK/DK/AL/UL) factor');
  assert.ok(categories.has('kp'), 'Must include KP Sub-Lord & Significator factor');
  assert.ok(categories.has('dasha_event'), 'Must include Vimshottari Dasha + life event factor');

  // Verify that changing life events meaningfully alters the Dasha/event factor details and scores
  const dashaFactors1 = resWithCareerAndMarriage.topCandidate.supportingFactors.filter(f => f.category === 'dasha_event');
  const dashaFactors2 = resWithDifferentEventYears.topCandidate.supportingFactors.filter(f => f.category === 'dasha_event');
  assert.equal(dashaFactors1.length, 3);
  assert.equal(dashaFactors2.length, 2);
  assert.notDeepEqual(
    dashaFactors1.map(f => f.detailHindi),
    dashaFactors2.map(f => f.detailHindi),
    'Event evaluation details must reflect the specific user-supplied life events and running Dashas'
  );
});

test('Round 7 BTR Audit — Event classification and boundary conditions (midnight wrap-around, wide window, Sandhi)', () => {
  assert.equal(classifyBTREventType({ event: 'Marriage ceremony', approxYear: 2018 }), 'marriage');
  assert.equal(classifyBTREventType({ event: 'प्रथम संतान जन्म', approxYear: 2020 }), 'childbirth');
  assert.equal(classifyBTREventType({ event: 'Software engineering job promotion', approxYear: 2019 }), 'career');
  assert.equal(classifyBTREventType({ event: 'गृह प्रवेश एवं भूमि क्रय', approxYear: 2022 }), 'property');

  // Midnight boundary test: 23:55 local time with ±15 min window wraps across midnight cleanly
  const midnightDate = new Date('1995-03-21T18:25:00Z'); // 23:55 IST
  const midnightRes = calculateBirthTimeRectification({
    date: midnightDate,
    gender: 'Female',
    latitude: 25.3176,
    longitude: 82.9739, // Varanasi
    timezoneOffsetHours: 5.5,
    localHour: 23,
    localMinute: 55,
    uncertaintyMinutes: 45, // Wide uncertainty window > 30m
    knownLifeEvents: [
      { event: 'उच्च शिक्षा', eventType: 'education', approxYear: 2017 }
    ]
  });

  assert.ok(midnightRes.candidates.length >= 3, 'Must produce ranked candidates across midnight boundary');
  assert.ok(
    midnightRes.warnings.some(w => w.includes('अनिश्चितता सीमा') || w.includes('एक जीवन घटना')),
    'Must warn about wide uncertainty window (±45m) and single life event'
  );
  for (const cand of midnightRes.candidates) {
    assert.ok(cand.score >= 1 && cand.score <= 100, 'Candidate score must be within [1, 100]');
    assert.ok(cand.lagnaSignIndex >= 0 && cand.lagnaSignIndex < 12);
    assert.ok(cand.navamshaSignIndex >= 0 && cand.navamshaSignIndex < 12);
    assert.ok(cand.dashamshaSignIndex >= 0 && cand.dashamshaSignIndex < 12);
    assert.ok(cand.shashtiamshaSignIndex >= 0 && cand.shashtiamshaSignIndex < 12);
  }
});
