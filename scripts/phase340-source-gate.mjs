/** Phase340: dependency-free source gate; does not claim APK compilation. */
import {inspectAndroidSource} from './phase333-android-readiness.mjs';
import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=fileURLToPath(new URL('..',import.meta.url));
const required=['CHECK_JGB_PHASE340_WINDOWS.cmd','CHECK_JGB_PHASE341_PDF_WINDOWS.cmd','CHECK_JGB_PHASE342_ASTRO_WINDOWS.cmd','BUILD_JGB_ANDROID_PHASE343_WINDOWS.cmd','public/assets/pdf/ganesh-kundali-cover.png'];
const checks=inspectAndroidSource(root).map(x=>({id:x.id||x.name||'android',ok:x.ok??x.pass??x.success??false,detail:x.message||x.details||''}));
for(const path of required) checks.push({id:path,ok:existsSync(resolve(root,path)),detail:'required Phase340-343 source'});
const expected='8226a6513c63ba876cc351ed6b96df024f8b8ac5c86be22d9990e82f67ff5eac';
const image=readFileSync(resolve(root,'public/assets/pdf/ganesh-kundali-cover.png'));
checks.push({id:'original_ganesha_png_sha256',ok:createHash('sha256').update(image).digest('hex')===expected,detail:'user-supplied image preserved exactly'});
for(const x of checks) console.log(`[${x.ok?'PASS':'FAIL'}] ${x.id}: ${x.detail}`);
if(checks.some(x=>!x.ok))process.exitCode=1;
