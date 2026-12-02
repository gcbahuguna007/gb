import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(path, 'utf8');
const java = read('android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/NativePdfPrintPlugin.java');
const studio = read('src/components/AdminPDFStudio.tsx');
const bridge = read('src/engine/capacitorBridge.ts');
const cloud = read('src/engine/cloudSyncEngine.ts');
const panchang = read('src/engine/kundliPanchangVivaranEngine.ts');
const shadbala = read('src/engine/shadbalaEngine.ts');

test('native print uses public Android framework API only', () => {
  assert.match(java, /manager\.print\(jobName, view\.createPrintDocumentAdapter\(jobName\)/);
  assert.doesNotMatch(java, /new PrintDocumentAdapter\.(?:LayoutResultCallback|WriteResultCallback)\(/);
  assert.match(java, /public void printCachedPdf\(PluginCall call\)/);
  assert.match(java, /public void persistMilanPdf\(PluginCall call\)/);
});
test('A4 menu says Save as PDF; does not report a file saved automatically', () => {
  assert.match(studio, /Android प्रिंट संवाद में “Save as PDF” चुनें/);
  assert.doesNotMatch(studio, /await saveHtmlPreviewPdfToAndroidDownloads/);
  assert.doesNotMatch(studio, /await exportHtmlPreviewPdfWithAndroidSystem/);
  assert.match(studio, /await shareVedicUnicodePdf\(bytes, filename/);
  assert.match(bridge, /export async function saveHtmlPreviewPdfToAndroidDownloads/);
  assert.match(bridge, /throw new Error\('बिना संवाद सीधे A4 PDF सेव उपलब्ध नहीं है/);
});
test('cloud unknown data and nullable remote conflict cases fail closed', () => {
  assert.match(cloud, /snap\.data\(\) as Record<string, unknown> \| undefined/);
  assert.match(cloud, /!outcome\.remote \|\| !importVerifiedRemoteKundli/);
  assert.match(cloud, /if \(!outcome\.remote\) throw new CloudKundliConflictError/);
});
test('Ishtakala numeric fields require both verified sunrise and non-null ghati/pala', () => {
  assert.match(panchang, /hasVerifiedIshtaNumbers = verifiedIshta\.verified/);
  assert.equal((panchang.match(/rawValue: hasVerifiedIshtaNumbers/g)||[]).length,2);
});
test('Shadbala nature lookups guarded; report review statuses remain bounded', () => {
  assert.match(shadbala, /if \(!nature\) throw new RangeError/);
  assert.match(shadbala, /ayanaUnboundedVirupas: ayanaEvaluation\.unboundedVirupas \?\? undefined/);
  assert.match(shadbala, /grahaYuddhaAdjustmentVirupas: candidateWars\.length \? null : 0/);
});
