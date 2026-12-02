/** Phase294 one-command font bootstrap. Loads original user-supplied Vesper/Sumana
 * archives first, or fetches official Google Fonts copies on an online build host.
 * The already-existing official Noto installer is used for the three Noto assets.
 * All font downloads happen at preparation time; the installed Android app runs offline.
 */
import { createHash } from 'node:crypto';
import { existsSync, copyFileSync, mkdirSync, renameSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONT_ASSETS, checkFontAsset, verifyFonts, validateFontBuffer } from './verify-phase285-fonts.mjs';
import { FONT_GROUPS, installUserFonts, getFontFamily, readSelectedZip } from './install-phase290-user-fonts.mjs';
import { verifyUserFonts } from './verify-phase290-user-fonts.mjs';
import { setupOfficialFonts, fetchBounded } from './setup-phase287-official-noto-fonts.mjs';
import { verifyCompleteFonts, getSfntWeightClass } from './verify-phase294-complete-fonts.mjs';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const GOOGLE_ROOT='https://raw.githubusercontent.com/google/fonts/main/ofl';
const EXPECTED_WEIGHT={
  'VesperLibre-Regular.ttf':400, 'VesperLibre-Medium.ttf':500,
  'VesperLibre-Bold.ttf':700, 'VesperLibre-Heavy.ttf':900,
  'Sumana-Regular.ttf':400, 'Sumana-Bold.ttf':700,
};
const OFFICIAL_DIR={vesper:'vesperlibre',sumana:'sumana'};
const LICENSE_FILE={vesper:'OFL-Vesper-Libre.txt',sumana:'OFL-Sumana.txt'};

function locateZip(root, name) {
  for (const dir of [root, resolve(root,'..')]) {
    const candidate=resolve(dir,name);
    if(existsSync(candidate)) return candidate;
  }
  return undefined;
}
function writeAtomic(dest,data) {
  mkdirSync(dirname(dest),{recursive:true});
  const tmp=dest+'.phase294-tmp';
  try { writeFileSync(tmp,data); renameSync(tmp,dest); }
  finally { rmSync(tmp,{force:true}); }
}
export function installNotoFromDirectory(root,sourceDir) {
  const files=FONT_ASSETS.map(path=>({path,src:resolve(sourceDir,basename(path))}));
  for(const item of files) {
    const error=checkFontAsset(sourceDir,basename(item.path));
    if(error) throw new Error('Local Noto asset invalid: '+error);
  }
  for(const item of files) writeAtomic(resolve(root,item.path),readFileSync(item.src));
  return files.length;
}
function storeZipLicenses(root,vesperZip,sumanaZip) {
  for(const [key,zip] of [['vesper',vesperZip],['sumana',sumanaZip]]) {
    const bytes=readSelectedZip(zip,['OFL.txt']).get('OFL.txt');
    if (!bytes.toString('utf8').includes('SIL OPEN FONT LICENSE Version 1.1')) throw new Error(`${key}: invalid license`);
    writeAtomic(resolve(root,'public/assets/fonts',LICENSE_FILE[key]),bytes);
  }
}
/** All six fonts and both licenses must verify BEFORE installing downloaded assets. */
export async function downloadOfficialOptionalFonts(root,{fetcher=fetch}={}) {
  const assets=[],licenses=[];
  for(const [key,spec] of Object.entries(FONT_GROUPS)) {
    const prefix=`${GOOGLE_ROOT}/${OFFICIAL_DIR[key]}`;
    const license=await fetchBounded(`${prefix}/OFL.txt`,128*1024,fetcher);
    if(!license.toString('utf8').includes('SIL OPEN FONT LICENSE')) throw new Error(`${spec.family}: official license invalid`);
    licenses.push({name:LICENSE_FILE[key],bytes:license});
    for(const name of spec.files) {
      const bytes=await fetchBounded(`${prefix}/${name}`,4*1024*1024,fetcher);
      const invalid=validateFontBuffer(name,bytes);
      if(invalid) throw new Error(invalid);
      if(getFontFamily(bytes)!==spec.family) throw new Error(`${name}: family mismatch`);
      if(getSfntWeightClass(bytes)!==EXPECTED_WEIGHT[name]) throw new Error(`${name}: unexpected static weight`);
      assets.push({name,bytes});
    }
  }
  for(const {name,bytes} of [...assets,...licenses]) writeAtomic(resolve(root,'public/assets/fonts',name),bytes);
  return assets.map(a=>({name:a.name,sha256:createHash('sha256').update(a.bytes).digest('hex')}));
}

