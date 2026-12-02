import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,symlinkSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {inflateRawSync} from 'node:zlib';
import {collectSafeFiles,writeZipEntries,packageLocallyInstalledFonts,OUTPUT_DIR} from '../../scripts/package-phase393-local-font-ready.mjs';

function fixture(fn) {
  const dir=mkdtempSync(join(tmpdir(),'jgb-phase393-'));
  try { return fn(dir); } finally {rmSync(dir,{force:true,recursive:true});}
}
const put=(root,path,text)=>{const target=join(root,path);mkdirSync(join(target,'..'),{recursive:true});writeFileSync(target,text);};

/** Standalone ZIP sanity decoder (does NOT reuse the Phase393 writer). */
function inspectZip(path) {
  const zip=readFileSync(path);
  const end=zip.length-22;
  assert.equal(zip.readUInt32LE(end),0x06054b50);
  const count=zip.readUInt16LE(end+10), dirSize=zip.readUInt32LE(end+12), dirStart=zip.readUInt32LE(end+16);
  let at=dirStart;const entries=[];
  for(let i=0;i<count;i++) {
    assert.equal(zip.readUInt32LE(at),0x02014b50);
    const len=zip.readUInt16LE(at+28),extra=zip.readUInt16LE(at+30),comment=zip.readUInt16LE(at+32);
    const name=zip.toString('utf8',at+46,at+46+len);
    const local=zip.readUInt32LE(at+42);
    assert.equal(zip.readUInt32LE(local),0x04034b50);
    const nameLen=zip.readUInt16LE(local+26), extraLen=zip.readUInt16LE(local+28);
    assert.equal(zip.toString('utf8',local+30,local+30+nameLen),name);
    const start=local+30+nameLen+extraLen;
    const size=zip.readUInt32LE(at+20),uncompressed=zip.readUInt32LE(at+24);
    const body=inflateRawSync(zip.subarray(start,start+size));
    assert.equal(body.length,uncompressed);
    entries.push({name,body});
    at+=46+len+extra+comment;
  }
  assert.equal(at,dirStart+dirSize);
  return entries;
}

test('Phase393: clean source inventory includes hidden CI files but excludes secrets and generated outputs',()=>fixture(root=>{
  put(root,'.github/workflows/build.yml','uses: checkout');
  put(root,'.gitignore','node_modules/');
  put(root,'src/main.ts','export {}');
  put(root,'node_modules/private.js','do not package');
  put(root,'dist/index.html','generated');
  put(root,'FONT_READY_OUTPUT/old.txt','old');
  put(root,'.env.secret','password=hidden');
  put(root,'android/local.properties','sdk=secret');
  put(root,'android/app/build/generated.txt','skip');
  const files=collectSafeFiles(root);
  assert.deepEqual(files.sort(),['.github/workflows/build.yml','.gitignore','src/main.ts'].sort());
}));

test('Phase393: symlinked paths are refused before packaging',()=>fixture(root=>{
  put(root,'src/index.ts','ok');
  symlinkSync(join(root,'src/index.ts'),join(root,'shadow.ts'));
  assert.throws(()=>collectSafeFiles(root),/Symbolic links are not allowed/);
}));

test('Phase393: built-in ZIP is parseable and has UTF-8 names and readable DEFLATE payloads',()=>fixture(root=>{
  const archive=join(root,'out.zip');
  const entries=[{name:'छोटी-रिपोर्ट.txt',data:Buffer.from('नमस्ते', 'utf8')},{name:'.github/workflows/a.yml',data:Buffer.from('name: JGB')},{name:'empty.txt',data:Buffer.alloc(0)}];
  const out=writeZipEntries(archive,entries);
  assert.equal(out.entries,3);assert.ok(out.size_bytes>100);
  const actual=inspectZip(archive);
  assert.deepEqual(actual.map(x=>x.name),entries.map(x=>x.name));
  for(let i=0;i<entries.length;i++) assert.deepEqual(actual[i].body,entries[i].data);
}));

test('Phase393: ZIP creation rejects traversal and duplicate files without leaving corrupt output',()=>fixture(root=>{
  const dest=join(root,'source.zip');
  for(const entries of [[{name:'../secret.txt',data:'bad'}],[{name:'same.txt',data:'a'},{name:'same.txt',data:'b'}]]) {
    assert.throws(()=>writeZipEntries(dest,entries),/Unsafe ZIP path|Duplicate ZIP path/);
    assert.equal(existsSync(dest),false);
    assert.equal(existsSync(dest+'.phase393-tmp'),false);
  }
}));

test('Phase393: package refuses missing font binaries and creates no local archive',()=>fixture(root=>{
  put(root,'src/index.css',readFileSync('src/index.css','utf8'));
  put(root,'package.json',JSON.stringify({version:'1.46.71'}));
  assert.throws(()=>packageLocallyInstalledFonts({root}),/0\/9 local font assets valid/);
  assert.equal(existsSync(join(root,OUTPUT_DIR)),false);
}));

test('Phase393: local script is explicitly gated and cannot claim a full offline Android build',()=>{
  const script=readFileSync('scripts/package-phase393-local-font-ready.mjs','utf8');
  const cmd=readFileSync('PREPARE_PHASE393_LOCAL_FONT_READY_WINDOWS.cmd','utf8');
  const pkg=JSON.parse(readFileSync('package.json','utf8'));
  assert.match(pkg.scripts['package:font-ready'],/package-phase393-local-font-ready\.mjs/);
  assert.match(script,/verifyCompleteFonts\(source\)/);
  assert.match(script,/android_apk_tested:false/);
  assert.match(script,/full_offline_npm_build:false/);
  assert.match(cmd,/npm run verify:fonts:all/);
  assert.match(cmd,/npm run package:font-ready/);
  assert.match(cmd,/npm run prepare:fonts/);
  assert.match(readFileSync('.gitignore','utf8'),/FONT_READY_OUTPUT\//);
});
