/** Phase294: strict offline font release gate. The nine real font assets must exist
 * and must match their expected families and static weight classes. This script
 * reads local assets only and never silently substitutes a platform font.
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONT_ASSETS, verifyFonts, validateFontBuffer } from './verify-phase285-fonts.mjs';
import { FONT_GROUPS, getFontFamily } from './install-phase290-user-fonts.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const EXPECTED_WEIGHTS = Object.freeze({
  'VesperLibre-Regular.ttf':400,
  'VesperLibre-Medium.ttf':500,
  'VesperLibre-Bold.ttf':700,
  'VesperLibre-Heavy.ttf':900,
  'Sumana-Regular.ttf':400,
  'Sumana-Bold.ttf':700,
});

export function getSfntWeightClass(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 12) throw new Error('SFNT header unavailable');
  const numberOfTables = bytes.readUInt16BE(4);
  if (numberOfTables < 5 || numberOfTables > 200 || 12 + 16*numberOfTables > bytes.length)
    throw new Error('Invalid SFNT table count');
  for (let i=0; i<numberOfTables; i++) {
    const p=12+16*i;
    if (bytes.toString('ascii',p,p+4)!=='OS/2') continue;
    const offset=bytes.readUInt32BE(p+8), length=bytes.readUInt32BE(p+12);
    if (length < 8 || offset > bytes.length || offset+length > bytes.length) throw new Error('Invalid OS/2 table bounds');
    return bytes.readUInt16BE(offset+4);
  }
  throw new Error('OS/2 table missing');
}

export function verifyCompleteFonts(root=ROOT) {
  const problems = verifyFonts(root);
  const files=[];
  for (const spec of Object.values(FONT_GROUPS)) {
    for (const name of spec.files) {
      const path=resolve(root,'public/assets/fonts',name);
      try {
        const bytes=readFileSync(path);
        const error=validateFontBuffer(name,bytes);
        if (error) { problems.push(error); continue; }
        const family=getFontFamily(bytes);
        if (family!==spec.family) { problems.push(`${name}: family mismatch (${family})`); continue; }
        const weight=getSfntWeightClass(bytes);
        if (weight!==EXPECTED_WEIGHTS[name]) { problems.push(`${name}: wrong weight ${weight} vs ${EXPECTED_WEIGHTS[name]}`); continue; }
        files.push({name,bytes:bytes.length,weight});
      } catch (error) { problems.push(`${name}: ${error.message}`); }
    }
  }
  for (const family of ['Vesper-Libre','Sumana']) {
    const licensePath=resolve(root,'public/assets/fonts',`OFL-${family}.txt`);
    try {
      if (!readFileSync(licensePath,'utf8').includes('SIL OPEN FONT LICENSE'))
        problems.push(`OFL-${family}.txt: invalid license`);
    } catch { problems.push(`OFL-${family}.txt: license missing`); }
  }
  for (const path of FONT_ASSETS) {
    if (existsSync(resolve(root,path))) files.push({name:path,bytes:readFileSync(resolve(root,path)).length});
  }
  const css=readFileSync(resolve(root,'src/index.css'),'utf8');
  for (const spec of Object.values(FONT_GROUPS)) for (const name of spec.files) {
    if (!css.includes(`/assets/fonts/${name}`)) problems.push(`${name}: CSS mapping missing`);
  }
  for (const name of FONT_ASSETS) {
    if (!css.includes('/assets/fonts/'+name.split('/').at(-1)) && !name.endsWith('.ttf'))
      problems.push(`${name}: Noto CSS mapping missing`);
  }
  return {ok:problems.length===0, expected:9, validated:files.length, problems, files};
}

if (process.argv[1] && resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url))) {
  const result=verifyCompleteFonts();
  if (!result.ok) {
    console.error(`Phase294 fonts: ${result.validated}/${result.expected} present; release BLOCKED.`);
    for (const p of result.problems) console.error(' - '+p);
    process.exitCode=1;
  } else console.log(`Phase294 font release gate: ${result.validated}/${result.expected} valid offline assets, 3 families.`);
}
