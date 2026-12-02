import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const manager = fs.readFileSync(new URL('../components/KundliManagerView.tsx',import.meta.url),'utf8');
const paste = fs.readFileSync(new URL('../components/OfflineBirthPaste.tsx',import.meta.url),'utf8');
const matching = fs.readFileSync(new URL('../components/KundliMatchmakingView.tsx',import.meta.url),'utf8');
const sankalp = fs.readFileSync(new URL('../components/SankalpViewer.tsx',import.meta.url),'utf8');

test('Phase418: offline birth paste component is restored and wired into Kundli',()=>{
  assert.match(manager,/import\s+\{\s*OfflineBirthPaste\s*\}/);
  assert.match(manager,/<OfflineBirthPaste\s+onApply=\{v\s*=>/);
  for(const marker of ['setPersonName(v.name)','setBirthDate(v.date)','setBirthTime(v.time)','setGender(v.gender)','handleSelectBirthPlace(v.city)']) assert.ok(manager.includes(marker),marker);
});
test('Phase418: old birth-paste data entry and correction UI is present again',()=>{
  for(const marker of ['विवरण पेस्ट करें','कॉपी किए जन्म विवरण','विवरण पहचानें','जन्मस्थान खोजें','offline-birth-paste-panel']) assert.ok(paste.includes(marker),marker);
  assert.match(paste,/onApply\(\{ name:/);
});
test('Phase418: other major screens remain',()=>{
  for(const marker of ['kundli-input-name','kundli-prashna-tab-btn','kundli-new-jatak-btn'])assert.ok(manager.includes(marker),marker);
  assert.match(matching,/OfflineCoupleBirthPaste/);
  assert.match(sankalp,/संकल्प मंत्र/);
});
