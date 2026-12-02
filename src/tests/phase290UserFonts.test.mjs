import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { deflateRawSync } from 'node:zlib';
import { DEFAULT_APPEARANCE, applyAppearance, loadAppearance, saveAppearance } from '../engine/appearancePreferences.ts';
import { FONT_GROUPS, getFontFamily, readSelectedZip } from '../../scripts/install-phase290-user-fonts.mjs';
const source = p => readFileSync(p,'utf8');

function crc32(buf) {
  let crc=0xFFFFFFFF;
  for (const v of buf) { crc ^= v; for(let i=0;i<8;i++) crc=(crc>>>1) ^ ((crc&1) ? 0xEDB88320 : 0); }
  return (crc^0xFFFFFFFF)>>>0;
}
// Minimal standards-conformant ZIP fixture, no actual font binary embedded in tests.
function createZip(name,content) {
  const filename=Buffer.from(name), bytes=Buffer.from(content), compressed=deflateRawSync(bytes);
  const local=Buffer.alloc(30),central=Buffer.alloc(46),end=Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt16LE(8,8);
  local.writeUInt32LE(crc32(bytes),14);local.writeUInt32LE(compressed.length,18);local.writeUInt32LE(bytes.length,22);local.writeUInt16LE(filename.length,26);
  const offset=local.length+filename.length+compressed.length;
  central.writeUInt32LE(0x02014b50);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(8,10);
  central.writeUInt32LE(crc32(bytes),16);central.writeUInt32LE(compressed.length,20);central.writeUInt32LE(bytes.length,24);central.writeUInt16LE(filename.length,28);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);
  end.writeUInt32LE(central.length+filename.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([local,filename,compressed,central,filename,end]);
}

test('Phase290: both new offline font families have correct local CSS declarations, weights and Noto fallback',()=>{
  const css=source('src/index.css');
  for(const name of [...FONT_GROUPS.vesper.files,...FONT_GROUPS.sumana.files]) assert.ok(css.includes(`/assets/fonts/${name}`),name);
  for(const family of ['JGB Vesper Libre','JGB Sumana']) assert.ok(css.includes(`font-family: '${family}'`));
  assert.match(css,/kundli-document-page.*font-devanagari/s);
  assert.match(css,/font-family: 'Jyotish Bilingual', 'Noto Sans Devanagari'/);
  assert.match(source('src/engine/appearancePreferences.ts'), /DEFAULT_APPEARANCE.*font: 'noto'/);
});

test('Phase290: basic and advanced Settings expose matching Vesper Libre and Sumana controls',()=>{
  for(const path of ['src/components/MainSettingsAppearance.tsx','src/components/AppCustomizationStudio.tsx']) {
    const code=source(path);
    assert.match(code,/<option value="vesper">Vesper Libre/);
    assert.match(code,/<option value="sumana">Sumana/);
  }
  assert.match(source('src/components/MainSettingsAppearance.tsx'),/उपलब्ध न होने पर Noto/);
});

test('Phase290: theme choices persist and render with separate offline fallback stacks',()=>{
  const previous={document:globalThis.document,window:globalThis.window,localStorage:globalThis.localStorage};
  const state=new Map(),vars=new Map(),dataset={};
  globalThis.document={documentElement:{style:{setProperty:(k,v)=>vars.set(k,v)},dataset}};
  globalThis.window={dispatchEvent:()=>true};
  globalThis.localStorage={getItem:k=>state.get(k)??null,setItem:(k,v)=>state.set(k,v)};
  try {
    for(const font of ['vesper','sumana','noto']) {
      saveAppearance({...DEFAULT_APPEARANCE,font});
      assert.equal(loadAppearance().font,font);
      const css=vars.get('--font-devanagari');
      if(font==='vesper') assert.match(css,/JGB Vesper Libre.*Jyotish Bilingual/);
      if(font==='sumana') assert.match(css,/JGB Sumana.*Jyotish Bilingual/);
    }
    applyAppearance({...DEFAULT_APPEARANCE,font:'invalid'});
    assert.match(vars.get('--font-devanagari'),/Jyotish Bilingual/);
  } finally { Object.assign(globalThis,previous); }
});

test('Phase290: standalone ZIP reader validates sizes, compression, CRC and intended entry names',()=>{
  const temp=mkdtempSync(join(tmpdir(),'phase290-zip-test-'));
  try {
    const path=join(temp,'fixture.zip'),z=createZip('OFL.txt','SIL OPEN FONT LICENSE Version 1.1');
    writeFileSync(path,z);
    assert.equal(readSelectedZip(path,['OFL.txt']).get('OFL.txt').toString('utf8'),'SIL OPEN FONT LICENSE Version 1.1');
    assert.throws(()=>readSelectedZip(path,['VesperLibre-Regular.ttf']),/नहीं मिला/);
    const corrupted=Buffer.from(z);corrupted[40]^=255;writeFileSync(path,corrupted);
    assert.throws(()=>readSelectedZip(path,['OFL.txt']),/CRC|mismatch|invalid/i);
  } finally { rmSync(temp,{recursive:true,force:true}); }
});

test('Phase290: installer refuses incomplete or mislabeled fonts and preserves secure family verification',()=>{
  assert.throws(()=>getFontFamily(Buffer.from('not-a-font')),/फ़ॉन्ट अधूरा/);
  assert.match(source('scripts/install-phase290-user-fonts.mjs'),/validateFontBuffer/);
  assert.match(source('scripts/install-phase290-user-fonts.mjs'),/getFontFamily\(bytes\)/);
  assert.match(source('scripts/install-phase290-user-fonts.mjs'),/CRC\/length mismatch/);
  assert.match(source('PHASE290_OPTIONAL_USER_FONTS_HI.md'),/स्रोत ZIP में फ़ॉन्ट बाइनरी शामिल नहीं हैं/);
});
