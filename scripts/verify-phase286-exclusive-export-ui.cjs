/** Release gate: Kundli/Milan PDF/AI actions belong in their approved overflow;
 * two separate expert report workflows retain their own explicit report menus.
 * Run after npm ci. Use the pinned legacy compiler API for AST inspection;
 * TypeScript 7's main entry point no longer exposes this API.
 * Intentionally ignores non-PDF exports such as CSV, JSON and ordinary clipboard.
 */
const fs = require('node:fs');
const path = require('node:path');
// Prefer the lockfile-pinned compiler API. TypeScript 7's default `typescript`
// entry point does not expose the AST inspection API used by this security gate.
// A compatible, locally installed TS 5.8/5.9 compiler is also sufficient for
// source-only diagnostics when the alias was not installed. Never silently pass
// if neither compiler offers the required API; never accept TS 7 as fallback.
function isCompatibleCompilerApi(candidate) {
  if (!candidate) return false;
  const version = String(candidate.versionMajorMinor || candidate.version || '');
  return /^5\.(8|9)(?:\.|$)/.test(version)
    && typeof candidate.createSourceFile === 'function'
    && typeof candidate.isJsxElement === 'function'
    && typeof candidate.isJsxAttribute === 'function'
    && typeof candidate.isStringLiteral === 'function'
    && typeof candidate.forEachChild === 'function'
    && candidate.ScriptTarget?.Latest !== undefined
    && candidate.ScriptKind?.TSX !== undefined;
}
function loadCompilerApi() {
  let preferred;
  try { preferred = require('typescript-compiler-api'); } catch { /* optional fallback */ }
  if (isCompatibleCompilerApi(preferred)) return preferred;

  let installed;
  try { installed = require('typescript'); } catch { /* npm ci may not have run */ }
  if (isCompatibleCompilerApi(installed)) {
    console.warn(`Exclusive export gate: using compatible local TypeScript ${installed.version} AST API; install the pinned typescript-compiler-api for reproducible release builds.`);
    return installed;
  }
  console.error('Exclusive export gate: compatible TypeScript compiler API नहीं मिला (5.8/5.9 आवश्यक)। Node 24.12.0+ पर npm ci चलाएँ; TypeScript 7 का मुख्य API मान्य नहीं है।');
  process.exit(1);
}
const ts = loadCompilerApi();
const repo = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(repo,'src/App.tsx'),'utf8');
const menu = fs.readFileSync(path.join(repo,'src/components/ScreenExportMenu.tsx'),'utf8');
const check = /\bpdf\b|पी\.?डी\.?एफ|AI\s*(?:कॉपी|copy)|ए\.?आई\s*कॉपी/iu;
const violations = [];
// These are independent source-evidence/house-survey reports, NOT alternate
// Kundli/Milan PDF or AI Copy entry points. The exact file, control and enclosing
// details menu must all match; generic approved-export attributes are not enough.
const SPECIALIST_REPORT_MENUS = Object.freeze({
  'src/components/SutraOneClick3503Panel.tsx': {
    control: 'phase306-sutra-evidence-pdf', menu: 'phase306-sutra-export-menu',
  },
  'src/components/VastuHouseSurveyView.tsx': {
    control: 'vastu-survey-report-print', menu: 'vastu-survey-report-menu',
  },
});
const permittedCounts = new Map();
function attr(node, name, ast) {
  const prop = node.attributes.properties.find(p =>
    ts.isJsxAttribute(p) && p.name.getText(ast) === name);
  return prop && ts.isStringLiteral(prop.initializer) ? prop.initializer.text : null;
}
function isApprovedSpecialistControl(node, rel, ast) {
  const approved = SPECIALIST_REPORT_MENUS[rel];
  if (!approved || attr(node.openingElement, 'data-testid', ast) !== approved.control) return false;
  let parent = node.parent;
  while (parent) {
    if (ts.isJsxElement(parent) && parent.openingElement.tagName.getText(ast) === 'details'
      && attr(parent.openingElement, 'data-approved-export-menu', ast) === 'true'
      && attr(parent.openingElement, 'data-testid', ast) === approved.menu) {
      const key = `${rel}:${approved.control}`;
      permittedCounts.set(key, (permittedCounts.get(key) ?? 0) + 1);
      return permittedCounts.get(key) === 1;
    }
    parent = parent.parent;
  }
  return false;
}
let files = 0;
let controls = 0;
function walk(dir) {
  for (const entry of fs.readdirSync(dir,{withFileTypes:true})) {
    if(entry.isDirectory()) { if(entry.name !== 'tests') walk(path.join(dir,entry.name)); continue; }
    if(!entry.name.endsWith('.tsx')) continue;
    const full = path.join(dir,entry.name);
    const rel = path.relative(repo,full).split(path.sep).join('/');
    const source = fs.readFileSync(full,'utf8');
    const ast = ts.createSourceFile(rel,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
    files++;
    for(const problem of ast.parseDiagnostics) violations.push(`${rel}: JSX parse error ${problem.messageText}`);
    function visit(node) {
      if(ts.isJsxElement(node)) {
        const tag = node.openingElement.tagName.getText(ast).toLowerCase();
        if(tag==='button'||tag==='a') {
          controls++;
          const attrs = node.openingElement.attributes.getText(ast);
          const labelAttrs = [...attrs.matchAll(/(?:aria-label|title)=["']([^"']+)/g)].map(x=>x[1]).join(' ');
          const label = node.children.map(x=>x.getText(ast)).join(' ').replace(/<[^>]*>/gs,' ').replace(/\s+/g,' ');
          if(check.test(label+' '+labelAttrs) && rel!=='src/components/ScreenExportMenu.tsx'
            && !(tag === 'button' && isApprovedSpecialistControl(node, rel, ast))) {
            violations.push(`${rel}:${ast.getLineAndCharacterOfPosition(node.getStart(ast)).line+1}: unauthorized ${tag} (${(label+' '+labelAttrs).trim().slice(0,100)})`);
          }
        }
      }
      ts.forEachChild(node,visit);
    }
    visit(ast);
  }
}
walk(path.join(repo,'src'));
if(!/allowsChartExportMenu\(currentScreen\)/.test(app)) violations.push('src/App.tsx: chart-only menu gate absent');
if(!/data-approved-export-menu="true"/.test(menu)) violations.push('ScreenExportMenu: approved menu attribute absent');
if(!/screen === 'kundli'/.test(menu) || !/screen="matching"/.test(fs.readFileSync(path.join(repo,'src/components/KundliMatchmakingView.tsx'),'utf8'))) violations.push('ScreenExportMenu: screen wiring absent');
for(const p of ['src/engine/numerologyResearch.ts']) {
  const source = fs.readFileSync(path.join(repo,p),'utf8');
  if(/<button[^>]*onclick=["']window\.print\(\)/iu.test(source)) violations.push(`${p}: hidden raw-HTML PDF button`);
}
if(violations.length) {
 console.error('Exclusive PDF/AI menu policy failed:\n'+violations.join('\n'));
 process.exitCode=1;
} else {
 console.log(`PASS: ${files} TSX files, ${controls} link/button nodes scanned; Kundli/Milan 3-dot export plus 2 vetted specialist report menus are approved.`);
}
