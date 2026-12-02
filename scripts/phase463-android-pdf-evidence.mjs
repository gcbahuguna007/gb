/** Phase463 real Android ADB PDF visibility evidence collector.
 * An attached Android device, installed app and human review are mandatory.
 * Screenshots and PDFs remain on the operator's own machine. Never assert
 * PASS merely because files exist; manual visibility/print/share review required.
 */
import {spawnSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {createInterface} from 'node:readline/promises';
import {stdin as input,stdout as output} from 'node:process';

const packageName='in.jyotishacharyaganeshbahuguna.app';
const probeOnly=process.argv.includes('--probe');
const capture=process.argv.includes('--capture');
if (!probeOnly && !capture) {
  console.error('Usage: node scripts/phase463-android-pdf-evidence.mjs --probe | --capture');
  process.exit(2);
}
const run=(cmd,args,opts={})=>{
  const r=spawnSync(cmd,args,{encoding:'utf8',maxBuffer:10_000_000,...opts});
  return {ok:!r.error && r.status===0,stdout:String(r.stdout??''),stderr:String(r.stderr??''),error:r.error?.message??null};
};
const adbVersion=run('adb',['version']);
const listing=adbVersion.ok?run('adb',['devices','-l']):{ok:false,stdout:'',error:'adb missing'};
const deviceIds=listing.stdout.split(/\r?\n/).slice(1).filter(s=>/\sdevice(?:\s|$)/.test(s)).map(s=>s.trim().split(/\s+/)[0]);
const serial=deviceIds.length===1?deviceIds[0]:null;
const adb=(args,opts)=>run('adb',serial?['-s',serial,...args]:args,opts);
const sdk=serial?adb(['shell','getprop','ro.build.version.sdk']):{ok:false,stdout:''};
const pkg=serial?adb(['shell','pm','path',packageName]):{ok:false,stdout:''};
const version=serial?adb(['shell','dumpsys','package',packageName]):{ok:false,stdout:''};
const foundName=version.stdout.match(/\bversionName=([^\s]+)/)?.[1]??null;
const foundCode=version.stdout.match(/\bversionCode=(\d+)/)?.[1]??null;
const expected=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
const report={phase:463,probeTime:new Date().toISOString(),expectedVersion:expected,appId:packageName,
  adbPresent:adbVersion.ok,connectedDevices:deviceIds.length,serial:serial??null,
  androidApi:sdk.stdout.trim()||null,installedApp:pkg.ok&&pkg.stdout.includes('package:'),
  installedVersionName:foundName,installedVersionCode:foundCode,
  gate: 'BLOCKED'};
const ready=adbVersion.ok && serial!==null && sdk.ok && report.installedApp && foundName===expected;
report.gate=ready?'DEVICE_READY_FOR_MANUAL_QA':'BLOCKED';
console.log(JSON.stringify(report,null,2));
if (probeOnly) process.exit(ready?0:3);
if (!ready) {console.error('Real Android PDF testing cannot start. Install the matching APK and connect exactly one authorized ADB device.');process.exit(3);}

const out=resolve('validation/phase463/device-evidence');
mkdirSync(out,{recursive:true});
const rl=createInterface({input,output});
const states=[['off-off',false,false],['on-off',true,false],['off-on',false,true],['on-on',true,true]];
const screens=[['D1','Lagna D1 chart'],['D9','supported varga D9 chart'],['graha-table','planet-position table'],
  ['print18','18-page A4 preview / print'],['print46','46-page A4 preview / print'],
  ['unicode','Unicode PDF preview'],['share','Android share sheet']];
const results=[];
const sha=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
try {
  for(const [label,planet,upagraha] of states){
    console.log(`\n${label}: in MAIN SETTINGS set PLANETS=${planet?'ON':'OFF'}, UPAGRAHAS=${upagraha?'ON':'OFF'}, then reopen the app/page.`);
    await rl.question('Press Enter when current settings have been visually confirmed.');
    for(const [id,meaning] of screens){
      const prompt=await rl.question(`Open ${meaning}; Enter=capture, s=skip: `);
      const record={state:label,screen:id,status:'SKIPPED'};
      if(prompt.toLowerCase()!=='s'){
        const remote=`/sdcard/Download/jgb463_${label}_${id}.png`;
        const local=join(out,`jgb463_${label}_${id}.png`);
        const captureResult=adb(['shell','screencap','-p',remote]);
        const pull=captureResult.ok?adb(['pull',remote,local]):{ok:false};
        adb(['shell','rm','-f',remote]);
        record.status=pull.ok&&existsSync(local)?'CAPTURED_UNREVIEWED':'CAPTURE_FAILED';
        if(record.status==='CAPTURED_UNREVIEWED') record.sha256=sha(local);
      }
      results.push(record);
    }
    for(const [id,expectedPages] of [['a4-18',18],['a4-46',46],['unicode',null]]){
      const file=(await rl.question(`Export REAL ${id} PDF to Android Downloads. Enter only its .pdf filename (or blank=skip): `)).trim();
      const record={state:label,format:id,status:'SKIPPED',expectedPages};
      if(file){
        if (!/^[^/\\\x00-\x1f]{1,120}\.pdf$/i.test(file)) {record.status='INVALID_FILENAME'; results.push(record);continue;}
        const local=join(out,`jgb463_${label}_${id}.pdf`);
        const pulled=adb(['pull',`/sdcard/Download/${file}`,local]);
        if(pulled.ok&&existsSync(local)){
          const magic=readFileSync(local).subarray(0,5).toString('latin1');
          const info=run('pdfinfo',[local]);
          const pages=info.ok?Number(info.stdout.match(/^Pages:\s*(\d+)/m)?.[1]):null;
          record.sha256=sha(local);record.pages=pages;
          record.status=magic!=='%PDF-'?'INVALID_PDF':
            (expectedPages!==null && pages!==null && pages!==expectedPages?'PAGE_COUNT_MISMATCH':'CAPTURED_UNREVIEWED');
          record.pageCountVerified=pages!==null;
        } else record.status='PULL_FAILED';
      }
      results.push(record);
    }
  }
} finally {
  const summary={...report,capturedAt:new Date().toISOString(),status:'MANUAL_VISUAL_REVIEW_REQUIRED',
    warning:'Evidence files alone do not verify visibility, Devanagari layout, printing or sharing.',results};
  writeFileSync(join(out,'phase463_android_pdf_evidence.json'),JSON.stringify(summary,null,2)+'\n');
  rl.close();
}
console.log('Evidence saved locally: '+out);
console.log('Manually inspect every matrix item, real PDF contents/legends, Android print dialog and shared file before marking QA PASS.');
