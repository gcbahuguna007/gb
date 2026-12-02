import {spawnSync} from 'node:child_process';
import {existsSync,writeFileSync} from 'node:fs';
const checks=[
 ['Vastu/Mundane geometry','src/tests/vastuMundaneRules.test.mjs'],
 ['Floor plan/event integration','src/tests/vastuMundaneIntegration.test.mjs'],
 ['Compact registry','src/tests/vastuMundaneCompact20.test.mjs']
];
const results=[];
for(const [name,file] of checks){
 if(!existsSync(file)){results.push({name,status:'NOT_RUN',reason:`Missing ${file}`});continue;}
 const p=spawnSync(process.execPath,['--experimental-strip-types',file],{encoding:'utf8',timeout:60000});
 results.push({name,status:p.status===0?'PASS':'FAIL',exitCode:p.status,details:(p.stdout+'\n'+p.stderr).trim().slice(-1500)});
}
const tsc=spawnSync('tsc',['--noEmit','--target','es2022','--module','esnext','--moduleResolution','bundler','--allowImportingTsExtensions','--skipLibCheck','src/engine/vastuMundaneRules.ts','src/engine/vastuMundaneIntegration.ts','src/engine/vastuMundane100Registry.ts'],{encoding:'utf8',timeout:60000});
results.push({name:'Targeted TypeScript',status:tsc.error?'NOT_RUN':tsc.status===0?'PASS':'FAIL',details:(tsc.stdout+'\n'+tsc.stderr).trim().slice(-1500)});
for(const [name,command,args] of [['Vite production build','npm',['run','build']],['Project TypeScript','npm',['run','lint']]]){
 const p=spawnSync(command,args,{encoding:'utf8',timeout:120000});results.push({name,status:p.error?'NOT_RUN':p.status===0?'PASS':'FAIL',details:(p.stdout+'\n'+p.stderr).trim().slice(-1200)});
}
for(const name of ['Independent ephemeris reference comparison','Android APK build','Browser E2E screenshots','Hindi PDF glyph/shaping validation','Classical source peer verification'])results.push({name,status:'NOT_VERIFIED',reason:'No independently executed evidence in this release'});
writeFileSync('RELEASE_VERIFICATION_RESULTS.json',JSON.stringify({timestamp:new Date().toISOString(),results},null,2));
for(const r of results)console.log(`${r.status.padEnd(12)} ${r.name}`);
if(results.some(r=>r.status==='FAIL'))process.exitCode=1;
