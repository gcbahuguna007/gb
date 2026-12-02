import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { getSfntWeightClass, verifyCompleteFonts } from '../../scripts/verify-phase294-complete-fonts.mjs';
import { verifyAndroidFontCopy } from '../../scripts/verify-phase294-android-fonts.mjs';
import { downloadOfficialOptionalFonts, preparePhase294Fonts } from '../../scripts/prepare-phase294-all-fonts.mjs';

const root=join(process.cwd());
const read=p=>readFileSync(join(root,p),'utf8');

test('Phase294: release validation refuses missing actual nine font files',()=>{
  const tmp=mkdtempSync(join(tmpdir(),'jgb294-empty-'));
  try {
    mkdirSync(join(tmp,'src'),{recursive:true});
    writeFileSync(join(tmp,'src/index.css'),read('src/index.css'));
    const result=verifyCompleteFonts(tmp);
    assert.equal(result.ok,false);
    assert.equal(result.validated,0);
    assert.equal(result.expected,9);
    assert.ok(result.problems.some(s=>s.includes('NotoSansDevanagari-Regular.ttf')));
    assert.ok(result.problems.some(s=>s.includes('VesperLibre-Regular.ttf')));
    assert.ok(result.problems.some(s=>s.includes('Sumana-Regular.ttf')));
    assert.ok(result.problems.some(s=>s.includes('license missing')));
  } finally { rmSync(tmp,{recursive:true,force:true}); }
});

test('Phase294: validates static OS/2 weight by font metadata, not filename alone',()=>{
  const b=Buffer.alloc(160);
  b.writeUInt32BE(0x00010000,0);b.writeUInt16BE(5,4);
  b.write('OS/2',12,'ascii');b.writeUInt32BE(100,20);b.writeUInt32BE(12,24);
  b.writeUInt16BE(700,104);
  assert.equal(getSfntWeightClass(b),700);
  b.writeUInt16BE(500,104);
  assert.equal(getSfntWeightClass(b),500);
  b.writeUInt32BE(155,20);
  assert.throws(()=>getSfntWeightClass(b),/bounds/);
});

test('Phase294: offline setup refuses missing original ZIPs instead of fabricating a successful build',async()=>{
  const tmp=mkdtempSync(join(tmpdir(),'jgb294-offline-'));
  try {
    await assert.rejects(
      preparePhase294Fonts({root:tmp,offline:true}),
      /ZIPs not found/
    );
  } finally { rmSync(tmp,{recursive:true,force:true}); }
});

test('Phase294: online optional downloader rejects incomplete/invalid font assets before writing anything',async()=>{
  const tmp=mkdtempSync(join(tmpdir(),'jgb294-invalid-'));
  try {
    mkdirSync(join(tmp,'src'),{recursive:true});
    writeFileSync(join(tmp,'src/index.css'),read('src/index.css'));
    let calls=0;
    await assert.rejects(downloadOfficialOptionalFonts(tmp,{fetcher:async url=>{
      calls++;
      return {
        ok:true,url,headers:new Headers({'content-length':'27'}),
        body:null,arrayBuffer:async()=>Buffer.from(url.endsWith('OFL.txt')?'SIL OPEN FONT LICENSE Version 1.1':'invalid font')
      };
    }}),/TTF|size|signature|बहुत छोटा|अमान्य/);
    assert.ok(calls>=2);
    assert.equal(verifyCompleteFonts(tmp).validated,0); // No failed asset may be installed
  } finally { rmSync(tmp,{recursive:true,force:true}); }
});

test('Phase294: prebuild, Android sync, APK builder and CI block unbundled fonts',()=>{
  const pkg=JSON.parse(read('package.json'));
  for(const script of ['prebuild','android:sync','android:apk:debug','verify:release-preflight']) {
    assert.match(pkg.scripts[script],/prepare:fonts|verify:fonts:all/);
  }
  assert.match(pkg.scripts['verify:release-fonts'],/verify:fonts:all/);
  assert.match(pkg.scripts['android:sync'],/verify:android-fonts/);
  const ci=read('.github/workflows/stage2-source-android-validation.yml');
  assert.ok((ci.match(/npm run prepare:fonts/g)||[]).length>=2);
  assert.ok((ci.match(/npm run verify:fonts:all/g)||[]).length>=2);
});

test('Phase294: Android assets map all optional weights and use offline URLs',()=>{
  const css=read('src/index.css');
  for(const font of ['VesperLibre-Regular','VesperLibre-Medium','VesperLibre-Bold','VesperLibre-Heavy','Sumana-Regular','Sumana-Bold'])
    assert.ok(css.includes(`/assets/fonts/${font}.ttf`),font);
  assert.match(css,/Jyotish Bilingual/);
  assert.match(read('scripts/prepare-phase294-all-fonts.mjs'),/source:'owner ZIP archives'/);
  assert.match(read('PREPARE_PHASE294_FONTS_WINDOWS.cmd'),/npm run verify:fonts:all/);
});

test('Phase294: Android sync check fails if actual copied font assets are missing',()=>{
  const tmp=mkdtempSync(join(tmpdir(),'jgb294-android-'));
  try {
    mkdirSync(join(tmp,'src'),{recursive:true});
    writeFileSync(join(tmp,'src/index.css'),read('src/index.css'));
    const result=verifyAndroidFontCopy(tmp);
    assert.equal(result.ok,false);
    assert.equal(result.expected,9);
    assert.ok(result.errors.some(s=>s.includes('android/app/src/main/assets/public/assets/fonts/Sumana-Bold.ttf')));
  } finally { rmSync(tmp,{recursive:true,force:true}); }
});
