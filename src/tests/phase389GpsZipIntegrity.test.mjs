import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { createGpsCoordinateLocation, getCurrentDeviceLocation } from '../engine/timezoneEngine.ts';
import { createZipArchive, readZipArchive, extractZipEntryText } from '../engine/zipArchiveEngine.ts';

const makeZip = (entries = [{ path: 'data.txt', content: 'validated contents' }]) =>
  createZipArchive(entries);
const mutated = (bytes, fn) => { const copy = Uint8Array.from(bytes); fn(copy, new DataView(copy.buffer)); return copy; };

test('GPS: keeps full precision actual coordinates, even near a known city', () => {
  const lat = 30.901234567, lon = 75.857654321;
  const loc = createGpsCoordinateLocation(lat, lon, 'Asia/Kolkata');
  assert.equal(loc.latitude, lat);
  assert.equal(loc.longitude, lon);
  assert.equal(loc.timezoneId, 'Asia/Kolkata');
  assert.equal(loc.isCustom, true);
  assert.equal(loc.country, 'Unverified');
  assert.match(loc.name, /30\.901234567/);
});
test('GPS: rejects invalid or ambiguous coordinates/timezone', () => {
  assert.throws(() => createGpsCoordinateLocation(95, 75, 'Asia/Kolkata'));
  assert.throws(() => createGpsCoordinateLocation(0, 0, 'Asia/Kolkata'));
  assert.throws(() => createGpsCoordinateLocation(30, 75, 'Invalid/Zone'));
  assert.throws(() => createGpsCoordinateLocation(30, 75, ''));
});
test('GPS: browser geolocation callback passes through device coordinates untouched', async () => {
  const oldDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    geolocation: { getCurrentPosition: success => success({coords: {latitude: 30.901234567, longitude: 75.857654321}}) }
  }});
  try {
    const loc = await getCurrentDeviceLocation();
    assert.equal(loc.latitude, 30.901234567);
    assert.equal(loc.longitude, 75.857654321);
    assert.equal(loc.isCustom, true);
  } finally {
    if (oldDesc) Object.defineProperty(globalThis, 'navigator', oldDesc);
    else delete globalThis.navigator;
  }
});
test('ZIP: accepts valid STORE zip only after verifying all CRCs', async () => {
  const archive = await readZipArchive(makeZip([{path:'one.txt', content:'good'}, {path:'two.json', content:'{"ok":true}'}]), 'valid.zip');
  assert.equal(archive.fileCount, 2);
  assert.equal(archive.isHealthy, true);
  assert.equal(await extractZipEntryText(archive.rawBytes, archive.entries[0]), 'good');
});
test('ZIP: rejects truncated ZIP, missing EOCD, and local-headers-only partial archive', async () => {
  const bytes = makeZip();
  for (const bad of [bytes.subarray(0, bytes.length - 1), bytes.subarray(0, 30),
                    bytes.subarray(0, bytes.length - 22)]) {
    await assert.rejects(readZipArchive(bad), /ZIP|Central|EOCD/);
  }
});
test('ZIP: rejects declared entry-count mismatch and damaged central entry', async () => {
  const bytes = makeZip();
  const badCount = mutated(bytes, (_,view) => view.setUint16(bytes.length - 22 + 10, 2, true));
  await assert.rejects(readZipArchive(badCount), /ZIP/);
  const badCentral = mutated(bytes, (out,view) => {
    const cd = view.getUint32(bytes.length - 22 + 16, true);
    out[cd] = 0;
  });
  await assert.rejects(readZipArchive(badCentral), /ZIP/);
});
test('ZIP: rejects missing or mismatched local header', async () => {
  const bytes = makeZip();
  const badLocal = mutated(bytes, out => { out[0] = 0; });
  await assert.rejects(readZipArchive(badLocal), /ZIP/);
  const badLocalName = mutated(bytes, out => { out[30] ^= 1; });
  await assert.rejects(readZipArchive(badLocalName), /ZIP/);
});
test('ZIP: detects CRC corruption even when directory and EOCD remain valid', async () => {
  const bytes = makeZip();
  const bad = mutated(bytes, out => { out[30 + 'data.txt'.length + 2] ^= 0x40; });
  await assert.rejects(readZipArchive(bad), /CRC|ZIP/);
});
test('ZIP: rejects duplicate names and path traversal', async () => {
  await assert.rejects(readZipArchive(makeZip([{path:'one.txt',content:'1'},{path:'one.txt',content:'2'}])), /ZIP/);
  await assert.rejects(readZipArchive(makeZip([{path:'..\/secret.txt',content:'1'}])), /ZIP/);
});
test('ZIP: rejects incomplete app-backup manifest and incomplete named full source', async () => {
  const incomplete = makeZip([{path:'manifest.json',content:JSON.stringify({format:'jyotish-portable-zip-v1',files:['manifest.json','saved-kundlis.json','app-settings.json'],hasEncryptedBackup:false})}]);
  await assert.rejects(readZipArchive(incomplete), /manifest|ZIP/);
  await assert.rejects(readZipArchive(makeZip([{path:'package.json',content:'{}'}]), 'JGB_Full_Source.zip'), /Full Source|ZIP/);
  await assert.rejects(readZipArchive(makeZip([{path:'saved-kundlis.json',content:'{}'}]), 'jyotish-complete-backup-2026-11-17.zip'), /manifest|ZIP/);
});
test('ZIP: accepts and validates all files in a complete manifest backed backup', async () => {
  const manifest = {format:'jyotish-portable-zip-v1',hasEncryptedBackup:false,containsPlainPersonalData:true,files:[
    'manifest.json','saved-kundlis.json','custom-formulas-and-categories.json','app-settings.json','local-storage-backup.json','README-RESTORE.txt']};
  const entries = manifest.files.map(path => ({path,content:path==='manifest.json'?JSON.stringify(manifest):'{}'}));
  const archive = await readZipArchive(makeZip(entries), 'jyotish-complete-backup-2026-11-17.zip');
  assert.equal(archive.kind, 'jyotish-backup');
  assert.equal(archive.isHealthy,true);
});

