/** Audit-only release readiness recommendation; does not build/publish app. */
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {phase8IndependentSummary} from './phase8IndependentReferenceAudit.ts';
import {phase8ControlledCaseSummary} from './phase8BtrNadiControlledCases.ts';

export function phase8ReleaseReadiness(){
  const reference=phase8IndependentSummary();
  const btr=phase8ControlledCaseSummary();
  const issues:string[]=[];
  if(reference.eclipses.failed>0)issues.push(
    `${reference.eclipses.failed} NASA lunar/solar contact(s) exceeded their fixed tolerance.`);
  if(reference.panchang.timings.failed>0||reference.panchang.tithi.failed>0||
    reference.panchang.nakshatra.failed>0)issues.push('Published Panchang comparisons unresolved.');
  if(reference.swiss.longitude.failed>0||reference.swiss.house3D.failed>0||
    reference.swiss.ayanamsha.failed>0)issues.push('Swiss holdout astronomical reference mismatch.');
  if(btr.btr.unsupportedExactClaims>0)issues.push(
    `${btr.btr.unsupportedExactClaims} BTR high/exact claims contradicted withheld recorded birth time at >2 minutes error.`);
  if(btr.btr.withinTwoMinutes<btr.btr.trials)issues.push(
    `BTR blind recovery only ${btr.btr.withinTwoMinutes}/${btr.btr.trials} within 2 minutes.`);
  return {status:issues.length===0?'NO_NEW_BLOCKER':'VALIDATION_BLOCKERS_DETECTED',
    appBuildAuthorized:false,
    btrExactTimeClaimIndependentlySupported:false,
    nadiLifeEventPredictionValidated:false,
    safeToClaimAllPrecise:false,
    issues,referenceCounts:reference.eclipses,btrCounts:btr.btr,
    note:'This is a source-code audit gate, not an Android device or signed APK test.'};
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  const result=phase8ReleaseReadiness();
  if(process.argv.includes('--write'))writeFileSync(new URL('./phase8ReleaseReadiness.json',import.meta.url),
    JSON.stringify(result,null,2)+'\n');
  console.log(`Phase8 readiness: ${result.status} (${result.issues.length} findings)`);
}
