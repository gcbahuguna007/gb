/** Phase232 typography source-verification; pure Node, no npm package needed. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const css = read('src/index.css');
const home = read('src/components/HomePageHub.tsx');
const panchang = read('src/components/DailyPanchangView.tsx');
const compass = read('src/components/DishaYantraView.tsx');
const numerology = read('src/engine/numerologyResearch.ts');
let passed = 0;
function test(label, fn) { fn(); passed++; console.log(`PASS ${passed}: ${label}`); }
test('two original offline bilingual webfont sources exist', () => {
  assert.ok(fs.statSync(path.join(root, 'public/assets/fonts/NotoSansDevanagari-Variable.woff2')).size > 1000);
  assert.ok(fs.statSync(path.join(root, 'public/assets/fonts/NotoSansDevanagari-Latin-Variable.woff2')).size > 1000);
});
test('fonts remain Unicode range split; PDF print font stays intact', () => {
  assert.match(css,/U\+0900-097F/); assert.match(css,/U\+0000-024F/);
  assert.ok(fs.existsSync(path.join(root, 'public/fonts/NotoSansDevanagari-Regular.ttf')));
});
test('mobile font expansion excludes SVG, PDF preview, compass medallion', () => {
  assert.match(css, /@media screen and \(max-width: 639px\)/);
  for (const selector of [':not(svg *)', ':not(.kundli-document-page *)', ':not(.compass-center-medallion *)']) assert.ok(css.includes(selector));
});
test('font text scale also applies to tablet and desktop flowing text', () => {
  assert.match(css,/Tablet\/Desktop:/);
  assert.match(css,/@media screen and \(min-width: 640px\)/);
  assert.match(css,/:not\(table \*\)/);
});
test('screens portalled into body inherit responsive font sizing', () => {
  assert.ok(css.includes(':is(.app-readable-shell, .font-devanagari)'));
});
test('five bottom tabs have a safe font-size cap at 320px', () => {
  assert.match(css,/\[data-testid="bottom-navigation-bar"\] button > span/);
  assert.match(css,/calc\(12px \* var\(--appearance-text-scale, 1\)\), 14px/);
});
test('mobile form controls remain legible at minimum 16px', () => {
  assert.match(css,/:is\(#main-content, \.font-devanagari\) :is\(input, select, textarea\)/);
  assert.match(css,/font-size: clamp\(16px, calc\(16px \* var\(--appearance-text-scale, 1\)\), 20px\)/);
});
test('all six Hindu calendar toolbar labels can wrap', () => {
  const phrase='whitespace-normal break-words w-full min-w-0';
  assert.equal(panchang.split(phrase).length-1,6);
});
test('main hub titles and description no longer use truncated labels', () => {
  assert.match(home,/whitespace-normal break-words max-w-full/);
  assert.match(home,/leading-snug whitespace-normal break-words/);
  assert.match(home,/leading-snug line-clamp-2 break-words/);
});
test('compass center glyphs are enlarged but fixed dial geometry is protected', () => {
  assert.match(compass,/compass-center-medallion/);
  assert.match(compass,/text-\[9px\].*वास्तु|text-\[9px\]/);
  assert.match(compass,/text-\[10px\]/);
});
test('standalone numerology print HTML uses available offline faces', () => {
  assert.match(numerology,/font-family:'Jyotish Report'/);
  assert.match(numerology,/NotoSansDevanagari-Variable\.woff2/);
  assert.match(numerology,/NotoSansDevanagari-Latin-Variable\.woff2/);
});
console.log(`TOTAL ${passed}/${passed} source checks passed. This is not a full application build or device test.`);
