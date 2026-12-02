import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = path => readFileSync(path,'utf8');
function inOrder(source, steps) {
  let last=-1;
  for(const stage of steps){
    const at=source.indexOf(stage,last+1);
    assert.ok(at>last,`Required release stage missing or out of order: ${stage}`);
    last=at;
  }
}
test('Phase353 Windows WEB success is impossible without full tests and a real dist/index.html',()=>{
  const bat=read('BUILD_JGB_WEB_PHASE353_WINDOWS.cmd');
  inOrder(bat,[
    'call npm ci --include=dev',
    'call npm run prepare:fonts',
    'call npm run verify:fonts:all',
    'call npm run lint',
    'call npm run build',
    'if not exist "dist\\index.html"',
    'call npm run android:sync',
    'call npm run test:release-artifacts',
    'call npm test',
    'echo [PASS] Full regression suite',
  ]);
  assert.match(bat,/353_web_full_test_suite\.txt/);
  assert.match(bat,/call npm test[^\r\n]*\r?\nif errorlevel 1 goto :failed/);
  assert.match(bat,/call npm run build[^\r\n]*\r?\nif errorlevel 1 goto :failed/);
});
test('Phase343 legacy Android pipeline prepares real fonts before the complete test suite',()=>{
  const bat=read('BUILD_JGB_ANDROID_PHASE343_WINDOWS.cmd');
  inOrder(bat,[
    'call npm ci --include=dev',
    'call npm run lint',
    'call npm run prepare:fonts',
    'call npm run verify:fonts:all',
    'call npm run build',
    'call npm run android:sync',
    'call npm run test:release-artifacts',
    'call npm test',
  ]);
  assert.match(bat,/call npm test[^\r\n]*\r?\nif errorlevel 1 goto :failed/);
  assert.match(bat,/call npm run test:release-artifacts[^\r\n]*\r?\nif errorlevel 1 goto :failed/);
});
test('Phase353 Android wrapper gates generated assets after the APK source pipeline',()=>{
  const bat=read('BUILD_JGB_ANDROID_PHASE353_WINDOWS.cmd');
  inOrder(bat,[
    'BUILD_JGB_ANDROID_PHASE352_WINDOWS.cmd',
    'call npm run test:release-artifacts',
    'echo [PASS] Full source/Android build',
  ]);
  assert.match(bat,/353_android_release_assets\.txt/);
  assert.match(bat,/call npm run test:release-artifacts[^\r\n]*\r?\nif errorlevel 1/);
  const pkg=JSON.parse(read('package.json'));
  assert.match(pkg.scripts['test:release-artifacts'],/run-phase288-release-artifact-tests/);
});

test('Phase333 clean Windows Android pipeline builds and syncs before full tests',()=>{
  const bat=read('BUILD_JGB_ANDROID_PHASE333_WINDOWS.cmd');
  inOrder(bat,[
    'call npm ci',
    'call npm run verify:toolchain',
    'call npm run lint',
    'call npm run build',
    'call npm run android:sync',
    'call npm run test:release-artifacts',
    'call npm test',
    'android-apk-builder.mjs" --assemble-only',
  ]);
  assert.match(bat,/call npm test[^\r\n]*\r?\nif errorlevel 1 goto :failed/);
});
