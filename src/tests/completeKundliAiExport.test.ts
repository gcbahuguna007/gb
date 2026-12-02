import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  formatKundliAiShare,
  formatKundliTextShare,
  safeCopyToClipboard,
  KundliSharePayload
} from '../utils/kundliShareUtils.ts';
import { calculateVedicPlanets } from '../engine/astronomy.ts';
import { calculateDivisionalChart } from '../engine/vargaEngine.ts';
import { calculateAshtakavarga } from '../engine/ashtakavargaEngine.ts';
import { calculateVimshottariDasha } from '../engine/dashaEngine.ts';

test('सम्पूर्ण कुण्डली (All Total) AI Format Export - Full Astrology Data & Schema Validation', async () => {
  const sampleDate = new Date('1992-10-24T05:30:00Z');
  const chart = calculateVedicPlanets(sampleDate, 28.6139, 77.209, 'Lahiri');
  const d9 = calculateDivisionalChart(chart.planets, chart.ascendant, 9);
  const moon = chart.planets.find(p => p.id === 'moon')!;
  const dashas = calculateVimshottariDasha(moon.longitude, sampleDate, 2);
  const av = calculateAshtakavarga(chart.planets, chart.ascendant);

  const payload: KundliSharePayload = {
    personName: 'गणेश बहुगुणा',
    gender: 'पुरुष',
    birthDateFormatted: '24-10-1992',
    birthTime: '11:00',
    birthPlace: 'नई दिल्ली, दिल्ली',
    latitude: 28.6139,
    longitude: 77.209,
    timezoneOffset: 5.5,
    ayanamshaName: chart.ayanamshaName,
    ayanamshaValueFormatted: `${chart.ayanamsha.toFixed(2)}°`,
    chartLabel: 'लग्न कुंडली (D1)',
    ascendant: chart.ascendant,
    d9Ascendant: d9.ascendant,
    planets: chart.planets,
    d9Planets: d9.planets,
    houses: chart.houses,
    dashaList: dashas,
    ashtakavarga: av,
    parsedBirthDate: sampleDate
  };

  const aiOutput = formatKundliAiShare(payload, new Date('2025-01-01T00:00:00Z'));

  // 1. Must never contain 'undefined' or 'NaN' in text
  assert.equal(aiOutput.includes('undefined'), false, 'AI output must not contain undefined');
  assert.equal(aiOutput.includes('NaN'), false, 'AI output must not contain NaN');

  // 2. Exact Header & Astrological System Prompt Context
  assert.ok(
    aiOutput.includes('# AI ज्योतिष विश्लेषण इनपुट (Vedic Kundli AI Format)'),
    'Must include standard AI format header'
  );
  assert.ok(
    aiOutput.includes('AI ज्योतिषी निर्देश (System Instructions for AI)'),
    'Must include comprehensive AI persona instructions'
  );
  assert.ok(
    aiOutput.includes('बृहत्पाराशर होराशास्त्र') && aiOutput.includes('जैमिनी'),
    'Must cite classical Parashari & Jaimini foundations'
  );

  // 3. Native Birth Details
  assert.ok(aiOutput.includes('## 1. जातक जन्म विवरण (Native\'s Birth Details)'), 'Must include birth details section');
  assert.ok(aiOutput.includes('गणेश बहुगुणा'), 'Must include native name');
  assert.ok(aiOutput.includes('24-10-1992'), 'Must include birth date');
  assert.ok(aiOutput.includes('नई दिल्ली'), 'Must include birth place');
  assert.ok(aiOutput.includes('अयनांश'), 'Must include ayanamsha');

  // 4. Panchang Vivaran
  assert.ok(aiOutput.includes('## 2. जन्मकालिक पंचांग (Panchang at Birth)'), 'Must include Panchang at birth');
  assert.ok(aiOutput.includes('तिथि') && aiOutput.includes('वार') && aiOutput.includes('जन्म नक्षत्र'), 'Must include core panchang elements');

  // 5. Avakahada Chakra
  assert.ok(
    aiOutput.includes('## 3. अवकहड़ा चक्र (Avakahada Chakra / Astrological Constitution)'),
    'Must include Avakahada chakra'
  );
  assert.ok(aiOutput.includes('वर्ण') && aiOutput.includes('वश्य') && aiOutput.includes('नाड़ी'), 'Must include Avakahada varna, vashya, nadi');

  // 6. Spashta Graha Table with pure Hindi planet names & Kala/Vikala speed
  assert.ok(
    aiOutput.includes('## 4. स्पष्ट लग्न एवं नवग्रह विस्तृत तालिका (Ascendant & 9 Grahas Table)'),
    'Must include Spashta Graha table'
  );
  const hindiGrahas = ['सूर्य', 'चंद्र', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि', 'राहु', 'केतु'];
  for (const g of hindiGrahas) {
    assert.ok(aiOutput.includes(g), `Spashta Graha table must contain Hindi name ${g}`);
  }
  // Table must not contain English name in parentheses for grahas e.g. "Sun (Sun)" or "सूर्य (Sun)"
  assert.equal(aiOutput.includes('सूर्य (Sun)'), false, 'Graha table must display pure Hindi names without English');
  assert.equal(aiOutput.includes('चंद्र (Moon)'), false, 'Graha table must display pure Hindi names without English');
  assert.ok(aiOutput.includes('दैनिक गति (कला/विकला)'), 'Must include Kala/Vikala daily speed column');

  // 7. Bhava Chalit 12 Bhavas
  assert.ok(
    aiOutput.includes('## 5. द्वादश भाव स्थिति (Bhava Chalit / Houses 1 to 12)'),
    'Must include 12 Bhavas table'
  );
  assert.ok(aiOutput.includes('तनु भाव') && aiOutput.includes('व्यय भाव'), 'Must detail Bhavas from 1st to 12th');

  // 8. Shodashvarga 16 Divisional Charts
  assert.ok(
    aiOutput.includes('## 6. षोडशवर्ग चक्र सारणी (16 Classical Divisional Charts Placements)'),
    'Must include 16 Divisional charts table'
  );
  assert.ok(aiOutput.includes('D1 लग्न') && aiOutput.includes('D9 नवांश') && aiOutput.includes('D10 दशमांश') && aiOutput.includes('D60 षष्ट्यंश'), 'Must include verified Shodashvargas');

  // 9. Planetary Avasthas and Strengths
  assert.ok(
    aiOutput.includes('## 7. ग्रह अवस्था एवं बल (Planetary Avasthas & Strengths)'),
    'Must include Planetary Avasthas section'
  );
  assert.ok(
    aiOutput.includes('बालादि') && aiOutput.includes('जाग्रतादि') && aiOutput.includes('दीप्तादि') && aiOutput.includes('विंशोपक बल'),
    'Must include Baladi, Jagratadi, Deeptadi, Vimshopaka Bala'
  );

  // 10. Ashtakavarga
  assert.ok(
    aiOutput.includes('## 8. अष्टकवर्ग विवरण (Ashtakavarga Analysis)'),
    'Must include Ashtakavarga section'
  );
  assert.ok(aiOutput.includes('सर्वाष्टकवर्ग (SAV)') && aiOutput.includes('337 बिंदु'), 'Must include SAV total points');

  // 11. Vimshottari Dasha
  assert.ok(
    aiOutput.includes('## 9. विंशोत्तरी महादशा चक्र (Vimshottari Dasha)'),
    'Must include Vimshottari dasha section'
  );
  assert.ok(aiOutput.includes('जन्म समय दशा शेष') && aiOutput.includes('सम्पूर्ण महादशा अनुक्रम'), 'Must include birth balance and 120-year sequence');

  // 12. Special Lagnas & Jaimini Karakas
  assert.ok(
    aiOutput.includes('## 10. विशेष लग्न एवं जैमिनी चर कारक (Special Lagnas & Jaimini Karakas)'),
    'Must include Special Lagnas and Jaimini Karakas'
  );
  assert.ok(aiOutput.includes('आरूढ़ लग्न (AL)') && aiOutput.includes('इंदु लग्न (IL)'), 'Must include Arudha & Indu Lagna');
  assert.ok(aiOutput.includes('AK') && aiOutput.includes('AmK') && aiOutput.includes('DK'), 'Must include Chara Karakas');

  // 13. Yogas & Doshas
  assert.ok(
    aiOutput.includes('## 11. प्रमुख योग एवं मांगलिक विचार (Key Yogas & Doshas)'),
    'Must include Key Yogas & Doshas'
  );
  assert.ok(aiOutput.includes('मांगलिक'), 'Must evaluate Manglik consideration');

  // 14. AI Consultation Questions
  assert.ok(
    aiOutput.includes('## 12. AI फलकथन एवं परामर्श निर्देश (AI Astrological Consultation Questions)'),
    'Must include consultation questions for AI'
  );

  // 15. Structured JSON Payload with schema
  assert.ok(
    aiOutput.includes('"schema": "vedic_kundli_ai_v1"'),
    'JSON payload must declare schema vedic_kundli_ai_v1'
  );
  assert.ok(
    aiOutput.includes('"planetsD1AndD9"') && aiOutput.includes('"sarvashtakavargaBySignNumber"'),
    'JSON payload must maintain backward compatibility keys'
  );
  assert.ok(
    aiOutput.includes('"shodashvargas"') && aiOutput.includes('"planetaryAvasthas"'),
    'JSON payload must include enriched Shodashvargas and Avasthas'
  );
});

test('UI Verification: KundliManagerView permits AI copy via 3-dot request, not share modal', () => {
  const filePath = path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx');
  const source = fs.readFileSync(filePath, 'utf8');

  assert.ok(source.includes('data-testid="kundli-share-modal"'));
  assert.ok(source.includes('data-testid="kundli-direct-copy-toast"'));
  assert.ok(source.includes("if (detail.action === 'ai-copy') void handleDirectAiCopy()"));
  assert.ok(!source.includes('data-testid="kundli-share-ai-quick-copy"'));
  assert.ok(!source.includes('data-testid="kundli-share-mode-ai"'));

});