export async function preparePhase294Fonts({root=ROOT,vesperZip,sumanaZip,notoDir,offline=false,fetcher=fetch}={}) {
  const stage=[];
  const licenseMissing=Object.values(LICENSE_FILE).some(name=>!existsSync(resolve(root,'public/assets/fonts',name)));
  if(verifyUserFonts(root).length || licenseMissing) {
    const vesper=vesperZip || locateZip(root,FONT_GROUPS.vesper.zipName);
    const sumana=sumanaZip || locateZip(root,FONT_GROUPS.sumana.zipName);
    if(vesper && sumana) {
      const files=installUserFonts(root,resolve(vesper),resolve(sumana));
      storeZipLicenses(root,vesper,sumana);
      stage.push({source:'owner ZIP archives',count:files.length});
    } else if(!offline) {
      const files=await downloadOfficialOptionalFonts(root,{fetcher});
      stage.push({source:'Google Fonts upstream (online build only)',count:files.length});
    } else throw new Error('Vesper Libre/Sumana ZIPs not found: give --vesper and --sumana, or place ZIPs beside the app project.');
  } else stage.push({source:'previously installed optional fonts + licenses',count:6});
  if(verifyFonts(root).length) {
    if(notoDir) {
      installNotoFromDirectory(root,resolve(notoDir));
      stage.push({source:'owner Noto font directory',count:3});
    } else if(!offline) {
      await setupOfficialFonts({root,fetcher});
      stage.push({source:'official Noto (online build only)',count:3});
    } else throw new Error('Noto assets missing; run online or give --noto-dir with three licensed Noto files.');
  } else stage.push({source:'previously installed Noto fonts',count:3});
  const result=verifyCompleteFonts(root);
  if(!result.ok) throw new Error('Phase294 font validation failed:\n'+result.problems.join('\n'));
  const report={phase:294,validated:result.validated,expected:result.expected,stages:stage,files:result.files.map(f=>({name:f.name,bytes:f.bytes,weight:f.weight??null}))};
  writeAtomic(resolve(root,'validation/PHASE294_LOCAL_FONT_PREPARATION.json'),Buffer.from(JSON.stringify(report,null,2)+'\n'));
  return report;
}
function parseFlags(args) {
  const output={};
  for(let i=0;i<args.length;i++) {
    const flag=args[i];
    if(flag==='--offline') output.offline=true;
    else if(['--vesper','--sumana','--noto-dir'].includes(flag)) {
      if(!args[i+1]) throw new Error(flag+' needs a path');
      output[flag==='--vesper'?'vesperZip':flag==='--sumana'?'sumanaZip':'notoDir']=args[++i];
    } else throw new Error('Unknown argument: '+flag);
  }
  return output;
}
if(process.argv[1] && resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url))) {
  try {
    const opts=parseFlags(process.argv.slice(2));
    const result=await preparePhase294Fonts({...opts,root:ROOT});
    console.log(`Phase294 fonts ready: ${result.validated}/${result.expected}.`);
    for(const stage of result.stages) console.log(` ${stage.count}: ${stage.source}`);
  } catch(error) {
    console.error('Phase294 font setup FAILED: '+error.message);
    console.error('Offline: npm run prepare:fonts -- --offline --vesper "vesper-libre.zip" --sumana "sumana.zip" --noto-dir "C:\\fonts\\noto"');
    process.exitCode=1;
  }
}
