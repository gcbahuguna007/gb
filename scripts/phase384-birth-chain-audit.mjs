/**
 * Phase384: archived official-upstream Moon -> LIVE app Moon transform -> LIVE
 * Vimshottari/Yogini engine -> first three Maha, Antar, Pratyantar dates.
 * Compare Swiss-Moon path against independent Phase381 Python Decimal tree.
 * No import of production astronomy.ts; official upstream Moon is an ARCHIVE.
 * Never claim this is a full live-app astronomical runtime certification.
 */
import {readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {siderealMoonFromApparentTropical,assessMoonNakshatraBoundary,assessMoonPadaBoundary} from '../src/engine/moonNakshatraPrecision.mjs';
import {auditPhase383UpstreamArchive} from './phase383-upstream-swiss-archive-audit.mjs';

const root=new URL('../',import.meta.url);
const load=p=>JSON.parse(readFileSync(new URL(p,root),'utf8'));
const angleDiff=(a,b)=>Math.abs(((a-b+540)%360)-180)*60;
const millis=x=>x.getTime();
const near=(a,b,tolerance=8)=>Number.isFinite(a)&&Number.isFinite(Number(b))&&Math.abs(a-Number(b))<=tolerance;
const nakSpan=360/27;
const allowedModes=['Lahiri','Raman','KP_Old','KP_New'];

function productionRuntimeDasha(){
  const require=createRequire(import.meta.url);
  let ts;
  try{ts=require('typescript');}
  catch{const npm=process.platform==='win32'?'npm.cmd':'npm';
    ts=require(path.join(execFileSync(npm,['root','-g'],{encoding:'utf8'}).trim(),'typescript'));}
  const astronomy=readFileSync(new URL('src/engine/astronomy.ts',root),'utf8');
  const nakMatch=astronomy.match(/export const NAKSHATRAS\s*=\s*(\[[\s\S]*?\]);/);
  if(!nakMatch)throw new Error('Production nakshatra table missing');
  const realNakshatras=vm.runInNewContext(nakMatch[1]);
  if(realNakshatras.length!==27)throw new Error('Expected 27 real production nakshatras');
  const source=readFileSync(new URL('src/engine/dashaEngine.ts',root),'utf8');
  if(!source.includes("import { NAKSHATRAS } from './astronomy.ts';"))throw new Error('Dasha import changed; audit must be adapted');
  const stripped=source.replace("import { NAKSHATRAS } from './astronomy.ts';",'');
  const output=ts.transpileModule(stripped,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
  if(output.diagnostics?.some(x=>x.category===ts.DiagnosticCategory.Error))throw new Error('Dasha TS compile failed');
  const module={exports:{}};
  vm.runInNewContext(output.outputText,{exports:module.exports,module,NAKSHATRAS:realNakshatras,Date,Math,Intl,Number,RangeError});
  return {d:module.exports,realNakshatras,astronomy};
}
function getAyanamshaCoefficients(source){
  const section=source.match(/const SWISS_21003_MEAN_AYANAMSHA_COEFFICIENTS\s*=\s*\{([\s\S]*?)\}\s+as const;/);
  if(!section)throw new Error('Live production ayanamsha coefficients unavailable');
  const coefficients={};
  for(const item of section[1].matchAll(/\b(Lahiri|Raman|KP_Old|KP_New):\s*\[([^\]]+)\]/g)){
    const array=item[2].split(',').map(Number);
    if(array.length!==5||array.some(v=>!Number.isFinite(v)))throw new Error('Invalid coefficient');
    coefficients[item[1]]=array;
  }
  if(Object.keys(coefficients).length!==4)throw new Error('Four modes required');
  return coefficients;
}
function verifyTree(actual,ref,birth,ctx){
  if(actual.lord!==ref.lord||!near(millis(actual.startDate),ref.startMs)||!near(millis(actual.endDate),ref.endMs))
    throw new Error(`${ctx}: Python Decimal Maha mismatch`);
  if(millis(actual.startDate)<birth||millis(actual.endDate)<=millis(actual.startDate))throw new Error(`${ctx}: invalid Maha interval`);
  const antars=actual.subPeriods??[];
  if(antars.length!==ref.antars.length)throw new Error(`${ctx}: Antar count mismatch`);
  for(let j=0;j<antars.length;j++){
    const a=antars[j],x=ref.antars[j];
    if(a.lord!==x.lord||!near(millis(a.startDate),x.startMs)||!near(millis(a.endDate),x.endMs))
      throw new Error(`${ctx}/A${j}: Python Decimal Antar mismatch`);
    if(j && millis(a.startDate)!==millis(antars[j-1].endDate))throw new Error(`${ctx}: Antar discontinuity`);
    const kids=a.subPeriods??[];
    if(kids.length!==x.pratyantar.length)throw new Error(`${ctx}/A${j}: Pratyantar count mismatch`);
    for(let k=0;k<kids.length;k++){
      const p=kids[k],r=x.pratyantar[k];
      if(p.lord!==r.lord||!near(millis(p.startDate),r.startMs)||!near(millis(p.endDate),r.endMs))
        throw new Error(`${ctx}/A${j}/P${k}: Python Decimal Pratyantar mismatch`);
      if(k && millis(p.startDate)!==millis(kids[k-1].endDate))throw new Error(`${ctx}/A${j}: Pratyantar discontinuity`);
    }
  }
}

export function auditPhase384({archive=load('validation/phase383OfficialUpstreamAstronomyVersusSwiss.json'),
  decimal=load('validation/phase384BirthChainDecimalReference.json'),
  swissHistory=load('validation/phase381IndependentDashaDatesReference.json'),
  astroMoonFixture=load('validation/phase379SwissApparentMoonReference.json')}={}){
  // Existing strict upstream audit must remain an independent prerequisite.
  const upstreamAudit=auditPhase383UpstreamArchive({archive});
  if(upstreamAudit.upstreamArchiveStatus!=='PASS')throw new Error('Phase383 upstream astronomical archive did not pass');
  const {d,realNakshatras,astronomy}=productionRuntimeDasha();
  if(d.DASHA_YEAR_CONVENTION?.days!==365.2425)throw new Error('Production year basis changed');
  if(!/b\.id === 'moon'\s*\? siderealMoonFromApparentTropical\(geo\.elon, ayanamsha, nutationLonDeg\)/.test(astronomy))
    throw new Error('Production natal Moon path changed: original upstream/archive transform may no longer represent app');
  if(!/assessMoonNakshatraBoundary\(/.test(astronomy)||!/assessMoonPadaBoundary\(/.test(astronomy))
    throw new Error('Production lunar review guard has been removed');
  if(decimal.caseCount!==48||archive.moonCases.length!==12||astroMoonFixture.cases.length!==12||decimal.cases.length!==48)
    throw new Error('Unexpected Phase384 reference cardinality');
  const coeff=getAyanamshaCoefficients(astronomy);
  const swissRefs=new Map(swissHistory.cases.filter(x=>x.source==='phase379_swiss_modes').map(x=>[x.id,x]));
  if(swissRefs.size!==48)throw new Error('Expected 48 Phase381 Decimal Swiss references');
  const observations=[];
  let matchedSwissThreeLevelTrees=0,matchedUpstreamMahaEndpoints=0,nakshatraChanged=0,padaChanged=0,reviewRequired=0;
  const maxFirstMahaEndShiftDays={vimshottari:0,yogini:0};
  const maxId={vimshottari:null,yogini:null};
  let maxMoonDeltaArcMin=0;
  for(let i=0;i<archive.moonCases.length;i++){
    const r=archive.moonCases[i],swissInput=astroMoonFixture.cases[i];
    if(r.utc!==swissInput.utc||r.id!==swissInput.id)throw new Error(`Birth date/reference mismatch ${r.id}`);
    const birth=new Date(r.utc), birthMs=birth.getTime();
    for(let j=0;j<4;j++){
      const m=r.modes[j], ref=decimal.cases[i*4+j], swiss=swissInput.sidereal[j];
      if(m.mode!==allowedModes[j]||ref.mode!==m.mode||ref.utc!==r.utc||ref.id!==`${r.id}/${m.mode}`||swiss.mode!==m.mode)
        throw new Error(`Mode/UTC mismatch ${r.id}/${m.mode}`);
      const [a,b,c,dd,e]=coeff[m.mode];
      const t=(swissInput.jdUT-2451545)/36525;
      const mean=a+t*(b+t*(c+t*(dd+t*e)));
      const appMoon=siderealMoonFromApparentTropical(r.upstreamApparentTropicalDeg,mean,r.upstreamNutationDeg);
      const swissMoon=swiss.swissSiderealMoonDeg;
      if(angleDiff(appMoon,Number(ref.upstreamMoonDeg))>1e-6||angleDiff(swissMoon,Number(ref.swissMoonDeg))>1e-7)
        throw new Error(`Swiss/archive Moon input changed: ${ref.id}`);
      const moonDelta=angleDiff(appMoon,swissMoon);
      maxMoonDeltaArcMin=Math.max(maxMoonDeltaArcMin,moonDelta);
      const speed=null;
      const nakGuard=assessMoonNakshatraBoundary(appMoon,speed);
      const padaGuard=assessMoonPadaBoundary(appMoon,speed);
      if(nakGuard.withinThreshold||padaGuard.withinThreshold)reviewRequired++;
      const nakApp=Math.floor(appMoon/nakSpan),nakSwiss=Math.floor(swissMoon/nakSpan);
      const padApp=Math.floor(appMoon/(360/108)),padSwiss=Math.floor(swissMoon/(360/108));
      if(nakApp!==nakSwiss)nakshatraChanged++;
      if(padApp!==padSwiss)padaChanged++;
      const swissDecimalTree=swissRefs.get(`${r.id}_${m.mode}`);
      if(!swissDecimalTree||swissDecimalTree.utc!==r.utc||Math.abs(Number(swissDecimalTree.moonDeg)-swissMoon)>1e-9)
        throw new Error(`${ref.id}: independent Swiss Decimal source absent/drifted`);
      const row={id:ref.id,utc:r.utc,mode:m.mode,upstreamMoonDeg:appMoon,swissMoonDeg:swissMoon,
        moonDeltaArcMinutes:moonDelta,appNakshatraIndex:nakApp,swissNakshatraIndex:nakSwiss,
        appNakshatra:realNakshatras[nakApp].hindiName,appPadaIndex:padApp%4+1,swissPadaIndex:padSwiss%4+1,
        manualNakshatraReview:nakGuard.withinThreshold,manualPadaReview:padaGuard.withinThreshold};
      for(const [system,calculate] of [
        ['vimshottari',moon=>d.calculateVimshottariDasha(moon,birth,3)],
        ['yogini',moon=>d.calculateYoginiDasha(moon,birth,3,3)]]){
        const actual=calculate(appMoon),reality=calculate(swissMoon);
        const expected=ref[system],benchmark=swissDecimalTree[system];
        const liveBalance=(system==='vimshottari'?d.getVimshottariBalance:d.getYoginiBalance)(appMoon);
        const swissBalance=(system==='vimshottari'?d.getVimshottariBalance:d.getYoginiBalance)(swissMoon);
        if(actual[0].lord!==expected.upstream.initialLord||reality[0].lord!==expected.swiss.initialLord)
          throw new Error(`${ref.id}: Birth dasha lord mismatch`);
        if(liveBalance.nakshatraIndex!==expected.upstream.nakshatraIndex||
           swissBalance.nakshatraIndex!==expected.swiss.nakshatraIndex||
           Math.abs(liveBalance.remainingYears-Number(expected.upstream.remainingYears))>5e-11||
           Math.abs(swissBalance.remainingYears-Number(expected.swiss.remainingYears))>5e-11)
          throw new Error(`${ref.id}: birth fractional balance mismatch`);
        for(let k=0;k<3;k++){
          const check=expected.upstream.mahadashas[k],refSwiss=expected.swiss.mahadashas[k];
          if(actual[k].lord!==check.lord||!near(millis(actual[k].startDate),check.startMs)||!near(millis(actual[k].endDate),check.endMs)||
             reality[k].lord!==refSwiss.lord||!near(millis(reality[k].startDate),refSwiss.startMs)||!near(millis(reality[k].endDate),refSwiss.endMs))
            throw new Error(`${ref.id}/${system}/M${k}: independent Phase384 Decimal mismatch`);
          matchedUpstreamMahaEndpoints+=1;
          verifyTree(reality[k],benchmark[k],birthMs,`${ref.id}/${system}/M${k}`);
          matchedSwissThreeLevelTrees++;
        }
        const diffDays=(millis(actual[0].endDate)-millis(reality[0].endDate))/86400000;
        if(Math.abs(diffDays-Number(ref.firstEndDifferenceDays[system]))>8/86400000)
          throw new Error(`${ref.id}: Moon-induced first Maha-end shift changed`);
        if(Math.abs(diffDays)>maxFirstMahaEndShiftDays[system]){
          maxFirstMahaEndShiftDays[system]=Math.abs(diffDays);maxId[system]=ref.id;
        }
        row[system]={initialLord:liveBalance.lord,remainingYears:liveBalance.remainingYears,
          upstreamFirstMahaEndUTC:actual[0].endDate.toISOString(),
          swissFirstMahaEndUTC:reality[0].endDate.toISOString(),firstMahaEndShiftDays:diffDays};
      }
      observations.push(row);
    }
  }
  if(observations.length!==48||matchedUpstreamMahaEndpoints!==288||matchedSwissThreeLevelTrees!==288)
    throw new Error('Incomplete audit observations');
  // SYNTHETIC, not an observed astronomical birth: 0.9' around each
  // 13°20' nakshatra cusp is enough to alter both first Dasha lords.
  // Do not interpret this stress-test as an empirical Moon-error bound.
  let stressOwnerChanges=0;
  for(let n=0;n<27;n++){
    const cusp=n*nakSpan, before=(cusp-0.45/60+360)%360, after=(cusp+0.45/60)%360;
    if(!assessMoonNakshatraBoundary(before,null).withinThreshold||
       !assessMoonNakshatraBoundary(after,null).withinThreshold)
      throw new Error('Synthetic nakshatra cusp review guard missing');
    const beforeV=d.getVimshottariBalance(before), afterV=d.getVimshottariBalance(after);
    const beforeY=d.getYoginiBalance(before), afterY=d.getYoginiBalance(after);
    if(beforeV.lord!==afterV.lord&&beforeY.lord!==afterY.lord)stressOwnerChanges++;
  }
  if(stressOwnerChanges!==27)throw new Error('Synthetic nakshatra cusp risk check failed');
  return {phase:384,status:'ARCHIVED_UPSTREAM_TO_PRODUCTION_DASHA_MATH_PASS_NOT_FULL_APP_ASTRONOMY',
    productionAppAstronomyRuntime:'NOT_RUN',upstreamSourceSha:archive.source.gitBlobSha,
    scope:'Archived official Astronomy Engine 48 Moon outputs -> current app Moon transform and production Dasha TS transpiled functions; independent Python Decimal first-three Maha and 48 Swiss-origin three-level date trees.',
    cases:48,upstreamMahaEndpointsChecked:matchedUpstreamMahaEndpoints,swissThreeLevelTreesChecked:matchedSwissThreeLevelTrees,
    maxMoonDifferenceArcMinutes:maxMoonDeltaArcMin,nakshatraChanges:nakshatraChanged,padaChanges:padaChanged,
    nearNakshatraOrPadaReviewCount:reviewRequired,syntheticBoundaryStress:{cases:27,firstDashaLordChangedBothSystems:stressOwnerChanges,classification:'SYNTHETIC_NOT_REAL_BIRTH',moonPerturbationArcMinutes:0.9},maxFirstMahaEndShiftDays,maxFirstMahaShiftId:maxId,
    caution:'No finite sample certifies Moon error at all births. First Maha dates can drift by days even without Nakshatra changes; near a boundary the birth lord can change.',observations};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{const data=auditPhase384();
    const dest=resolve(process.env.PHASE384_EVIDENCE_PATH||'validation/phase384BirthChainAuditResults.json');
    writeFileSync(dest,JSON.stringify(data,null,2)+'\n');
    console.log(`Phase384: ${data.status}. ${data.cases} observations, ${data.swissThreeLevelTreesChecked} Swiss 3-level trees. Max V ${data.maxFirstMahaEndShiftDays.vimshottari.toFixed(5)} d, Y ${data.maxFirstMahaEndShiftDays.yogini.toFixed(5)} d. App astronomy: ${data.productionAppAstronomyRuntime}.`);
  }catch(e){console.error('Phase384 ERROR:',e instanceof Error?e.stack:String(e));process.exitCode=1;}
}
