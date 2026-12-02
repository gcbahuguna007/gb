import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {FONT_PATHS, checkOfflineFontPackage} from '../../scripts/check-phase353-offline-font-package.mjs';

const sourceRoot=process.cwd();
const read=path=>readFileSync(join(sourceRoot,path),'utf8');

test('Phase353: inventory identifies exactly 9 required font paths',()=>{
  assert.equal(FONT_PATHS.length,9);
  assert.equal(new Set(FONT_PATHS).size,9);
  assert.ok(FONT_PATHS.includes('public/fonts/NotoSansDevanagari-Regular.ttf'));
  assert.ok(FONT_PATHS.includes('public/assets/fonts/Sumana-Bold.ttf'));
  assert.ok(FONT_PATHS.includes('public/assets/fonts/VesperLibre-Heavy.ttf'));
});

test('Phase353: a clean font-free source is explicitly SOURCE_ONLY',()=>{
  const temp=mkdtempSync(join(tmpdir(),'phase353-source-only-'));
  try {
    mkdirSync(join(temp,'src'),{recursive:true});
    writeFileSync(join(temp,'src/index.css'),read('src/index.css'));
    const report=checkOfflineFontPackage(temp);
    assert.equal(report.status,'SOURCE_ONLY');
    assert.equal(report.expected_fonts,9);
    assert.equal(report.present_fonts,0);
    assert.equal(report.valid_fonts,null);
    assert.equal(report.full_offline_build_certified,false);
    assert.equal(report.files.filter(f=>!f.present).length,9);
  } finally {rmSync(temp,{recursive:true,force:true});}
});

test('Phase353: one forged font cannot pass offline status',()=>{
  const temp=mkdtempSync(join(tmpdir(),'phase353-invalid-font-'));
  try {
    mkdirSync(join(temp,'src'),{recursive:true});
    mkdirSync(join(temp,'public/assets/fonts'),{recursive:true});
    writeFileSync(join(temp,'src/index.css'),read('src/index.css'));
    writeFileSync(join(temp,'public/assets/fonts/Sumana-Bold.ttf'),Buffer.from('placeholder'));
    const report=checkOfflineFontPackage(temp);
    assert.equal(report.status,'SOURCE_ONLY');
    assert.equal(report.present_fonts,1);
    assert.ok(report.validation_errors.some(s=>s.includes('Sumana-Bold.ttf')));
  } finally {rmSync(temp,{recursive:true,force:true});}
});

test('Phase353: strict audit exits nonzero on a clean source',()=>{
  const temp=mkdtempSync(join(tmpdir(),'phase353-strict-'));
  try {
    mkdirSync(join(temp,'src'),{recursive:true});
    writeFileSync(join(temp,'src/index.css'),read('src/index.css'));
    const script=join(sourceRoot,'scripts/check-phase353-offline-font-package.mjs');
    const p=spawnSync(process.execPath,[script,'--root',temp,'--strict','--json'],{encoding:'utf8'});
    assert.equal(p.status,1,p.stderr);
    const report=JSON.parse(p.stdout);
    assert.equal(report.present_fonts,0);
    assert.equal(report.status,'SOURCE_ONLY');
  } finally {rmSync(temp,{recursive:true,force:true});}
});

test('Phase353: offline batch refuses network-dependent npm/font prep',()=>{
  const bat=read('BUILD_JGB_WEB_PHASE353_OFFLINE_WINDOWS.cmd');
  for(const fragment of ['set "npm_config_offline=true"','npm run prepare:fonts -- --offline','npm ci --offline --include=dev',
    'check-phase353-offline-font-package.mjs --strict','npm run verify:fonts:all','npm run lint','npm run build',
    'npm run android:sync','npm run test:release-artifacts','npm test'])
    assert.ok(bat.includes(fragment),`Missing: ${fragment}`);
  const order=['npm ci --offline --include=dev','npm run lint','npm run build','npm run android:sync','npm run test:release-artifacts','npm test'];
  let last=-1;
  for(const phrase of order) {
    const i=bat.indexOf(phrase);
    assert.ok(i>last,`${phrase} is missing or out of order`);
    last=i;
  }
  assert.match(bat,/if errorlevel 1 goto :failed/);
});
