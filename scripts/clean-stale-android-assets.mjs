/** Clean ONLY obsolete generated JS/CSS chunks left behind by Capacitor copy.
 * Never touches saved Kundlis, Android app data, user assets, or source files.
 */
import { readFile, readdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';

const web = 'dist';
const android = 'android/app/src/main/assets/public';
// Vite/Rolldown can complete a late asset rename immediately after Capacitor
// copies its web assets. Wait for that generated-file state to settle before
// comparing filenames; never inspect or mutate app storage or user records.
await new Promise(resolve => setTimeout(resolve, 400));
const [webIndex, androidIndex] = await Promise.all([
  readFile(join(web, 'index.html'), 'utf8'),
  readFile(join(android, 'index.html'), 'utf8')
]);
if (webIndex !== androidIndex) throw new Error('Android index differs from web build; aborting generated-asset cleanup.');
const [webAssets, androidAssets] = await Promise.all([
  readdir(join(web, 'assets')),
  readdir(join(android, 'assets'))
]);
const requiredAssets = new Set(webAssets);
let removed = 0;
for (const filename of androidAssets) {
  // Only remove filename-hashed webpack/Vite JS or CSS outputs with absent web counterpart.
  if (!/^.+-[A-Za-z0-9_-]{8}\.(?:js|css)$/.test(filename)) continue;
  if (requiredAssets.has(filename)) continue;
  await unlink(join(android, 'assets', filename));
  removed++;
}
process.stdout.write(`${removed} पुराने जनरेट किए गए Android JS/CSS फ़ाइलें हटाईं; सभी वर्तमान फ़ाइलें सुरक्षित हैं।\n`);
