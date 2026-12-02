import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { calculateMonthlyHinduCalendar } from '../engine/hinduCalendarPanchangEngine.ts';
import { calculateFestivalMuhuratScreenData } from '../engine/festivalMuhuratScreenEngine.ts';
import {
  resolveFestivalDetailHero,
  shouldShowFestivalPradoshCard
} from '../engine/festivalDetailPresentationEngine.ts';
import type { CityLocation } from '../engine/citiesData.ts';

const delhi: CityLocation = {
  name: 'New Delhi',
  hindiName: 'नई दिल्ली',
  state: 'Delhi',
  country: 'India',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 5.5,
  timezoneId: 'Asia/Kolkata'
};

const november = calculateMonthlyHinduCalendar(2026, 11, delhi, 'Purnimanta', '2026-11-08');

test('Phase 61: Festival-specific, Drik-inspired timing presentation is honest and location-aware', async t => {
  await t.test('Diwali: prominently show the calculated Lakshmi Puja window, not generic Chaughadiya', () => {
    const row = november.monthFestivals.find(r => r.dateStr === '2026-11-08');
    const fest = row?.festivals.find(f => f.id === 'diwali_mahalakshmi_puja');
    assert.ok(fest, 'Find Diwali festival itself, not an unrelated observance on that date');
    const data = calculateFestivalMuhuratScreenData('2026-11-08', delhi, fest);
    const hero = resolveFestivalDetailHero(data, fest);

    assert.equal(data.isDiwali, true);
    assert.equal(hero.labelHindi, 'महालक्ष्मी पूजा मुहूर्त');
    assert.equal(hero.timeHindi, data.pradoshSection.mainPujaTimeRangeHindi);
    assert.ok(hero.timeHindi?.includes('05:54') && hero.timeHindi?.includes('07:50'));
    assert.equal(hero.isCalculatedMuhurat, true);
    assert.equal(shouldShowFestivalPradoshCard(data), true);
  });

  await t.test('Ekadashi: prominently show Parana time, never the afternoon Pradosh suggestion', () => {
    const row = november.monthFestivals.find(r => r.festivals.some(f => f.id.includes('ekadashi') && !f.id.includes('parana')));
    const fest = row?.festivals.find(f => f.id.includes('ekadashi') && !f.id.includes('parana'));
    assert.ok(row && fest);
    const data = calculateFestivalMuhuratScreenData(row.dateStr, delhi, fest);
    const hero = resolveFestivalDetailHero(data, fest);
    assert.equal(data.festivalType, 'ekadashi');
    assert.equal(hero.labelHindi, 'एकादशी व्रत पारण मुहूर्त');
    assert.equal(hero.timeHindi, data.ekadashiSection?.paranaTimeRangeHindi);
    assert.equal(shouldShowFestivalPradoshCard(data), false);
  });

  await t.test('Govardhan Puja: do not fabricate Pradosh/Vrishabha as prescribed Puja Muhurat', () => {
    const row = november.monthFestivals.find(r => r.festivals.some(f => f.id === 'govardhan_puja'));
    const fest = row?.festivals.find(f => f.id === 'govardhan_puja');
    assert.ok(row && fest);
    const data = calculateFestivalMuhuratScreenData(row.dateStr, delhi, fest);
    const hero = resolveFestivalDetailHero(data, fest);

    assert.equal(data.festivalType, 'general');
    assert.equal(hero.isCalculatedMuhurat, false);
    assert.equal(hero.timeHindi, fest.muhuratDescriptionHindi);
    assert.equal(shouldShowFestivalPradoshCard(data), false);
  });

  await t.test('Naraka Chaturdashi stays distinct from Lakshmi Puja / Diwali', () => {
    const row = november.monthFestivals.find(r => r.festivals.some(f => f.id === 'naraka_chaturdashi'));
    const fest = row?.festivals.find(f => f.id === 'naraka_chaturdashi');
    assert.ok(row && fest);
    const data = calculateFestivalMuhuratScreenData(row.dateStr, delhi, fest);
    const hero = resolveFestivalDetailHero(data, fest);
    assert.equal(data.isDiwali, false);
    assert.equal(data.festivalType, 'general');
    assert.match(hero.timeHindi || '', /अरुणोदय/);
    assert.equal(shouldShowFestivalPradoshCard(data), false);
  });

  await t.test('Sankashti remains moonrise-based and is not misclassified as Madhyahna Ganesh Chaturthi', () => {
    const row = november.monthFestivals.find(r => r.festivals.some(f => f.id.includes('sankashti')));
    const fest = row?.festivals.find(f => f.id.includes('sankashti'));
    assert.ok(row && fest);
    const data = calculateFestivalMuhuratScreenData(row.dateStr, delhi, fest);
    const hero = resolveFestivalDetailHero(data, fest);
    assert.equal(data.isSankashtiOrKarwa, true);
    assert.equal(data.isGaneshChaturthi, false);
    assert.equal(hero.labelHindi, 'चन्द्रदर्शन एवं अर्घ्य समय');
    assert.equal(hero.timeHindi, data.chandrodayaSection?.moonriseTimeHindi);
  });

  await t.test('A different festival on an Ekadashi tithi does not inherit Ekadashi Parana', () => {
    const data = calculateFestivalMuhuratScreenData('2026-11-20', delhi, undefined, 'दूसरा विशेष पर्व');
    assert.equal(data.isEkadashi, false);
    const hero = resolveFestivalDetailHero(data, undefined);
    assert.equal(hero.isCalculatedMuhurat, false);
    assert.equal(hero.timeHindi, null);
    assert.equal(shouldShowFestivalPradoshCard(data), false);
  });

  await t.test('Screen has festival-specific overview, city, clock toggle and accessible festival choices', () => {
    const source = fs.readFileSync(path.resolve(process.cwd(), 'src/components/DailyPanchangView.tsx'), 'utf8');
    assert.match(source, /data-testid="festival-detail-overview"/);
    assert.match(source, /data-testid="festival-primary-muhurat"/);
    assert.match(source, /data-testid="festival-clock-format-controls"/);
    assert.match(source, /data-testid="festival-section-specific-rule"/);
    assert.match(source, /aria-label=\{`\$\{fName\} के पूजा मुहूर्त एवं तिथि देखें`\}/);
    assert.match(source, /shouldShowFestivalPradoshCard\(festivalScreenData\)/);
  });
});
