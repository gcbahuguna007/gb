import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync('src/components/KundliManagerView.tsx','utf8');
const entry=readFileSync('src/engine/kundliBirthEntryValidation.ts','utf8');

test('Phase434: no default birthplace confirmation banner/button; explicit selected birthplace remains compulsory',()=>{
  for (const phrase of ['ऊपर दिखाया स्थान ऐप का डिफॉल्ट स्थान','पुष्टि करें — यही वास्तविक जन्मस्थान','data-testid="kundli-birthplace-confirmation"','data-testid="kundli-confirm-default-birthplace"']) {
    assert.ok(!src.includes(phrase),phrase);
  }
  assert.ok(src.includes("value={birthPlaceConfirmed ? placeSearchText : ''}"));
  assert.ok(src.includes('onSelectCity={handleSelectBirthPlace}'));
  assert.ok(src.includes('setBirthPlaceConfirmed(true)'));
  assert.ok(src.includes('birthplaceConfirmed: birthPlaceConfirmed'));
  assert.ok(entry.includes('if (!input.birthplaceConfirmed)'));
  assert.ok(entry.includes('isValidBirthplaceLocation(input.city)'));
});

test('Phase434: Open Kundli has compact saved record list without cache, recent, duplicate or backup banners',()=>{
  for(const phrase of ['ऑफ़लाइन कैश सक्रिय','हाल की कुंडलियाँ','ग्राहक एवं सुरक्षित कुंडली प्रबंधन','सुरक्षित बैकअप / रिस्टोर','वर्तमान ग्राहक सूची में नाम और जन्मतिथि का दोहराव नहीं मिला','data-testid="indexeddb-recent-kundlis-list"','data-testid="indexeddb-offline-cache-bar"','data-testid="client-duplicate-summary"']){
    assert.ok(!src.includes(phrase),phrase);
  }
  for(const phrase of ['data-testid="saved-kundli-search-input"','data-testid="saved-kundli-list"','data-testid="saved-kundli-open-btn"','data-testid="saved-kundli-confirm-delete-btn"','getSavedKundlis()','recordKundliViewedInIndexedDb(','syncSavedKundlisWithIndexedDb(']){
    assert.ok(src.includes(phrase),phrase);
  }
});

test('Phase434: actual validation/security failure alerts still exist; duplicate records never auto-merged',()=>{
  assert.ok(src.includes('data-testid="kundli-scoped-storage-safety-warning"'));
  assert.ok(src.includes('data-testid="kundli-place-error"'));
  assert.ok(src.includes('findPotentialClientMatches('));
  assert.ok(src.includes('deleteKundliRecord('));
});
