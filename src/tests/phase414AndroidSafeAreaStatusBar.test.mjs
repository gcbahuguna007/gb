import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(path, 'utf8');
const config = read('capacitor.config.ts');
const activity = read('android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/MainActivity.java');
const html = read('index.html');
const css = read('src/index.css');
const bridge = read('src/engine/capacitorBridge.ts');
const colors = read('android/app/src/main/res/values/colors.xml');

test('Phase414: native Capacitor insets constrain the WebView below Android system bars', () => {
  assert.match(config, /SystemBars:\s*\{[\s\S]*?insetsHandling:\s*'native'/);
  assert.match(config, /initialViewportFitValueHint:\s*'contain'/);
  assert.match(html, /viewport-fit=contain/);
  assert.doesNotMatch(html, /viewport-fit=cover/);
  assert.match(activity, /import androidx\.activity\.EdgeToEdge;/);
  assert.match(activity, /super\.onCreate\(savedInstanceState\);\s*[\s\S]*?EdgeToEdge\.enable\(this\)/);
});

test('Phase414: sticky header does not add a duplicate top inset', () => {
  assert.match(css, /\[data-testid="app-main-header"\] \{ margin-top: 0; \}/);
  assert.match(read('src/App.tsx'), /className="sticky top-0 z-\[70\]/);
});

test('Phase414: status icons have a readable contrasting background', () => {
  assert.match(colors, /name="statusBarColor">#F6FBF9</);
  assert.match(config, /StatusBar:\s*\{[\s\S]*?backgroundColor:\s*'#F6FBF9'/);
  assert.match(bridge, /surface === 'night' \? '#0F172A' : '#F6FBF9'/);
  assert.match(bridge, /surface === 'night' \? StatusBarStyle\.Light : StatusBarStyle\.Dark/);
});

test('Phase414: prior feature fixes remain present', () => {
  const matching = read('src/components/KundliMatchmakingView.tsx');
  const home = read('src/components/HomePageHub.tsx');
  assert.match(matching, /SmartBirthplaceSearch/);
  assert.match(home, /दैनिक पंचांग/);
  assert.doesNotMatch(home, /आज का पंचांग/);
});
