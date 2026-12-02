/** Phase 80: conservative static audit for visible controls with missing handlers.
 * The repo ships the TypeScript 7 native compiler, not the legacy JS AST API.
 */
import {readdir, readFile} from 'node:fs/promises';
import {join, relative} from 'node:path';

const COMPONENTS = 'src/components';
const entries = [];

function openingTags(source) {
  const results = [];
  const starts = /<(button|a)\b/g;
  let match;
  while((match = starts.exec(source))) {
    let curly = 0;
    let quoted = '';
    let escape = false;
    let end = match.index;
    for (; end < source.length; end++) {
      const ch = source[end];
      if (quoted) {
        if (escape) escape = false;
        else if (ch === '\\') escape = true;
        else if (ch === quoted) quoted = '';
      } else if (ch === "'" || ch === '"' || ch === '`') quoted = ch;
      else if (ch === '{') curly++;
      else if (ch === '}') curly--;
      else if (ch === '>' && curly === 0) break;
    }
    if (end < source.length) results.push({name:match[1],start:match.index,tag:source.slice(match.index,end+1)});
  }
  return results;
}

async function visit(dir) {
  for (const entry of await readdir(dir, {withFileTypes:true})) {
    const file = join(dir,entry.name);
    if(entry.isDirectory()) await visit(file);
    else if(file.endsWith('.tsx')) {
      const source = await readFile(file,'utf8');
      for (const {name,start,tag} of openingTags(source)) {
        const testId = tag.match(/\bdata-testid\s*=\s*['"]([^'"]+)['"]/)?.[1] || '';
        const line = source.slice(0,start).split('\n').length;
        if(name === 'button') {
          if(!/\bonClick\s*=/.test(tag) && !/\btype\s*=\s*['"]submit['"]/.test(tag)) {
            entries.push({file:relative('.',file),line,testId,reason:'button without onClick or submit'});
          }
        } else if(/\bhref\s*=\s*['"]#['"]/.test(tag) && !/\bonClick\s*=/.test(tag)) {
          entries.push({file:relative('.',file),line,testId,reason:'inert # link'});
        }
      }
    }
  }
}
await visit(COMPONENTS);
process.stdout.write(JSON.stringify({suspicious:entries.length,entries},null,2)+'\n');
