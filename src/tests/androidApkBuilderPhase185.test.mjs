import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseJavaMajor,parseSdkDirProperty,sdkCandidates,requiredProjectFiles}
  from '../../scripts/android-apk-builder.mjs';

const root=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const read=path=>readFileSync(resolve(root,path),'utf8');

test('Phase185 detects modern Java/JDK and rejects invalid versions',()=>{
  assert.equal(parseJavaMajor('openjdk version "21.0.13" 2026-10-20'),21);
  assert.equal(parseJavaMajor('java version "17.0.11"'),17);
  assert.equal(parseJavaMajor('java version "1.8.0_301"'),8);
  assert.equal(parseJavaMajor('JDK not installed'),null);
});
test('Phase185 SDK discovery handles Windows default and Android environment',()=>{
  const windows=sdkCandidates({LOCALAPPDATA:'C:\\Users\\owner\\AppData\\Local',
    ANDROID_HOME:'D:\\SDK'},'win32');
  assert.equal(windows.length,2);
  assert.equal(windows[0],'D:\\SDK');
  assert.ok(windows[1].endsWith('Android/Sdk')||windows[1].endsWith('Android\\Sdk'));
  assert.deepEqual(sdkCandidates({},'win32'),[]);
});
test('Phase185 reads local.properties without publishing machine-specific SDK paths',()=>{
  assert.equal(parseSdkDirProperty(String.raw`# Android Studio
sdk.dir=C\:\\Users\\owner\\AppData\\Local\\Android\\Sdk`),
    'C:\\Users\\owner\\AppData\\Local\\Android\\Sdk');
  assert.equal(parseSdkDirProperty('a=b\n# sdk.dir=not-real'),null);
});
test('Phase185 validates source prerequisites; generated assets are checked only after web build and sync',()=>{
  assert.deepEqual(requiredProjectFiles(),[]);
  assert.ok(statSync(resolve(root,'android/gradle/wrapper/gradle-wrapper.jar')).size>20000);
  const builder=read('scripts/android-apk-builder.mjs');
  assert.match(builder,/const syncedIndex=join\(androidDir,'app','src','main','assets','public','index\.html'\)/);
  assert.match(builder,/if\(!existsSync\(syncedIndex\)\|\|statSync\(syncedIndex\)\.size===0\)/);
  assert.match(builder,/run\('2\/5 · React production build'/);
  assert.match(builder,/run\('3\/5 · Capacitor Android assets'/);
});
test('Phase185 Windows launchers invoke the real builder and do not require a prebundled node_modules',()=>{
  const launcher=read('BUILD_ANDROID_APK_WINDOWS.cmd');
  assert.match(launcher,/BUILD_JGB_ANDROID_PHASE333_WINDOWS\.cmd/);
  const staged=read('BUILD_JGB_ANDROID_PHASE333_WINDOWS.cmd');
  for(const step of ['npm ci','npm run verify:toolchain','npm run lint','npm test',
    'npm run build','npm run android:sync'])assert.ok(staged.includes(step),`Mandatory gate missing: ${step}`);
  assert.match(staged,/android-apk-builder\.mjs" --assemble-only/);
  assert.match(staged,/if errorlevel 1 goto :failed/);
  assert.match(read('CHECK_ANDROID_WINDOWS.cmd'),/CHECK_JGB_ANDROID_PHASE333_WINDOWS\.cmd/);
  const pkg=JSON.parse(read('package.json'));
  assert.equal(pkg.scripts['android:apk:check'],'node scripts/android-apk-builder.mjs --check');
  assert.match(pkg.scripts['android:apk:debug'],/verify:fonts:all && node scripts\/android-apk-builder\.mjs --build/);
  assert.match(read('scripts/android-apk-builder.mjs'),/\['ci'\]/);
  assert.match(read('scripts/android-apk-builder.mjs'),/\[':app:assembleDebug','--no-daemon'\]/);
});
test('Phase185 app id, compile API and signed-release safety remain unchanged',()=>{
  assert.match(read('android/app/build.gradle'),/applicationId "in\.jyotishacharyaganeshbahuguna\.app"/);
  assert.match(read('android/variables.gradle'),/compileSdkVersion = 36/);
  assert.match(read('android/gradle/wrapper/gradle-wrapper.properties'),/gradle-8\.14\.3/);
  assert.match(read('scripts/android-apk-builder.mjs'),/Signed APK\/AAB/);
  assert.match(read('.gitignore'),/\*\.jks/);
  assert.match(read('.gitignore'),/APK_READY\//);
});
