/** Fail-closed local/CI launcher. Missing dependency is BLOCKED, never PASS. */
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const report=resolve(process.env.PHASE382_EVIDENCE_PATH || 'validation/phase382-direct-runtime-evidence.json');
const packageInfo=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
const [major,minor]=process.versions.node.split('.').map(Number);
const issues=[];
if (!(major>24 || (major===24&&minor>=12))) issues.push(`Node >=24.12 required; found ${process.version}`);
for (const name of ['astronomy-engine','tsx']) {
  try {require.resolve(name);} catch {issues.push(`npm dependency ${name} unavailable (run npm ci)`);}
}
const store=(value)=>{mkdirSync(dirname(report),{recursive:true});writeFileSync(report,JSON.stringify(value,null,2)+'\n','utf8');};
if(issues.length) {
  store({phase:382,status:'BLOCKED',verification:'DIRECT_APP_RUNTIME_NOT_RUN',generatedAtUtc:new Date().toISOString(),
    packageVersion:packageInfo.version,nodeVersion:process.version,issues,
    verifiedComparisons:0,important:'No astronomical cross-engine comparison was executed. Do not label this result PASS.'});
  console.error('Phase382 DIRECT gate BLOCKED:',issues.join('; '));
  console.error('Evidence:',report);
  process.exit(3);
}
const command=spawnSync(process.execPath,['--import','tsx','scripts/phase382-direct-swiss-gate.mts'],{
  cwd:fileURLToPath(new URL('../',import.meta.url)),
  env:{...process.env,PHASE382_EVIDENCE_PATH:report},
  encoding:'utf8',timeout:240000,maxBuffer:10*1024*1024
});
if(command.stdout)process.stdout.write(command.stdout);
if(command.stderr)process.stderr.write(command.stderr);
if(command.error || command.status!==0) {
  if(!existsSync(report)) store({phase:382,status:'FAIL',verification:'DIRECT_APP_RUNTIME_EXCEPTION',
    generatedAtUtc:new Date().toISOString(),issue:command.error?.message || `exit ${command.status}`,verifiedComparisons:0});
  process.exit(command.status && command.status>0?command.status:1);
}
if(!existsSync(report)){
  store({phase:382,status:'FAIL',issue:'Direct gate exited without evidence',verifiedComparisons:0});
  process.exit(1);
}
const result=JSON.parse(readFileSync(report,'utf8'));
if(result.status!=='PASS' || result.totalMeasured!==144 || result.totalExpected!==144) {
  console.error('Phase382 direct gate did not meet all required measurements.');
  process.exit(1);
}
