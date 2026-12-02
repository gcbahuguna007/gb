/**
 * Phase393: prepare a font-complete SOURCE ZIP ON THE OWNER'S MACHINE.
 *
 * This script does not download fonts, bundle Node/Gradle caches, sign APKs, or
 * certify an Android release. It refuses to package a source tree unless all
 * nine authentic locally installed assets and their two OFL notices pass the
 * existing Phase294 validation gate. The resulting archive is local-only and
 * includes a per-font SHA-256 manifest for post-transfer inspection.
 *
 * No ZIP dependency: the format-8 encoder uses only Node built-ins.
 */
import {createHash} from 'node:crypto';
import {closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {deflateRawSync} from 'node:zlib';
import {verifyCompleteFonts} from './verify-phase294-complete-fonts.mjs';
import {FONT_PATHS} from './check-phase353-offline-font-package.mjs';

export const ROOT = fileURLToPath(new URL('..',import.meta.url));
export const OUTPUT_DIR = 'FONT_READY_OUTPUT';
const SKIP_DIRS = new Set([
  '.git', 'node_modules', 'dist', 'coverage', OUTPUT_DIR,
  'JGB_RELEASE_LOGS', '.gradle', '.idea', '.vscode',
  'build', 'APK_READY', '__pycache__',
]);
const SKIP_FILE = /(?:^\.env(?:\..*)?$|^local\.properties$|\.(?:keystore|jks|p12|pfx|pem|key|p8|asc|db|sqlite|sqlite3|apk|aab|zip|7z|rar|log)$)/i;
const MAX_FILE = 256 * 1024 * 1024;
const MAX_ARCHIVE = 0xFFFFFFFF;
const MAX_ENTRIES = 65535;
const FIXED_DOS_DATE = ((2026-1980)<<9) | (1<<5) | 1;
const UTF8_FLAG = 0x800;

const CRC_TABLE = new Uint32Array(256);
for(let n=0;n<256;n++) {
  let c=n;
  for(let i=0;i<8;i++) c=c&1 ? (c>>>1)^0xEDB88320 : c>>>1;
  CRC_TABLE[n]=c>>>0;
}
function crc32(bytes) {
  let value=0xFFFFFFFF;
  for(const byte of bytes) value=CRC_TABLE[(value^byte)&255]^(value>>>8);
  return (value^0xFFFFFFFF)>>>0;
}
function sha256(bytes) { return createHash('sha256').update(bytes).digest('hex'); }

/** Keep hidden source files such as .github and .gitignore, but never local secrets. */
export function collectSafeFiles(root) {
  const all=[];
  const visit=(folder)=>{
    for(const d of readdirSync(resolve(root,folder),{withFileTypes:true})) {
      const rel=folder ? `${folder}/${d.name}` : d.name;
      if(d.isSymbolicLink()) throw new Error(`Symbolic links are not allowed in font-ready archive: ${rel}`);
      if(d.isDirectory()) {
        if(!SKIP_DIRS.has(d.name)) visit(rel);
      } else if(d.isFile()) {
        if(!SKIP_FILE.test(d.name)) all.push(rel);
      } else throw new Error(`Unsupported filesystem entry: ${rel}`);
    }
  };
  visit('');
  return all.sort((a,b)=>a.localeCompare(b,'en'));
}

/** ZIP writer with strict classical ZIP limits; one file is loaded at a time. */
export function writeZipEntries(target,entries) {
  mkdirSync(dirname(target),{recursive:true});
  const temp=target+'.phase393-tmp';
  let fd;
  let offset=0;
  const central=[];
  const used=new Set();
  const write=(bytes)=>{
    if(offset+bytes.length>MAX_ARCHIVE) throw new Error('ZIP64 would be required; archive blocked');
    let cursor=0;
    while(cursor<bytes.length) {
      const n=writeSync(fd,bytes,cursor,bytes.length-cursor,offset+cursor);
      if(n<=0) throw new Error('ZIP write failed');
      cursor+=n;
    }
    offset+=bytes.length;
  };
  try {
    fd=openSync(temp,'w');
    for(const {name,data} of entries) {
      if(typeof name!=='string' || !name || name.startsWith('/') || name.includes('\\') || name.split('/').some(s=>!s || s==='..' || s==='.') || name.includes('\0'))
        throw new Error(`Unsafe ZIP path: ${name}`);
      if(used.has(name)) throw new Error(`Duplicate ZIP path: ${name}`);
      used.add(name);
      const bytes=Buffer.isBuffer(data)?data:Buffer.from(data);
      if(bytes.length>MAX_FILE) throw new Error(`File exceeds safety limit: ${name}`);
      const nameBytes=Buffer.from(name,'utf8');
      if(nameBytes.length>0xFFFF) throw new Error(`File path too long: ${name}`);
      const compressed=deflateRawSync(bytes,{level:6});
      const localOffset=offset;
      const digest=crc32(bytes);
      const header=Buffer.alloc(30);
      header.writeUInt32LE(0x04034B50,0);
      header.writeUInt16LE(20,4);
      header.writeUInt16LE(UTF8_FLAG,6);
      header.writeUInt16LE(8,8);
      header.writeUInt16LE(0,10);
      header.writeUInt16LE(FIXED_DOS_DATE,12);
      header.writeUInt32LE(digest,14);
      header.writeUInt32LE(compressed.length,18);
      header.writeUInt32LE(bytes.length,22);
      header.writeUInt16LE(nameBytes.length,26);
      write(header);write(nameBytes);write(compressed);
      central.push({nameBytes, localOffset, compressedSize:compressed.length,size:bytes.length,crc:digest});
      if(central.length>MAX_ENTRIES) throw new Error('ZIP entry count exceeds classic ZIP limits');
    }
    const centralOffset=offset;
    for(const c of central) {
      const header=Buffer.alloc(46);
      header.writeUInt32LE(0x02014B50,0);
      header.writeUInt16LE(20,4);
      header.writeUInt16LE(20,6);
      header.writeUInt16LE(UTF8_FLAG,8);
      header.writeUInt16LE(8,10);
      header.writeUInt16LE(0,12);
      header.writeUInt16LE(FIXED_DOS_DATE,14);
      header.writeUInt32LE(c.crc,16);
      header.writeUInt32LE(c.compressedSize,20);
      header.writeUInt32LE(c.size,24);
      header.writeUInt16LE(c.nameBytes.length,28);
      header.writeUInt32LE(c.localOffset,42);
      write(header);write(c.nameBytes);
    }
    const centralSize=offset-centralOffset;
    const eocd=Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054B50,0);
    eocd.writeUInt16LE(central.length,8);
    eocd.writeUInt16LE(central.length,10);
    eocd.writeUInt32LE(centralSize,12);
    eocd.writeUInt32LE(centralOffset,16);
    write(eocd);
    closeSync(fd);fd=undefined;
    renameSync(temp,target);
    return {entries:central.length,size_bytes:offset,sha256:sha256(readFileSync(target))};
  } catch(error) {
    if(fd!==undefined) closeSync(fd);
    rmSync(temp,{force:true});
    throw error;
  }
}

