/** Read-only dependency reachability audit. Never deletes files automatically. */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
function list(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? list(full) : [full];
  });
}

const files = [ ...list(path.join(root, 'src')), ...list(path.join(root, 'scripts')) ]
  .filter(file => /\.(tsx?|mjs|mts|jsx?)$/.test(file));
const all = new Set(files.map(file => path.resolve(file)));
const edges = new Map();

function resolve(from, specifier) {
  if (!specifier.startsWith('.')) return null;
  const stem = path.resolve(path.dirname(from), specifier);
  for (const file of [stem, `${stem}.ts`, `${stem}.tsx`, `${stem}.js`, `${stem}.mjs`, `${stem}.mts`,
    path.join(stem, 'index.ts'), path.join(stem, 'index.tsx')]) {
    if (all.has(file)) return file;
  }
  return null;
}

for (const file of files) {
  const sourceText = fs.readFileSync(file, 'utf8');
  const imports = new Set();
  // Import declarations, dynamic imports and worker URL literals are all
  // recognized. The output is deliberately conservative review guidance.
  for (const match of sourceText.matchAll(
    /(?:\bfrom\s*|\bimport\s*\(|\brequire\s*\(|\bimport\s*|\bnew\s+URL\s*\()\s*['"]([^'"]+)['"]/g
  )) {
    imports.add(match[1]);
  }
  edges.set(file, [...imports].map(name => resolve(file, name)).filter(Boolean));
}

function reachable(roots) {
  const seen = new Set();
  const visit = file => {
    if (!file || seen.has(file) || !all.has(file)) return;
    seen.add(file);
    for (const dependency of edges.get(file) || []) visit(dependency);
  };
  roots.forEach(visit);
  return seen;
}

const runtime = reachable([
  path.join(root, 'src/main.tsx'),
  path.join(root, 'src/engine/astrologyWorker.ts')
]);
const nonRuntime = reachable(files.filter(file =>
  file.includes(`${path.sep}src${path.sep}tests${path.sep}`) || file.includes(`${path.sep}scripts${path.sep}`)));
const candidates = files.filter(file => file.includes(`${path.sep}src${path.sep}`)
  && !file.includes(`${path.sep}src${path.sep}tests${path.sep}`)
  && !runtime.has(file));

for (const file of candidates.sort()) {
  const relative = path.relative(root, file);
  const kind = nonRuntime.has(file) ? 'test-or-script-only' : 'unreachable';
  // A candidate still requires a literal-text/reference and data-loss review.
  process.stdout.write(`${kind}\t${relative}\n`);
}
process.stderr.write(`Runtime modules: ${runtime.size}; review candidates: ${candidates.length}. No files deleted.\n`);
