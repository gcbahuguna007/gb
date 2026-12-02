/** Verify all optional offline UI fonts after local installation. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONT_GROUPS, getFontFamily } from './install-phase290-user-fonts.mjs';
import { validateFontBuffer } from './verify-phase285-fonts.mjs';

export function verifyUserFonts(root=process.cwd()) {
  const problems=[];
  for(const spec of Object.values(FONT_GROUPS)) {
    for(const name of spec.files) {
      const file=resolve(root,'public/assets/fonts',name);
      try {
        const bytes=readFileSync(file),issue=validateFontBuffer(name,bytes);
        if(issue) problems.push(issue);
        else if(getFontFamily(bytes)!==spec.family) problems.push(`${name}: font family mismatch`);
      } catch { problems.push(`${name}: फ़ॉन्ट उपलब्ध नहीं / अमान्य`); }
    }
  }
  return problems;
}

if(process.argv[1] && resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url))) {
  const missing=verifyUserFonts();
  if(missing.length) {
    console.error('Phase290 offline fonts उपलब्ध नहीं या अमान्य:');
    for(const issue of missing) console.error(' - '+issue);
    console.error('अपने मूल vesper-libre.zip और sumana.zip से npm run install:user-fonts चलाएँ।');
    process.exitCode=1;
  } else console.log('Phase290 optional UI fonts 6/6 सत्यापित।');
}