/** Local-only output; checks the nine actual fonts and OFL notices before any ZIP is created. */
export function packageLocallyInstalledFonts({root=ROOT,target}={}) {
  const source=resolve(root);
  const check=verifyCompleteFonts(source);
  if(!check.ok || check.validated!==9) {
    const errors=check.problems.slice(0,12).join('\n  - ');
    throw new Error(`Release blocked: ${check.validated}/9 local font assets valid.\n  - ${errors}\nRun 'npm run prepare:fonts' on an ONLINE build host or install your licensed local fonts.`);
  }
  const notoNotice=resolve(source,'public/fonts/NOTO_LICENSE_AND_NOTICES.txt');
  if(!existsSync(notoNotice) || !/Open Font License|OFL|SIL/i.test(readFileSync(notoNotice,'utf8')))
    throw new Error('Noto font provenance/licensing notice is missing or unreadable');
  const packageVersion=JSON.parse(readFileSync(resolve(source,'package.json'),'utf8')).version;
  const fontSha=FONT_PATHS.map(path=>{
    const bytes=readFileSync(resolve(source,path));
    return {path,bytes:bytes.length,sha256:sha256(bytes)};
  }).sort((a,b)=>a.path.localeCompare(b.path,'en'));
  const manifest={
    schema:'jgb-phase393-font-ready-v1',
    app_version:packageVersion,
    font_assets:fontSha,
    asset_count:9,
    verification:'phase294 complete font checks passed BEFORE packaging',
    license_notices:['public/fonts/NOTO_LICENSE_AND_NOTICES.txt','public/assets/fonts/OFL-Vesper-Libre.txt','public/assets/fonts/OFL-Sumana.txt'],
    certification:{font_files_present:true,full_offline_npm_build:false,android_apk_tested:false},
  };
  const output=target?resolve(target):resolve(source,OUTPUT_DIR,`JGB_Font_Ready_Source_${packageVersion}_LOCAL_ONLY.zip`);
  const files=collectSafeFiles(source);
  for(const path of FONT_PATHS) if(!files.includes(path)) throw new Error(`Font binary would be missing from archive: ${path}`);
  if(files.includes('PHASE393_LOCAL_FONT_PROVENANCE.json')) throw new Error('Reserved manifest filename conflicts with project file');
  const entries=(function*(){
    for(const name of files) yield {name,data:readFileSync(resolve(source,name))};
    yield {name:'PHASE393_LOCAL_FONT_PROVENANCE.json',data:Buffer.from(JSON.stringify(manifest,null,2)+'\n')};
  })();
  const packed=writeZipEntries(output,entries);
  const outputReport={...packed,archive:output,font_count:9,font_sha256:fontSha};
  const report=resolve(source,OUTPUT_DIR,'phase393_local_ready_result.json');
  mkdirSync(dirname(report),{recursive:true});
  writeFileSync(report,JSON.stringify(outputReport,null,2)+'\n');
  return outputReport;
}

if(process.argv[1] && resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url))) {
  try {
    if(process.argv.length>3) throw new Error('Only one optional output ZIP path is supported');
    const out=packageLocallyInstalledFonts({target:process.argv[2]});
    console.log(`Phase393 FONT-READY LOCAL SOURCE: ${out.entries} files; ${out.font_count}/9 fonts; sha256=${out.sha256}`);
    console.log(`Archive: ${out.archive}`);
    console.log('This does not certify an offline npm toolchain, an Android APK or a device test.');
  } catch(err) {
    console.error('PHASE393 FONT-READY ZIP BLOCKED: '+err.message);
    process.exitCode=1;
  }
}
