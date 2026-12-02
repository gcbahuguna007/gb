import { readFileSync, existsSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve, relative, join } from 'node:path';
import { createHash } from 'node:crypto';

const root = resolve(import.meta.dirname || new URL('..', import.meta.url).pathname, '..');
const src = join(root, 'src');
const components = join(src, 'components');
const obsolete = ['LocationSelectorModal.tsx', 'BirthFormProgress.tsx'];
function allFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? allFiles(join(dir, e.name)) : [join(dir, e.name)]);
}
const production = allFiles(src).filter(p => /\.(ts|tsx|mjs)$/.test(p) && !p.includes('/tests/'));
const componentsList = readdirSync(components).filter(x => x.endsWith('.tsx'));
const prodTexts = production.map(p => [p, readFileSync(p, 'utf8')]);
const unreferenced = componentsList.filter(name => {
  const stem = name.slice(0, -4);
  return !prodTexts.some(([p, text]) => !p.endsWith('/' + name) && (text.includes(`/${stem}.tsx`) || text.includes(`<${stem}`) || text.includes(`{ ${stem}`)));
});
const hashes = new Map();
for (const file of production) {
  const sum = createHash('sha256').update(readFileSync(file)).digest('hex');
  hashes.set(sum, [...(hashes.get(sum) || []), relative(root, file)]);
}
const exactDuplicateModules = [...hashes.values()].filter(x => x.length > 1);
const retiredStillPresent = obsolete.filter(x => existsSync(join(components,x)));
const obsoleteProductionImports = prodTexts.filter(([,s]) => /(?:from\s*['"][^'"]*(?:LocationSelectorModal|BirthFormProgress)|import\(['"][^'"]*(?:LocationSelectorModal|BirthFormProgress))/.test(s)).map(([p]) => relative(root,p));
const expectedActiveScreens = ['HomePageHub.tsx','KundliManagerView.tsx','KundliMatchmakingView.tsx','DailyPanchangView.tsx','PrashnaViewer.tsx','SankalpViewer.tsx','BTRViewer.tsx','ShubhMuhuratViewer.tsx'];
const activePickerScreens = expectedActiveScreens.filter(s => readFileSync(join(components,s),'utf8').includes('SmartBirthplaceSearch'));
const tools = readFileSync(join(components,'ToolsView.tsx'),'utf8');
const toolIds = [...tools.matchAll(/\{ id: '(tools-[^']+)', title:/g)].map(m=>m[1]);
const uniqueToolIds = toolIds.length === new Set(toolIds).size;
const result = {
  checkedAt: new Date().toISOString(),
  productionSourceFiles: production.length,
  activeComponentCount: componentsList.length,
  removedObsoleteComponents: obsolete,
  retiredStillPresent,
  obsoleteProductionImports,
  unreferencedActiveComponents: unreferenced,
  exactDuplicateProductionModuleGroups: exactDuplicateModules,
  activeUnifiedPickerScreens: activePickerScreens,
  uniqueToolIds,
  toolCount: toolIds.length,
  note: 'Bottom navigation and Home shortcuts intentionally share routes, not duplicate implementation. Android density/night drawable resources are not code modules.'
};
if (process.argv.includes('--json')) console.log(JSON.stringify(result,null,2));
else console.log(`Phase467 module audit: ${production.length} source files, ${componentsList.length} active components, ${obsolete.length} obsolete components removed, ${exactDuplicateModules.length} exact duplicate code groups, ${unreferenced.length} orphan components, ${activePickerScreens.length} live picker consumers`);
if (retiredStillPresent.length || obsoleteProductionImports.length || unreferenced.length || exactDuplicateModules.length || activePickerScreens.length !== expectedActiveScreens.length || !uniqueToolIds || toolIds.length!==5) process.exitCode=1;
