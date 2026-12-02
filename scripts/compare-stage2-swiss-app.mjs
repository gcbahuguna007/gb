import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {compareSwissApp} from '../validation/stage2SwissAppComparator.mjs';
const args=process.argv.slice(2);
const option=(flag,fallback)=>{const i=args.indexOf(flag);return i===-1?fallback:args[i+1]};
const refPath=resolve(option('--reference','validation/STAGE2_SWISS_132_OFFLINE_REFERENCE.json'));
const appPath=resolve(option('--app','validation/STAGE2_APP_132_ACTUAL_OUTPUT.json'));
const outPath=resolve(option('--out','validation/STAGE2_APP_SWISS_COMPARISON.json'));
try{
 const referenceRaw=readFileSync(refPath,'utf8');
 const reference=JSON.parse(referenceRaw);
 // No fallback to Swiss reference or fabricated output if actual app export is absent.
 const app=JSON.parse(readFileSync(appPath,'utf8'));
 const result=compareSwissApp(reference,app,{referenceRaw,
  physicalTolerance:Number(option('--physical-tol','0.1')),
  nodeTolerance:Number(option('--node-tol','0.5')),
  ascendantTolerance:Number(option('--asc-tol','0.1'))});
 writeFileSync(outPath,JSON.stringify(result,null,2)+'\n','utf8');
 console.log(JSON.stringify({status:result.status,comparedActualAppCases:result.comparedActualAppCases,
  comparedValues:result.comparedValues,failedValues:result.failedValues,
  worst:result.worst.slice(0,5)},null,2));
 if(result.status!=='PASS')process.exitCode=1;
}catch(error){console.error(`APP_SWISS_COMPARISON_NOT_PASSED: ${error?.message??String(error)}`);process.exitCode=1;}
