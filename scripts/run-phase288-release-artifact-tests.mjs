/** Phase288: strict integration gate; never silently skip missing build outputs. */
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const required = [
  'dist/index.html',
  'dist/assets',
  'dist/india-places/manifest.json',
  'dist/sw.js',
  'android/app/src/main/assets/public/index.html',
  'android/app/src/main/assets/public/assets'
];
const missing = required.filter(file => !existsSync(file));
if (missing.length) {
  console.error('Phase288 release-artifacts gate: missing build/synced assets: ' + missing.join(', '));
  console.error('Run npm ci, npm run build, npm run android:sync, then npm run test:release-artifacts');
  process.exit(2);
}
const args = ['--import','tsx','--test',
 'src/tests/indiaBundledBirthplacesPhase68.test.ts',
 'src/tests/phase99OfflineAssetGraph.test.ts'];
const result = spawnSync(process.execPath, args, {
  stdio:'inherit',
  env: {...process.env, JGB_REQUIRE_BUILD_ARTIFACTS:'1', JGB_REQUIRE_INSTALLED_DEPS:'1'}
});
if (result.error) { console.error(result.error.message); process.exit(1); }
process.exit(result.status ?? 1);
