import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=new URL('../../.github/workflows/stage2-source-android-validation.yml',import.meta.url);
test('remote CI requires real npm install, production app-Swiss comparison, build and APK compile',()=>{
 const src=readFileSync(file,'utf8');
 for(const phrase of ["node-version: '24.12.0'",'run: npm ci','run: npm run lint',
  'run: npm run verify:falit-removed','run: npm run verify:stage2-app-swiss',
  'run: npm run build',"'platforms;android-36'",'run: npm run android:apk:check',
  './gradlew :app:assembleDebug'])assert.ok(src.includes(phrase),phrase);
 assert.ok(src.includes('needs: source-swiss-build'),'APK should depend on passing real calculations');
 assert.ok(src.includes('contents: read'),'workflow should not need write permissions');
});

// A clean checkout has no dist/ or copied Android WebView assets. Run integration
// tests only after npm build + Capacitor copy, and keep the full suite mandatory.
function assertStepsInOrder(source, steps, scope) {
 let last=-1;
 for (const step of steps) {
  const at=source.indexOf(step,last+1);
  assert.ok(at>last,`${scope}: missing/out-of-order ${step}`);
  last=at;
 }
}
test('clean GitHub Actions checkout generates and syncs assets before all artifact-dependent tests',()=>{
 const src=readFileSync(file,'utf8');
 const web=src.split('  android-debug:')[0];
 const android=src.split('  android-debug:')[1];
 assert.ok(android,'Android job must remain present');
 assertStepsInOrder(web,[
  'run: npm ci',
  'run: npm run prepare:fonts',
  'run: npm run verify:fonts:all',
  'run: npm run lint',
  'run: npm run build',
  'run: npm run android:sync',
  'run: npm run test:release-artifacts',
  'run: npm test',
  'run: npm run verify:falit-removed',
  'run: npm run verify:stage2-app-swiss'
 ],'web job');
 assertStepsInOrder(android,[
  'run: npm ci',
  'run: npm run prepare:fonts',
  'run: npm run verify:fonts:all',
  'run: npm run build',
  'run: npm run android:sync',
  'run: npm run test:release-artifacts',
  './gradlew :app:assembleDebug'
 ],'Android job');
});
test('package release preflight enforces build and sync before npm test',()=>{
 const pkg=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url),'utf8'));
 assertStepsInOrder(pkg.scripts['verify:release-preflight'],[
  'npm run lint',
  'npm run build',
  'npm run android:sync',
  'npm run test:release-artifacts',
  'npm test',
  'npm run android:apk:check'
 ],'preflight');
});
