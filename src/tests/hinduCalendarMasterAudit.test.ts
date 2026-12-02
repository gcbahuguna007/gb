import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  calculateMonthlyHinduCalendar,
  calculateCompleteDailyPanchangDetail,
  formatPanchangTimestamp
} from '../engine/hinduCalendarPanchangEngine.ts';
import {
  resolveCalendarMonthStep,
  resolveDailyPanchangStep,
  classifySwipeAxis,
  evaluateSwipeRelease,
  resolveSwipeAnimationClass,
  SWIPE_ANIMATION_DURATION_MS
} from '../engine/panchangSwipeNavigation.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';

const patiala =
  OFFLINE_CITIES.find(c => c.name.toLowerCase().includes('patiala')) || {
    name: 'Patiala',
    hindiName: 'पटियाला',
    state: 'Punjab',
    country: 'India',
    latitude: 30.3398,
    longitude: 76.3869,
    timezone: 5.5,
    timezoneId: 'Asia/Kolkata'
  };

test('FINAL MASTER PROMPT — संपूर्ण दैनिक पंचांग एवं हिंदू कैलेंडर Verification Suite', async t => {
  await t.test('1. Monthly Hindu Calendar (November 2026) 7-column grid & festival list', () => {
    const cal = calculateMonthlyHinduCalendar(2026, 11, patiala, 'Purnimanta', '2026-11-03');

    assert.equal(cal.year, 2026);
    assert.equal(cal.month, 11);
    assert.equal(cal.gregorianMonthHindi, 'नवम्बर');
    assert.ok(cal.cells.length === 35 || cal.cells.length === 42, 'Grid must have 5 or 6 rows of 7 columns');

    const currentMonthCells = cal.cells.filter(c => c.isCurrentMonth);
    assert.equal(currentMonthCells.length, 30, 'November 2026 has 30 days');

    // Verify Nov 3, 2026 cell (selected today in screenshot 1)
    const nov3 = currentMonthCells.find(c => c.dateStr === '2026-11-03');
    assert.ok(nov3, 'Nov 3 cell must exist');
    assert.equal(nov3.isToday, true);
    assert.equal(nov3.weekdayIndex, 2, 'Nov 3, 2026 is Tuesday (index 2)');
    assert.ok(nov3.tithiNumbersLabel.includes('9'), 'Nov 3, 2026 has Navami (9)');

    // Verify Amavasya, Purnima, Ekadashi, Pradosh, Sankranti markers exist in Nov 2026
    assert.ok(currentMonthCells.some(c => c.isAmavasya), 'Must detect Amavasya in Nov 2026');
    assert.ok(currentMonthCells.some(c => c.isPurnima), 'Must detect Purnima in Nov 2026');
    assert.ok(currentMonthCells.some(c => c.isEkadashi), 'Must detect Ekadashi in Nov 2026');
    assert.ok(currentMonthCells.some(c => c.isPradosh), 'Must detect Pradosh in Nov 2026');
    assert.ok(currentMonthCells.some(c => c.isSankranti), 'Must detect Vrishchika Sankranti in Nov 2026');

    // Verify chronological monthly festival list
    assert.ok(cal.monthFestivals.length >= 12, 'November 2026 must list all major festivals and vrats');
    const allFestivalText = cal.monthFestivals.map(f => f.festivalSummaryHindi).join(' | ');
    assert.ok(allFestivalText.includes('एकादशी'), 'Festival list must include Ekadashi');
    assert.ok(allFestivalText.includes('दीवाली') || allFestivalText.includes('लक्ष्मी पूजा'), 'Must include Diwali');
    assert.ok(allFestivalText.includes('गोवर्धन'), 'Must include Govardhan Puja');
    assert.ok(allFestivalText.includes('संक्रान्ति'), 'Must include Sankranti');
    assert.ok(allFestivalText.includes('पूर्णिमा'), 'Must include Kartik Purnima');
  });

  await t.test('2. Complete Daily Panchang Detail (Oct 3, 2026 & Nov 3, 2026) — All Sections A to F', () => {
    const detailOct3 = calculateCompleteDailyPanchangDetail('2026-10-03', patiala, 'Purnimanta', '12h');

    // Header summary
    assert.equal(detailOct3.day, 3);
    assert.equal(detailOct3.gregorianMonthHindi, 'अक्टूबर');
    assert.equal(detailOct3.weekdayFullHindi, 'शनिवार');
    assert.ok(detailOct3.headerSummary.vikramSamvatLabel.includes('2083'));

    // Section B: 5 Angas & 24-hour visual timeline
    assert.ok(detailOct3.fiveAngas.tithiTransitions.length >= 1, 'At least 1 Tithi transition');
    assert.ok(detailOct3.fiveAngas.nakshatraTransitions.length >= 1, 'At least 1 Nakshatra transition');
    assert.ok(detailOct3.fiveAngas.yogaTransitions.length >= 1, 'At least 1 Yoga transition');
    assert.ok(detailOct3.fiveAngas.karanaTransitions.length >= 2, 'At least 2 Karana transitions in a day');
    assert.equal(detailOct3.fiveAngas.varaHindi, 'शनिवार');
    assert.ok(detailOct3.timelineChart.tithiSegments.length >= 1);
    assert.ok(detailOct3.timelineChart.nakshatraSegments.length >= 1);
    assert.ok(detailOct3.timelineChart.yogaSegments.length >= 1);
    assert.ok(detailOct3.timelineChart.karanaSegments.length >= 2);

    // Section A: Lunar Month, Samvat & 10-Member Mantri Mandal
    assert.ok(detailOct3.samvatSection.amantaMonthHindi.length > 0);
    assert.ok(detailOct3.samvatSection.purnimantaMonthHindi.length > 0);
    assert.ok(detailOct3.samvatSection.vikramSamvat.includes('2083'));
    assert.ok(detailOct3.samvatSection.shakaSamvat.includes('1948'));
    assert.equal(detailOct3.mantriMandal.entries.length, 10, 'Must have all 10 Mantri Mandal portfolios');
    const roles = detailOct3.mantriMandal.entries.map(m => m.roleHindi);
    assert.deepEqual(roles, [
      'राजा',
      'मन्त्री',
      'सेनाधिपति',
      'सस्याधिपति',
      'धान्याधिपति',
      'धनाधिपति',
      'मेघाधिपति',
      'रसाधिपति',
      'नीरसाधिपति',
      'फलाधिपति'
    ]);

    // Section D1: Rashi, Nakshatra & 4 Padas
    assert.ok(detailOct3.rashiNakshatraSection.moonRashiHindi.length > 0);
    assert.ok(detailOct3.rashiNakshatraSection.sunRashiHindi.length > 0);
    assert.ok(
      detailOct3.rashiNakshatraSection.nakshatraPadaTransitions.length >= 4,
      'Must list all 4 Padas of Moon Nakshatra'
    );

    // Section A4: Ritu & Ayana
    assert.ok(detailOct3.rituAyanaSection.drikRituHindi.length > 0);
    assert.ok(detailOct3.rituAyanaSection.vedicRituHindi.length > 0);
    assert.ok(detailOct3.rituAyanaSection.madhyahnaTime.length > 0);
    assert.ok(detailOct3.rituAyanaSection.dinamanaHMS.includes('घण्टे'));
    assert.ok(detailOct3.rituAyanaSection.ratrimanaHMS.includes('घण्टे'));

    // Section C: Auspicious & Inauspicious Timings
    assert.ok(detailOct3.shubhSamayList.length >= 7, 'Must include Abhijit, Amrit Kaal, Vijaya, Godhuli, Sandhya, Nishita, Brahma');
    assert.ok(detailOct3.ashubhSamayList.length >= 6, 'Must include Rahu Kaal, Gulika, Yamaganda, Durmuhurat, Varjyam, Baana');

    // Section D2: Anandadi & Tamil Yoga
    assert.ok(detailOct3.anandadiSection.anandadiPrimary.nameHindi.length > 0);
    assert.ok(detailOct3.anandadiSection.tamilYogaPrimary.nameHindi.length > 0);
    assert.ok(detailOct3.anandadiSection.jeevanamHindi.includes('जीवन'));
    assert.ok(detailOct3.anandadiSection.netramHindi.includes('नेत्र'));

    // Section D3: Nivasa & Shool
    assert.ok(detailOct3.nivasaAndShoolSection.homahutiPrimary.length > 0);
    assert.ok(detailOct3.nivasaAndShoolSection.dishaShoolHindi.length > 0);
    assert.ok(detailOct3.nivasaAndShoolSection.rahuKaalVasaHindi.length > 0);
    assert.ok(detailOct3.nivasaAndShoolSection.agnivasaTransitions.length >= 1);
    assert.ok(detailOct3.nivasaAndShoolSection.chandraVasaHindi.length > 0);
    assert.ok(detailOct3.nivasaAndShoolSection.shivavasaTransitions.length >= 1);
    assert.ok(detailOct3.nivasaAndShoolSection.kumbhaChakraPrimary.bodyPartHindi.length > 0);

    // Section F: Epoch, Kaliyuga, Julian Day, Ayanamsha & Navagraha
    assert.equal(detailOct3.epochAndAstronomicalSection.kaliyugaYears, 5127);
    assert.ok(detailOct3.epochAndAstronomicalSection.kaliAharganaDays > 1870000);
    assert.ok(parseFloat(detailOct3.epochAndAstronomicalSection.julianDay) > 2461000);
    assert.ok(detailOct3.epochAndAstronomicalSection.lahiriAyanamshaDMS.includes('°'));
    assert.equal(detailOct3.epochAndAstronomicalSection.planets.length, 9, 'Must include all 9 Navagrahas at sunrise');
    assert.equal(detailOct3.dailyMuhuratPanels.dayChoghadiya.length, 8);
    assert.equal(detailOct3.dailyMuhuratPanels.nightChoghadiya.length, 8);
    assert.ok(detailOct3.dailyMuhuratPanels.dailyLagnas.length >= 12, 'Must cover all 12 Rashis across the 24h day');
  });

  await t.test('3. Time Format Switcher (12h, 24h, 24plus) accuracy', () => {
    // 2026-10-03 18:43 IST = 13:13 UTC
    const sameDayEveningUtc = Date.UTC(2026, 9, 3, 13, 13, 0);
    // 2026-10-04 02:15 IST = 2026-10-03 20:45 UTC
    const nextDayEarlyMorningUtc = Date.UTC(2026, 9, 3, 20, 45, 0);

    const f12 = formatPanchangTimestamp(sameDayEveningUtc, '2026-10-03', 5.5, 'Asia/Kolkata', '12h');
    const f24 = formatPanchangTimestamp(sameDayEveningUtc, '2026-10-03', 5.5, 'Asia/Kolkata', '24h');
    const f24PlusNextDay = formatPanchangTimestamp(nextDayEarlyMorningUtc, '2026-10-03', 5.5, 'Asia/Kolkata', '24plus');

    assert.ok(f12.includes('06:43') && f12.includes('पी.एम.'), `Expected 12h format, got ${f12}`);
    assert.equal(f24, '18:43');
    assert.equal(f24PlusNextDay, '26:15');
  });

  await t.test('4. UI & Brand Purity Verification (No third-party names/ads, Calendar-First flow)', () => {
    const viewSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/DailyPanchangView.tsx'),
      'utf8'
    );
    const engineSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/engine/hinduCalendarPanchangEngine.ts'),
      'utf8'
    );

    // Default view mode must be 'calendar'
    assert.ok(
      viewSource.includes("useState<'calendar' | 'detail'>('calendar')"),
      'DailyPanchangView must open directly into Monthly Hindu Calendar view'
    );

    // Required testIds for calendar and detail views
    assert.ok(viewSource.includes('data-testid="hindu-monthly-calendar-screen"'));
    assert.ok(viewSource.includes('data-testid="hindu-monthly-festival-list"'));
    assert.ok(viewSource.includes('data-testid="daily-panchang-detail-screen"'));
    assert.ok(viewSource.includes('data-testid="back-to-calendar-btn"'));

    // Brand purity: no Blinkit or third-party app branding, and no Kalash watermark behind calendar dates
    assert.ok(!/blinkit/i.test(viewSource), 'Must not contain any Blinkit ad text');
    assert.ok(!/blinkit/i.test(engineSource), 'Must not contain any Blinkit ad text');
    assert.ok(
      !viewSource.includes('Traditional Kalash') && !viewSource.includes('viewBox="0 0 48 48"'),
      'Monthly Panchang calendar date cells must not contain Kalash watermark SVG behind dates'
    );
  });

  await t.test('5. Shastric Parva-Nirnaya, Vyapti, Regional/Sampradaya Rules & Pramana Verification', () => {
    const novCal = calculateMonthlyHinduCalendar(2026, 11, patiala, 'Purnimanta', '2026-11-03');
    const allNovFests = novCal.cells.filter(c => c.isCurrentMonth).flatMap(c => c.festivals);

    // 1. Sankashti Chaturthi (Chandrodaya Vyapini) & Vinayaka Chaturthi (Madhyahna Vyapini)
    const sankashti = allNovFests.find(f => f.id.startsWith('sankashti_'));
    const vinayaka = allNovFests.find(f => f.id.startsWith('vinayaka_chaturthi_'));
    assert.ok(sankashti, 'Must calculate Monthly Sankashti Chaturthi (Chandrodaya Vyapini)');
    assert.ok(vinayaka, 'Must calculate Monthly Vinayaka Chaturthi (Madhyahna Vyapini)');
    assert.ok(sankashti.vyaptiTypeHindi?.includes('चन्द्रोदय') || sankashti.vyaptiTypeHindi?.includes('चतुर्थी'));
    assert.ok(vinayaka.vyaptiTypeHindi?.includes('मध्याह्न') || vinayaka.vyaptiTypeHindi?.includes('उदयातिथि'));

    // 2. Ekadashi & Parana
    const ekadashi = allNovFests.find(f => f.category === 'Ekadashi');
    const parana = allNovFests.find(f => f.id.startsWith('parana_'));
    assert.ok(ekadashi && ekadashi.paranaTimingHindi, 'Must calculate Ekadashi with Parana window');
    assert.ok(parana, 'Must calculate Dwadashi Ekadashi Vrat Parana');

    // 3. Pradosh Vrat (Pradosha Vyapini)
    const pradosh = allNovFests.find(f => f.id.startsWith('pradosh_'));
    assert.ok(pradosh, 'Must calculate Pradosh Vrat');
    assert.ok(pradosh.decisionRuleDescriptionHindi.includes('प्रदोष'));

    // 4. Masik Shivaratri (Nishita Vyapini)
    const shivaratri = allNovFests.find(f => f.id === 'masik_shivaratri' || f.id === 'maha_shivaratri');
    assert.ok(shivaratri, 'Must calculate Masik Shivaratri');
    assert.ok(shivaratri.decisionRuleDescriptionHindi.includes('निशीथ') || shivaratri.muhuratDescriptionHindi.includes('निशीथ'));

    // 5. Amavasya, Purnima & Diwali
    const diwali = allNovFests.find(f => f.id === 'diwali_mahalakshmi_puja');
    const amavasya = allNovFests.find(f => f.category === 'Amavasya');
    const purnima = allNovFests.find(f => f.category === 'Purnima');
    assert.ok(diwali, 'Must calculate Diwali (Pradosha & Nishita Vyapini Amavasya)');
    assert.ok(amavasya, 'Must calculate Amavasya');
    assert.ok(purnima, 'Must calculate Purnima');

    // 6. Verify every festival has Shastric Rule, Vyapti Type, Pramana Level & Sampradaya/Regional metadata
    for (const f of allNovFests) {
      assert.ok(f.decisionRuleDescriptionHindi.length > 0, `Missing decisionRuleDescriptionHindi on ${f.id}`);
      assert.ok(f.vyaptiTypeHindi && f.vyaptiTypeHindi.length > 0, `Missing vyaptiTypeHindi on ${f.id}`);
      assert.ok(
        f.pramanaLevel === 'VERIFIED_UNANIMOUS' ||
          f.pramanaLevel === 'SAMPRADAYA_REGIONAL_VARIANCE' ||
          f.pramanaLevel === 'DISPUTED_TITHI_DWAYA',
        `Invalid pramanaLevel on ${f.id}`
      );
      assert.ok(f.pramanaBadgeHindi && f.pramanaBadgeHindi.includes('प्रमाण स्तर'), `Missing pramanaBadgeHindi on ${f.id}`);
      assert.ok(f.shastricGranthRefHindi && f.shastricGranthRefHindi.length > 0, `Missing shastricGranthRefHindi on ${f.id}`);
      assert.ok(f.sampradayaBindingHindi && f.sampradayaBindingHindi.length > 0, `Missing sampradayaBindingHindi on ${f.id}`);
      if (f.pramanaLevel !== 'VERIFIED_UNANIMOUS') {
        assert.ok(
          f.disputeWarningHindi && f.disputeWarningHindi.length > 0,
          `Festival ${f.id} with non-unanimous pramanaLevel (${f.pramanaLevel}) must include disputeWarningHindi`
        );
      }
    }
  });

  await t.test('6. Touch Swipe Navigation (Monthly Calendar & Daily Panchang 28 Nov -> 29 Nov -> 30 Nov -> 1 Dec)', () => {
    // A. Animation duration must be within 200–300ms (240ms)
    assert.ok(
      SWIPE_ANIMATION_DURATION_MS >= 200 && SWIPE_ANIMATION_DURATION_MS <= 300,
      'Swipe animation duration must be 200-300ms'
    );
    assert.ok(resolveSwipeAnimationClass('idle').includes('duration-250'));

    // B. Monthly Calendar Swipe: Left Swipe (←, dx < 0) => Next Month; Right Swipe (→, dx > 0) => Previous Month
    const leftSwipeCal = evaluateSwipeRelease({
      startX: 300,
      startY: 220,
      endX: 160,
      endY: 224,
      durationMs: 180
    });
    assert.equal(leftSwipeCal.triggered, true);
    assert.equal(leftSwipeCal.direction, 'left');
    assert.equal(leftSwipeCal.stepDelta, 1, 'Left swipe (←) must advance to Next Month (+1)');

    const rightSwipeCal = evaluateSwipeRelease({
      startX: 100,
      startY: 220,
      endX: 250,
      endY: 218,
      durationMs: 180
    });
    assert.equal(rightSwipeCal.triggered, true);
    assert.equal(rightSwipeCal.direction, 'right');
    assert.equal(rightSwipeCal.stepDelta, -1, 'Right swipe (→) must go to Previous Month (-1)');

    // Verify Calendar month stepping across month & year boundaries (Nov 2026 -> Dec 2026 -> Jan 2027 -> Dec 2026)
    const stepDec = resolveCalendarMonthStep({
      calendarYear: 2026,
      calendarMonth: 11,
      selectedDate: '2026-11-03',
      deltaMonths: leftSwipeCal.stepDelta,
      todayDateStr: '2026-11-03'
    });
    assert.equal(stepDec.calendarYear, 2026);
    assert.equal(stepDec.calendarMonth, 12);
    assert.ok(stepDec.selectedDate.startsWith('2026-12-'));

    const decCalData = calculateMonthlyHinduCalendar(stepDec.calendarYear, stepDec.calendarMonth, patiala, 'Purnimanta', '2026-11-03');
    assert.equal(decCalData.gregorianMonthHindi, 'दिसम्बर');

    const stepJanNextYear = resolveCalendarMonthStep({
      calendarYear: stepDec.calendarYear,
      calendarMonth: stepDec.calendarMonth,
      selectedDate: stepDec.selectedDate,
      deltaMonths: 1,
      todayDateStr: '2026-11-03'
    });
    assert.equal(stepJanNextYear.calendarYear, 2027);
    assert.equal(stepJanNextYear.calendarMonth, 1);

    // C. Daily Panchang Detail Swipe: 28 Nov -> Left Swipe (29 Nov) -> Left Swipe (30 Nov) -> Left Swipe (1 Dec)
    let curState = { selectedDate: '2026-11-28', calendarYear: 2026, calendarMonth: 11 };

    // Swipe 1 (Left ←): 28 Nov -> 29 Nov
    curState = resolveDailyPanchangStep({ selectedDate: curState.selectedDate, deltaDays: leftSwipeCal.stepDelta });
    assert.equal(curState.selectedDate, '2026-11-29');
    assert.equal(curState.calendarMonth, 11);

    // Swipe 2 (Left ←): 29 Nov -> 30 Nov
    curState = resolveDailyPanchangStep({ selectedDate: curState.selectedDate, deltaDays: leftSwipeCal.stepDelta });
    assert.equal(curState.selectedDate, '2026-11-30');
    assert.equal(curState.calendarMonth, 11);

    // Swipe 3 (Left ←): 30 Nov -> 1 Dec (Seamless month change & calendar sync!)
    curState = resolveDailyPanchangStep({ selectedDate: curState.selectedDate, deltaDays: leftSwipeCal.stepDelta });
    assert.equal(curState.selectedDate, '2026-12-01');
    assert.equal(curState.calendarYear, 2026);
    assert.equal(curState.calendarMonth, 12, 'Calendar month must stay synchronized when Daily Panchang crosses into December');

    // Verify all Panchang calculations (Tithi, Nakshatra, Yoga, Karana, Muhurat, Sunrise, Sunset) recalculate for 2026-12-01
    const dec1Detail = calculateCompleteDailyPanchangDetail('2026-12-01', patiala, 'Purnimanta', '12h');
    assert.equal(dec1Detail.day, 1);
    assert.equal(dec1Detail.gregorianMonthHindi, 'दिसम्बर');
    assert.ok(dec1Detail.panchang.sunrise && dec1Detail.panchang.sunset);
    assert.ok(dec1Detail.fiveAngas.tithiTransitions.length >= 1);
    assert.ok(dec1Detail.fiveAngas.nakshatraTransitions.length >= 1);
    assert.ok(dec1Detail.fiveAngas.yogaTransitions.length >= 1);
    assert.ok(dec1Detail.fiveAngas.karanaTransitions.length >= 1);
    assert.ok(dec1Detail.shubhSamayList.length >= 4 && dec1Detail.ashubhSamayList.length >= 4);

    // Swipe Right (→): 1 Dec -> 30 Nov
    curState = resolveDailyPanchangStep({ selectedDate: curState.selectedDate, deltaDays: rightSwipeCal.stepDelta });
    assert.equal(curState.selectedDate, '2026-11-30');
    assert.equal(curState.calendarMonth, 11);

    // D. Vertical scroll vs. Horizontal swipe conflict prevention & Rapid-swipe cooldown guard
    assert.equal(classifySwipeAxis(15, 65, null), 'y', 'Vertical scroll must lock to y-axis');
    const verticalScrollRelease = evaluateSwipeRelease({
      startX: 200,
      startY: 400,
      endX: 140,
      endY: 180,
      durationMs: 200
    });
    assert.equal(verticalScrollRelease.triggered, false, 'Vertical scroll must never trigger horizontal swipe');

    const cooldownRelease = evaluateSwipeRelease({
      startX: 300,
      startY: 200,
      endX: 120,
      endY: 200,
      durationMs: 150,
      isCooldownActive: true
    });
    assert.equal(cooldownRelease.triggered, false, 'Rapid swipe during cooldown must not open duplicate or wrong dates');

    // E. UI Wiring check in DailyPanchangView.tsx
    const viewSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/DailyPanchangView.tsx'),
      'utf8'
    );
    assert.ok(viewSource.includes('onTouchStart={handleTouchStart}'));
    assert.ok(viewSource.includes('onTouchMove={handleTouchMove}'));
    assert.ok(viewSource.includes('touch-pan-y'));
  });

  await t.test('7. Sacred Tithi Icons on Calendar Date (तारीख की जगह पर चिह्न)', () => {
    const cal = calculateMonthlyHinduCalendar(2026, 11, patiala, 'Purnimanta', '2026-11-03');

    // 1. Ekadashi must have Shankha
    const ekadashiCells = cal.cells.filter(c => c.isCurrentMonth && c.isEkadashi);
    assert.ok(ekadashiCells.length >= 1, 'November 2026 must contain Ekadashi cells');
    for (const c of ekadashiCells) {
      assert.equal(c.spiritualIcon?.type, 'shankha', `Ekadashi cell ${c.dateStr} must have shankha icon`);
    }

    // 2. Pradosh / Trayodashi must have Shivling
    const pradoshCells = cal.cells.filter(c => c.isCurrentMonth && (c.isPradosh || c.tithiNumber === 13 || c.tithiNumber === 28));
    assert.ok(pradoshCells.length >= 1, 'Must contain Pradosh / Trayodashi cells');
    for (const c of pradoshCells) {
      assert.equal(c.spiritualIcon?.type, 'shivling', `Pradosh cell ${c.dateStr} must have shivling icon`);
    }

    // 3. Chaturthi must have Modak
    const chaturthiCells = cal.cells.filter(c => c.isCurrentMonth && (c.isSankashtiOrVinayaka || c.tithiNumber === 4 || c.tithiNumber === 19));
    assert.ok(chaturthiCells.length >= 1, 'Must contain Chaturthi cells');
    for (const c of chaturthiCells) {
      assert.equal(c.spiritualIcon?.type, 'modak', `Chaturthi cell ${c.dateStr} must have modak icon`);
    }

    // 4. Ashtami/Navami must have Trishul
    const ashtamiCells = cal.cells.filter(c => c.isCurrentMonth && c.isAshtamiOrNavami);
    assert.ok(ashtamiCells.length >= 2, 'Must contain Ashtami/Navami cells');
    for (const c of ashtamiCells) {
      assert.equal(c.spiritualIcon?.type, 'trishul', `Ashtami/Navami cell ${c.dateStr} must have trishul icon`);
    }

    // 5. Purnima must have Purnima icon
    const purnimaCell = cal.cells.find(c => c.isCurrentMonth && c.isPurnima);
    assert.ok(purnimaCell, 'Must contain Purnima cell');
    assert.equal(purnimaCell.spiritualIcon?.type, 'purnima', 'Purnima cell must have purnima icon');

    // 6. Amavasya must have Amavasya icon
    const amavasyaCell = cal.cells.find(c => c.isCurrentMonth && c.isAmavasya);
    assert.ok(amavasyaCell, 'Must contain Amavasya cell');
    assert.equal(amavasyaCell.spiritualIcon?.type, 'amavasya', 'Amavasya cell must have amavasya icon');

    // 7. Verify DailyPanchangView renders micro-icons directly beside date (तारीख के पास पावन चिह्न)
    const viewSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/DailyPanchangView.tsx'),
      'utf8'
    );
    assert.ok(viewSource.includes('renderSacredMicroIcon'), 'Must use renderSacredMicroIcon helper');
    assert.ok(viewSource.includes('ShankhaIcon size={size}'), 'Must render ShankhaIcon micro icon');
    assert.ok(viewSource.includes('ShivlingIcon size={size}'), 'Must render ShivlingIcon micro icon');
    assert.ok(viewSource.includes('ModakIcon size={size}'), 'Must render ModakIcon micro icon');
    assert.ok(viewSource.includes('TrishulIcon size={size}'), 'Must render TrishulIcon micro icon');
    assert.ok(viewSource.includes('PurnimaIcon size={size}'), 'Must render PurnimaIcon micro icon');
    assert.ok(viewSource.includes('AmavasyaIcon size={size}'), 'Must render AmavasyaIcon micro icon');
    assert.ok(viewSource.includes('cell.spiritualIcons'), 'Must support spiritualIcons array (max 2 icons)');

    // 8. Verify all cells have max 2 spiritualIcons (Design Rule 3)
    for (const cell of cal.cells) {
      if (cell.spiritualIcons) {
        assert.ok(cell.spiritualIcons.length <= 2, `Cell ${cell.dateStr} must have at most 2 icons`);
      }
    }
  });
});