function asDeflateZip() {
  const contents = 'A sample of DEFLATE compressed Jyotish files '.repeat(50);
  const path='compressed.txt';
  const raw=makeZip([{path,content:contents}]);
  const rawContent=new TextEncoder().encode(contents);
  const compressed=deflateRawSync(rawContent);
  const dataOffset=30+path.length;
  const newCdOffset=dataOffset+compressed.length;
  const result=new Uint8Array(raw.length-rawContent.length+compressed.length);
  result.set(raw.subarray(0,dataOffset),0);
  result.set(compressed,dataOffset);
  result.set(raw.subarray(dataOffset+rawContent.length),newCdOffset);
  const v=new DataView(result.buffer);
  v.setUint16(8,8,true);
  v.setUint32(18,compressed.length,true);
  v.setUint16(newCdOffset+10,8,true);
  v.setUint32(newCdOffset+20,compressed.length,true);
  v.setUint32(result.length-22+16,newCdOffset,true);
  return {result,dataOffset};
}
test('ZIP: accepts valid DEFLATE but rejects DEFLATE corruption', async () => {
  const {result,dataOffset}=asDeflateZip();
  const archive=await readZipArchive(result,'deflated.zip');
  assert.equal(archive.fileCount,1);
  assert.match(await extractZipEntryText(archive.rawBytes,archive.entries[0]),/sample of DEFLATE/);
  const bad=mutated(result,bytes=>{bytes[dataOffset+3]^=0x02;});
  await assert.rejects(readZipArchive(bad), /ZIP|CRC|DEFLATE|invalid|corrupt|decompression|content/i);
});
