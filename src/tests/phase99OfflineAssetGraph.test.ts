import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readdirSync,readFileSync} from 'node:fs';

test('Phase99 offline cache and Android assets contain no leftover hashed JS/CSS chunk',(t)=>{
  const webDir='dist/assets';
  const apkDir='android/app/src/main/assets/public/assets';
  if ((!existsSync(webDir) || !existsSync(apkDir)) && process.env.JGB_REQUIRE_BUILD_ARTIFACTS !== '1') {
    t.skip('Requires npm run build && npm run android:sync; enforced by test:release-artifacts');
    return;
  }
  const files=readdirSync(webDir).sort();
  const candidates=files.filter(name=>/^.+-[A-Za-z0-9_-]{8}\.(?:js|css)$/.test(name));
  const html=readFileSync('dist/index.html','utf8');
  const reachable=new Set(candidates.filter(name=>html.includes(name)));
  const queue=[...reachable];
  while(queue.length){
    const source=readFileSync(`${webDir}/${queue.pop()!}`,'utf8');
    for(const name of candidates){
      if(!reachable.has(name)&&source.includes(name)){
        reachable.add(name);queue.push(name);
      }
    }
  }
  assert.equal(reachable.size,candidates.length,
    `Generated but unreferenced bundles: ${candidates.filter(name=>!reachable.has(name)).join(', ')}`);
  assert.equal(candidates.filter(name=>/^index-[\w-]+\.js$/.test(name)).length,1);
  assert.deepEqual(readdirSync(apkDir).sort(),files);
  assert.equal(readFileSync('android/app/src/main/assets/public/index.html','utf8'),html);
});
