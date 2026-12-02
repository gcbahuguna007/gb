import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
test('main app header has no visible back button; Android hardware back intact', () => {
  const s = read('App.tsx');
  assert.doesNotMatch(s, /data-testid="app-header-back-btn"/);
  assert.match(s, /registerAndroidBackButtonHandler/);
  assert.match(s, /<BottomNavigationBar/);
});
test('Panchang screen keeps calendar switching without Back buttons',()=>{
 const s=read('components/DailyPanchangView.tsx');
 assert.doesNotMatch(s,/data-testid="festival-screen-back-btn"/);
 assert.doesNotMatch(s,/aria-label="दैनिक पंचांग पर वापस जाएँ"/);
 assert.match(s,/data-testid="open-calendar-view-btn"/);
 assert.match(s,/data-testid="ekadashi-calendar-button"/);
});
test('fullscreen overlays preserve Close alternatives',()=>{
  for (const [file,token] of [['components/SmartBirthplaceSearch.tsx','-close-btn'],['components/VarshphalView.tsx','varshaphal-fullscreen-close-btn'],['components/DishaYantraView.tsx','vastu-close-btn'],['components/HomePageHub.tsx','setting-fullscreen-close-btn']]) {
    assert.ok(read(file).includes(token),file);
  }
});
test('kundli settings have Close and dasha drilldown survives',()=>{
 const s=read('components/KundliManagerView.tsx');
 assert.doesNotMatch(s,/kundli-setting-fullscreen-back-btn/);
 assert.match(s,/kundli-setting-fullscreen-close-btn/);
 assert.match(s,/data-testid="dasha-level-back-btn"/);
});
test('home tools card remains reachable',()=>{
 const s=read('App.tsx'); assert.match(s,/tools: 'टूल'/);
 const h=read('components/HomePageHub.tsx');assert.ok(h.includes('data-testid={`home-card-${item.id}`}'));
});
