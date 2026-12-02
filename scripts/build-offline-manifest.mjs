import { readdir, readFile, writeFile, unlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';
async function filesAt(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  // Vite may atomically rename hidden temporary output files. They are not
  // distributable assets and must not enter the offline precache manifest.
  const nested = await Promise.all(entries.filter(entry=>!entry.name.startsWith('.')).map(entry => {
    const path = directory + '/' + entry.name;
    return entry.isDirectory() ? filesAt(path) : [path];
  }));
  return nested.flat();
}
// Rolldown can finish its CLI before every filesystem write settles. Wait for
// a stable asset inventory so an orphaned main bundle is never bundled into
// the APK or service-worker cache. This only touches generated dist assets.
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let previousInventory='';
let stableSnapshots=0;
for(let attempt=0;attempt<16;attempt++){
  await pause(250);
  const current=(await readdir('dist/assets')).sort().join('\n');
  stableSnapshots=current===previousInventory?stableSnapshots+1:0;
  previousInventory=current;
  if(stableSnapshots>=3)break;
}
const indexHtml=await readFile('dist/index.html','utf8');
const activeIndexJs=[...indexHtml.matchAll(/\b(?:src|href)="\/assets\/(index-[\w-]+\.js)"/g)].map(match=>match[1]);
if(activeIndexJs.length!==1)throw new Error('Expected exactly one HTML entry bundle');
const removeOrphanMainBundles=async()=>{
  for(const name of await readdir('dist/assets')){
    if(/^index-[\w-]+\.js$/.test(name)&&name!==activeIndexJs[0]){
      await unlink('dist/assets/'+name);
    }
  }
};
await removeOrphanMainBundles();
await pause(600);
await removeOrphanMainBundles();
if((await readdir('dist/assets')).filter(name=>/^index-[\w-]+\.js$/.test(name)).length!==1){
  throw new Error('A stale main asset remained after the offline-bundle cleanup');
}
// Build tools can leave other older hashed JS/CSS chunks in dist when the
// output directory has existed for several builds. Determine the actual
// dependency closure from EVERY app HTML entry, static and dynamic imports,
// CSS references, and worker URL literals. Only remove generated files that
// no current entry or reachable chunk references; user assets are untouched.
const generated=(await readdir('dist/assets')).filter(filename=>
  /^.+-[A-Za-z0-9_-]{8}\.(?:js|css)$/.test(filename));
const htmlFiles=(await filesAt('dist')).filter(path=>path.endsWith('.html'));
const htmlSource=(await Promise.all(htmlFiles.map(path=>readFile(path,'utf8')))).join('\n');
const required=new Set(generated.filter(filename=>htmlSource.includes(filename)));
if(!required.has(activeIndexJs[0]))throw new Error('Current HTML bundle is not reachable');
const pending=[...required];
while(pending.length){
  const chunk=pending.pop();
  const contents=await readFile(`dist/assets/${chunk}`,'utf8');
  for(const filename of generated){
    if(!required.has(filename)&&contents.includes(filename)){
      required.add(filename);pending.push(filename);
    }
  }
}
const stale=generated.filter(filename=>!required.has(filename));
for(const filename of stale)await unlink(`dist/assets/${filename}`);
if(stale.length)process.stdout.write(`Generated offline build: removed ${stale.length} unreferenced old JS/CSS chunks; ${required.size} required bundles kept.\n`);
const files = (await filesAt('dist')).filter(path => !path.endsWith('/sw.js')).sort();
const hash = createHash('sha256');
for (const file of files) hash.update(await readFile(file));
const source = await readFile('public/sw.js', 'utf8');
await writeFile('dist/sw.js', source
  .replace('__BUILD_ID__', hash.digest('hex').slice(0, 16))
  .replace('/* PRECACHE_FILES */ []', JSON.stringify(files.map(file => '/' + file.slice(5)))));
