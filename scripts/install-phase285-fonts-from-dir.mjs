/** Install user-obtained licensed Noto font assets without bundling font binaries in source. */
import { copyFileSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { FONT_ASSETS, checkFontAsset, verifyFonts } from './verify-phase285-fonts.mjs';

const sourceDir = process.argv[2];
if (!sourceDir || sourceDir.startsWith('-')) {
  console.error('उपयोग: npm run install:fonts -- /path/to/your/fonts-directory');
  process.exit(1);
}
const root = process.cwd();
// Validate all sources before copying anything to the project.
for (const target of FONT_ASSETS) {
  const error = checkFontAsset(sourceDir, basename(target));
  if (error) {
    console.error(`स्रोत फ़ॉन्ट गलत/अनुपस्थित: ${error}`);
    process.exit(1);
  }
}
for (const target of FONT_ASSETS) {
  const source = resolve(sourceDir, basename(target));
  const destination = resolve(root, target);
  mkdirSync(dirname(destination), { recursive: true });
  const temporary = `${destination}.phase285-tmp`;
  copyFileSync(source, temporary);
  if (statSync(temporary).size < 1000) {
    rmSync(temporary, { force: true });
    throw new Error('अधूरी फ़ॉन्ट फ़ाइल');
  }
  renameSync(temporary, destination);
  console.log(`${target}: कॉपी हुआ`);
}
const issues = verifyFonts(root);
if (issues.length) { console.error(issues.join('\n')); process.exit(1); }
console.log('तीनों फ़ॉन्ट तैयार हैं; इन्हें ZIP में शामिल करने से पहले लाइसेंस तथा वितरण नीति की जाँच करें।');
