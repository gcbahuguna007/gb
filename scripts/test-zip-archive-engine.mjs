import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { webcrypto } from 'node:crypto';
if (!globalThis.crypto?.subtle) globalThis.crypto = webcrypto;

import {
  createZipArchive,
  readZipArchive,
  extractZipEntryText,
  buildPortableAppBackupZip,
  inspectRestorableEntriesFromZip,
  restoreZipEntriesToStorage
} from '../src/engine/zipArchiveEngine.ts';

function createMemoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    key: i => [...data.keys()][i] ?? null,
    getItem: k => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    removeItem: k => data.delete(k)
  };
}

// 1. Verify zero nested .zip files in public/
const publicAssetsDir = path.resolve('public/assets/aistudio');
if (fs.existsSync(publicAssetsDir)) {
  const files = fs.readdirSync(publicAssetsDir);
  for (const f of files) {
    assert.ok(!f.toLowerCase().endsWith('.zip'), `public/assets/aistudio must not contain .zip bloat: ${f}`);
  }
}

// 2. Test createZipArchive + readZipArchive + extractZipEntryText with Hindi UTF-8 content
const zipBytes = createZipArchive([
  { path: 'manifest.json', content: JSON.stringify({ app: 'ज्योतिषाचार्य गणेश बहुगुणा', version: 2 }) },
  { path: 'notes/कुंडली_विवरण.txt', content: 'मेष लग्न एवं बृहस्पति केंद्र में शुभ फलदायक।' }
]);

const parsed = await readZipArchive(zipBytes, 'test-archive.zip');
assert.equal(parsed.isHealthy, true);
assert.equal(parsed.fileCount, 2);

const manifestEntry = parsed.entries.find(e => e.path === 'manifest.json');
assert.ok(manifestEntry);
const manifestText = await extractZipEntryText(parsed.rawBytes, manifestEntry);
assert.equal(JSON.parse(manifestText).app, 'ज्योतिषाचार्य गणेश बहुगुणा');

const hindiEntry = parsed.entries.find(e => e.path === 'notes/कुंडली_विवरण.txt');
assert.ok(hindiEntry);
const hindiText = await extractZipEntryText(parsed.rawBytes, hindiEntry);
assert.ok(hindiText.includes('मेष लग्न'));

// 3. Test buildPortableAppBackupZip + inspectRestorableEntriesFromZip + restoreZipEntriesToStorage
const sourceStorage = createMemoryStorage({
  jyotish_kundlis_v2_guest_local: JSON.stringify([{ id: 'k1', userId: 'guest_local', personName: 'गणेश बहुगुणा' }]),
  jyotish_settings_theme: 'light',
  auth_session_secret: 'must_not_be_exported'
});

const backupZip = await buildPortableAppBackupZip(sourceStorage, 'PortableZip!2026');
const parsedBackup = await readZipArchive(backupZip.zipBytes, backupZip.fileName);
assert.equal(parsedBackup.kind, 'jyotish-backup');
assert.equal(parsedBackup.hasNestedZips, false);

const restorable = await inspectRestorableEntriesFromZip(parsedBackup, 'PortableZip!2026');
assert.ok(restorable);
assert.ok(restorable.keys.includes('jyotish_kundlis_v2_guest_local'));
assert.ok(!restorable.keys.includes('auth_session_secret'));

const targetStorage = createMemoryStorage({});
const restoredCount = restoreZipEntriesToStorage(targetStorage, restorable.entries, 'jyotish_kundlis_v2_guest_local');
assert.equal(restoredCount, 2);
assert.ok(targetStorage.getItem('jyotish_kundlis_v2_guest_local')?.includes('गणेश बहुगुणा'));

console.log('PASS: ZIP Archive Engine verified (UTF-8, CRC32, Portable Backup ZIP, Restore, Zero Public ZIP Bloat)');
