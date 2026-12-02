import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const root = process.cwd();
const checks = [];
function check(label, fn) { try { fn(); checks.push({label,ok:true}); } catch(e) { checks.push({label,ok:false,error:e.message}); } }
function source(path) { const full=join(root,path); assert.ok(existsSync(full),`${path} missing`); return readFileSync(full,'utf8'); }
check('Offline-first location engine',()=>{const s=source('src/engine/locationDatabase.ts'); assert.match(s,/queryLocations/);});
check('BNN engine and interpretation separation',()=>{const s=source('src/engine/bnnAdvancedEngine.ts'); assert.match(s,/analyzeBNNTransits/); assert.match(s,/not a date prediction|निश्चित तारीख/);});
check('Astronomical calculation engine',()=>{source('src/engine/astronomy.ts');source('src/engine/vargaEngine.ts');});
check('Panchang and muhurat engines',()=>{source('src/engine/muhuratEngine.ts');assert.match(source('src/engine/astronomy.ts'),/calculateDailyPanchang/);});
check('PDF export engine',()=>{source('src/engine/pdfGeneratorEngine.ts');});
check('Encrypted backup with no auth secrets',()=>{const s=source('src/engine/backupStorageAdapter.ts');assert.match(s,/FORBIDDEN_KEY/);assert.match(s,/validateBackupEntries/);assert.match(source('src/engine/secureBackupEngine.ts'),/AES-GCM/);});
check('Backup UI route',()=>{assert.match(source('src/App.tsx'),/BackupRestoreCenter/);});
check('Offline diagnostics',()=>{source('src/engine/offlineDiagnostics.ts');});
check('Capacitor Android configuration',()=>{source('capacitor.config.ts');source('src/engine/capacitorBridge.ts');});
check('GeoNames database excluded from main app',()=>{assert.ok(!existsSync(join(root,'data','geonames.sqlite')));});
for(const c of checks) console.log(`${c.ok?'PASS':'FAIL'} ${c.label}${c.error?' — '+c.error:''}`);
console.log(`${checks.filter(c=>c.ok).length}/${checks.length} source-contract checks passed`);
if(checks.some(c=>!c.ok)) process.exitCode=1;
