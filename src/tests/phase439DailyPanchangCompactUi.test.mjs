import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const view = fs.readFileSync(new URL('../components/DailyPanchangView.tsx', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../index.css', import.meta.url), 'utf8');

test('Phase439 calendar remains interactive with date cells and monthly festival links', () => {
  assert.match(view, /data-testid={`calendar-day-cell-\$\{cell\.dateStr\}`}/);
  assert.match(view, /data-testid="hindu-monthly-festival-list"/);
  assert.match(view, /data-testid={`month-festival-item-\$\{row\.dateStr\}-\$\{fIdx\}`}/);
  assert.match(view, /data-testid="selected-date-festival-strip"[\s\S]*?<details className="w-full">/);
});

test('Phase439 day essentials are outside the advanced accordion', () => {
  const detailStart = view.indexOf('data-testid="daily-panchang-detail-screen"');
  const advanced = view.indexOf('data-testid="daily-panchang-more-information"',detailStart);
  assert.ok(detailStart > 0 && advanced > detailStart);
  const essentials=view.slice(detailStart,advanced);
  for(const item of ['data-testid="panchang-detail-banner"','className="dp-sunmoon-card','data-testid="detail-section-panchang-5-angas"','data-testid="detail-section-shubh-samay"','data-testid="detail-section-ashubh-samay"']) {
    assert.ok(essentials.includes(item),`not visible above advanced details: ${item}`);
  }
  const advancedBody=view.slice(advanced);
  for(const item of ['data-testid="panchang-samvat-card"','data-testid="detail-section-planetary-ephemeris"','data-testid="detail-section-daily-muhurat"']) {
    assert.ok(advancedBody.includes(item),`advanced calculation panel missing: ${item}`);
  }
  assert.doesNotMatch(view.slice(advanced-160,advanced),/<details[^>]*open=/);
});

test('Phase439 day format settings are toggled in the header; 12/24/+ remain usable',()=>{
  assert.match(view,/const \[showDailyTimeSettings, setShowDailyTimeSettings\] = useState\(false\)/);
  assert.match(view,/data-testid="panchang-settings-button"/);
  assert.match(view,/\{showDailyTimeSettings && \(\s*<section data-testid="panchang-time-settings"/);
  assert.match(view,/data-testid={`time-format-btn-\$\{id\}`}/);
  assert.match(view,/\(\[\['12h', '12 घंटे'\], \['24h', '24 घंटे'\], \['24plus', '24\+'\]\] as const\)/);
});

test('Phase439 every non-Ekadashi festival has only a compact hero and collapsible details',()=>{
  const main=view.slice(view.indexOf('data-testid="festival-detail-overview"'),view.indexOf('data-testid="festival-more-information"'));
  assert.match(main,/data-testid="festival-primary-muhurat"/);
  assert.match(main,/data-testid="festival-main-tithi-times"/);
  assert.match(main,/tithiStartTimeHindi/);
  assert.match(main,/tithiEndTimeHindi/);
  assert.match(main,/data-testid="festival-time-settings"/);
  assert.doesNotMatch(main,/सम्बन्धित तिथि/);
  assert.doesNotMatch(main,/स्थान एवं समय-मान/);
  assert.match(view,/data-testid="festival-more-information"/);
  assert.match(view,/data-testid="festival-section-chaughadiya-muhurat"/);
  assert.match(view,/data-testid="festival-section-dhanteras-muhurat"/);
  assert.match(view,/data-testid="festival-section-pradosh-muhurat"/);
});

test('Phase439 Ekadashi selectors and true-source parana are preserved',()=>{
  for(const required of ['data-testid="ekadashi-tradition-selector"','data-testid="ekadashi-tithi-start"','data-testid="ekadashi-tithi-end"','data-testid="festival-section-ekadashi-parana"','data-testid="ekadashi-more-information"']) assert.ok(view.includes(required),required);
  assert.match(view,/calculateFestivalMuhuratScreenData/);
});

test('Phase439 new styling is scoped to screen without altering PDF print layout',()=>{
  assert.match(css,/Phase 439 — compact, readable Daily Panchang/);
  assert.match(css,/@media screen \{\n  \.dp-shell/);
  assert.match(css,/\.dp-shell \.dp-festival-hero \.dp-festival-primary-card/);
  assert.match(css,/\.dp-shell \.dp-advanced-disclosure/);
});
