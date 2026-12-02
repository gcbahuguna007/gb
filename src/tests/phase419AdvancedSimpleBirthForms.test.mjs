import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (file) => readFileSync(new URL(`../components/${file}`, import.meta.url), 'utf8');
const paste = read('OfflineBirthPaste.tsx');
const couple = read('OfflineCoupleBirthPaste.tsx');
const manager = read('KundliManagerView.tsx');
const matching = read('KundliMatchmakingView.tsx');
const picker = read('SmartBirthplaceSearch.tsx');
const sankalp = read('SankalpViewer.tsx');

test('Phase467: birth forms omit completion checklists and unused component was removed', () => {
  assert.equal(existsSync(new URL('../components/BirthFormProgress.tsx', import.meta.url)), false);
  for (const form of [manager, matching, paste, couple]) {
    assert.doesNotMatch(form, /<BirthFormProgress\b/);
  }
  assert.doesNotMatch(manager, /जन्म विवरण — सही जानकारी की जाँच/);
  assert.doesNotMatch(matching, /matching-(groom|bride)-progress/);
  assert.match(manager, /validateKundliBirthEntry\(/);
  assert.match(matching, /validateMatchmakingBirthDetails\(groomName/);
  assert.match(matching, /validateMatchmakingBirthDetails\(brideName/);
});

test('Phase419: single paste can find any verified Punjab/India/world place without guessing', () => {
  assert.match(paste, /data-testid="offline-birth-paste-full-location"/);
  assert.match(paste, /selectedCity=\{selected \|\| getDefaultLocation\(\)\}/);
  assert.match(paste, /setVerifiedCity\(city\)/);
  assert.match(paste, /if \(verifiedCity\) return verifiedCity/);
  assert.match(paste, /!name\.trim\(\) \|\| !dateValid \|\| !timeValid \|\| !selected \|\| !gender/);
  assert.match(paste, /onApply\(\{ name: name\.trim\(\), date, time, city: selected, gender \}\)/);
});

test('Phase422: only a fully verified paste applies immediately; incomplete text keeps editable review and clearing does not submit', () => {
  const identify = paste.slice(paste.indexOf('const handleIdentify'), paste.indexOf('const handleCitySelectChange'));
  assert.match(identify, /const quickFill = getSingleBirthQuickFill\(fresh\)/);
  assert.match(identify, /if \(quickFill\) \{[\s\S]*?onApply\(quickFill\)/);
  assert.match(paste, /offline-birth-paste-clear/);
  assert.match(paste, /सही फॉर्मेट का उदाहरण/);
  assert.match(paste, /इससे कोई विवरण फॉर्म में नहीं भरा जाएगा/);
});

test('Phase419: both couple preview rows have a complete verified location picker', () => {
  assert.match(couple, /data-testid="couple-groom-full-birthplace"/);
  assert.match(couple, /data-testid="couple-bride-full-birthplace"/);
  assert.match(couple, /setVerifiedGroomCity\(city\)/);
  assert.match(couple, /setVerifiedBrideCity\(city\)/);
  assert.match(couple, /verifiedGroomCity \|\| \(/);
  assert.match(couple, /verifiedBrideCity \|\| \(/);
  assert.match(couple, /isGroomReady && isBrideReady && roleConfirmedByUser/);
  assert.match(couple, /if \(!isPreviewCurrent \|\| !canAutoFillBoth \|\| !selectedGroomCity \|\| !selectedBrideCity\) return/);
});

test('Phase419: the original no-extra-confirmation birthplace and Sankalp safeguards remain', () => {
  assert.match(picker, /onSelectCity\(finalCity\);[\s\S]*?onOpenChange\(false\);/);
  assert.match(picker, /शहर या कस्बा खोजें।/);
  assert.match(sankalp, /data-testid="sankalp-simple-guide"/);
  assert.match(sankalp, /loadedEditKey !== currentEditKey/);
  assert.match(sankalp, /किसी गोत्र का अनुमान नहीं लगाया जाएगा/);
});
