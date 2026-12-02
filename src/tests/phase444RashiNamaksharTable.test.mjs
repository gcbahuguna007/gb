import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import test from 'node:test';
import { RASHI_NAMAKSHAR_ROWS } from '../engine/rashiNamAksharData.ts';

const read = (path) => readFileSync(path, 'utf8');
const expected = [
  ['मेष', 'चू, चे, चो, ला, ली, लू, ले, लो, अ'],
  ['वृषभ', 'ई, उ, ए, ओ, वा, वी, वू, वे, वो'],
  ['मिथुन', 'का, की, कू, घ, ङ, छ, के, को, हा'],
  ['कर्क', 'ही, हू, हे, हो, डा, डी, डू, डे, डो'],
  ['सिंह', 'मा, मी, मू, मे, मो, टा, टी, टू, टे'],
  ['कन्या', 'टो, पा, पी, पू, ष, ण, ठ, पे, पो'],
  ['तुला', 'रा, री, रू, रे, रो, ता, ती, तू, ते'],
  ['वृश्चिक', 'तो, ना, नी, नू, ने, नो, या, यी, यू'],
  ['धनु', 'ये, यो, भा, भी, भू, धा, फा, ढा, भे'],
  ['मकर', 'भो, जा, जी, खी, खू, खे, खो, गा, गी'],
  ['कुंभ', 'गू, गे, गो, सा, सी, सू, से, सो, दा'],
  ['मीन', 'दी, दू, थ, झ, ञ, दे, दो, चा, ची'],
];

test('Phase444: all 12 राशि and exact nine user-supplied नामाक्षर are unchanged and in order', () => {
  assert.equal(RASHI_NAMAKSHAR_ROWS.length, 12);
  assert.deepEqual(RASHI_NAMAKSHAR_ROWS.map(row => [row.rashi, row.akshar.join(', ')]), expected);
  assert.equal(RASHI_NAMAKSHAR_ROWS.reduce((total, row) => total + row.akshar.length, 0), 108);
});

test('Phase444: dedicated responsive table has exactly two titled columns and 12 mapped rows', () => {
  const view = read('src/components/RashiNamaksharView.tsx');
  assert.match(view, /data-testid="rashi-namakshar-screen"/);
  assert.match(view, /data-testid="rashi-namakshar-table"/);
  assert.match(view, /<th scope="col"[^>]*>राशि<\/th>/);
  assert.match(view, /<th scope="col"[^>]*>नामाक्षर<\/th>/);
  assert.equal((view.match(/<col style=/g) || []).length, 2);
  assert.equal((view.match(/<table\b/g) || []).length, 1);
  assert.match(view, /RASHI_NAMAKSHAR_ROWS\.map\(\(row, index\)/);
  assert.match(view, /\{row\.akshar\.join\(', '\)\}/);
  assert.doesNotMatch(view, /onBack|ArrowLeft|ChevronLeft|demo|placeholder|mock/);
});

test('Phase444: only राशिनामक्षर route renders a filled view; other four remain blank', () => {
  const app = read('src/App.tsx');
  const toolMenu = read('src/components/ToolsView.tsx');
  assert.match(app, /currentScreen === 'tools-rashi-namakshar' && \(\s*<RashiNamaksharView \/>/);
  assert.match(app, /currentScreen\.startsWith\('tools-'\) && currentScreen !== 'tools-rashi-namakshar'/);
  assert.match(app, /<ToolEmptyScreen title=\{SCREEN_TITLES_HINDI\[currentScreen\]\} \/>/);
  assert.match(toolMenu, /id: 'tools-rashi-namakshar', title: 'राशिनामक्षर'/);
  assert.equal((toolMenu.match(/\{ id: 'tools-/g) || []).length, 5);
  assert.doesNotMatch(toolMenu, /<table/);
});

test('Phase444: Android package version and Windows builder are aligned', () => {
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  assert.ok(Number(pkg.version.split('.')[2]) >= 101, 'must retain Phase444 or newer version');
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  const android = read('android/app/build.gradle');
  assert.ok(Number(android.match(/versionCode (\d+)/)?.[1]) >= 148);
  assert.ok(android.includes(`versionName "${pkg.version}"`));
  assert.ok(existsSync('BUILD_PHASE444_ANDROID_DEBUG_WINDOWS.cmd'));
  assert.match(read('BUILD_PHASE444_ANDROID_DEBUG_WINDOWS.cmd'), /JGB_Phase444_Debug\.apk/);
});
