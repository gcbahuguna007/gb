/** Fail release after Capacitor sync if any of the 9 local fonts are absent
 * or the Android WebView asset differs byte-for-byte from the web asset. */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONT_ASSETS } from './verify-phase285-fonts.mjs';
import { FONT_GROUPS } from './install-phase290-user-fonts.mjs';
import { verifyCompleteFonts } from './verify-phase294-complete-fonts.mjs';

const ROOT=fileURLToPath(new URL('..',import.meta.url));
const FONT_PATHS=[...FONT_ASSETS,...Object.values(FONT_GROUPS).flatMap(spec=>spec.files.map(name=>'public/assets/fonts/'+name))];
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');

export function verifyAndroidFontCopy(root=ROOT) {
  const check=verifyCompleteFonts(root),errors=[...check.problems];
  for(const sourcePath of FONT_PATHS) {
    const syncPath=sourcePath.replace(/^public\//,'android/app/src/main/assets/public/');
    try {
      const original=readFileSync(resolve(root,sourcePath));
      const copied=readFileSync(resolve(root,syncPath));
      if(original.length!==copied.length || sha256(original)!==sha256(copied)) errors.push(`${syncPath}: does not match source asset`);
    } catch { errors.push(`${syncPath}: missing/unreadable after Android sync`); }
  }
  return {ok:errors.length===0,expected:9,errors};
}
if(process.argv[1] && resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url))) {
  const result=verifyAndroidFontCopy();
  if(!result.ok) { console.error('Phase294 Android font sync BLOCKED:');result.errors.forEach(s=>console.error(' - '+s));process.exitCode=1; }
  else console.log('Phase294 Android fonts: exact 9/9 web-to-Android asset copies verified.');
}
