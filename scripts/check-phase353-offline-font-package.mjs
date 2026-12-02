/** Phase353: determine whether an extracted source tree has the nine real,
 * locally usable font assets. This never downloads or synthesizes fonts.
 * A passing font check does NOT certify an air-gapped npm/Android toolchain.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONT_ASSETS } from './verify-phase285-fonts.mjs';
import { FONT_GROUPS } from './install-phase290-user-fonts.mjs';
import { verifyCompleteFonts } from './verify-phase294-complete-fonts.mjs';

export const FONT_PATHS = Object.freeze([
  ...FONT_ASSETS,
  ...Object.values(FONT_GROUPS).flatMap(group => group.files.map(name => `public/assets/fonts/${name}`)),
]);

export function checkOfflineFontPackage(root) {
  const base = resolve(root);
  const entries = FONT_PATHS.map(path => ({path, present: existsSync(resolve(base,path))}));
  const validation = verifyCompleteFonts(base);
  const status = validation.ok && validation.validated === 9 ? 'FONT_READY' : 'SOURCE_ONLY';
  return {
    status,
    expected_fonts: 9,
    present_fonts: entries.filter(entry => entry.present).length,
    valid_fonts: validation.ok ? 9 : null, // do not conflate exists with verified
    files: entries,
    validation_errors: validation.problems,
    source_has_node_modules: existsSync(resolve(base,'node_modules')),
    source_has_dist: existsSync(resolve(base,'dist/index.html')),
    // A full offline build additionally needs prepopulated npm cache/lockfile,
    // Node 24.12+, plus Android SDK/Gradle caches for an Android build.
    full_offline_build_certified: false,
  };
}

function parseArgs(argv) {
  const opts = {root:fileURLToPath(new URL('..',import.meta.url)),json:false,strict:false};
  for(let i=0;i<argv.length;i++) {
    if(argv[i]==='--root') {
      if(!argv[i+1]) throw new Error('--root requires a directory');
      opts.root=resolve(argv[++i]);
    } else if(argv[i]==='--json') opts.json=true;
    else if(argv[i]==='--strict') opts.strict=true;
    else throw new Error(`Unknown argument: ${argv[i]}`);
  }
  return opts;
}

if(process.argv[1] && resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url))) {
  try {
    const opts=parseArgs(process.argv.slice(2));
    const report=checkOfflineFontPackage(opts.root);
    if(opts.json) console.log(JSON.stringify(report,null,2));
    else {
      console.log(`JGB offline font audit: ${report.present_fonts}/9 binaries present; status=${report.status}`);
      for(const item of report.files) console.log(` ${item.present?'PRESENT':'MISSING'} ${item.path}`);
      for(const problem of report.validation_errors) console.log(' INVALID '+problem);
      console.log('A source ZIP without these font binaries is NOT a complete offline package.');
      console.log('Offline npm build also requires locally cached npm dependencies; Android needs SDK/Gradle caches.');
    }
    if(opts.strict && report.status!=='FONT_READY') process.exitCode=1;
  } catch(error) {
    console.error('Offline font package audit FAILED: '+error.message);
    process.exitCode=2;
  }
}
