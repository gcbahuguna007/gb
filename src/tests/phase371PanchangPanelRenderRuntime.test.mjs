import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// Exercise the actual TSX component tree with a tiny deterministic React hook renderer.
// This does not require a browser or the application's npm dependencies.
const require = createRequire(import.meta.url);
let ts;
for (const path of [process.env.JGB_TS_COMPILER_PATH,'typescript'].filter(Boolean)) {
  try { const candidate = require(path); if (/^5\./.test(candidate.version)) {ts=candidate;break;} } catch {}
}
if (!ts) throw new Error('TypeScript 5.x compiler required for the TSX rendering regression');
const code = ts.transpileModule(readFileSync(new URL('../components/KundliPanchangVivaranPanel.tsx',import.meta.url),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}
}).outputText;
const fields = (prefix, count) => Array.from({length:count},(_,i)=>({
  key: `${prefix}${i}`,labelHindi:`लेबल ${prefix}${i}`,displayValue:`मूल्य ${prefix}${i}`
}));
const nakshatraKeys = ['nakshatra','charana','namaAkshara','janmaRashi','rashiSwami','varna','vashya','varga','yoni','gana','nadi'];
const report = {
  section1JanmaPanchang:{titleHindi:'जन्म पंचांग', fields:fields('panchang',23)},
  section2PlaceAndFamily:{titleHindi:'स्थान व परिवार',fields:fields('family',7)},
  section3NakshatraAstrology:{titleHindi:'नक्षत्र व अवकहड़ा',fields:nakshatraKeys.map(k=>({key:k,labelHindi:k,displayValue:`value:${k}`}))},
  section4Ghatachakra:{titleHindi:'घातचक्र',rows:[{key:'r1',basisHindi:'मास',ghataValueHindi:'कार्तिक'}]},
  section6AstronomicalCorrections:{titleHindi:'खगोलीय विवरण',fields:fields('astro',9)}
};
function createHarness(){
  const states=[];let stateIndex=0;
  const React={
    createElement:(type,props,...children)=>({type,props:{...props,children}}),
    useState:initial=>{
      const idx=stateIndex++;
      if(!(idx in states))states[idx]=initial;
      return [states[idx],value=>{states[idx]=typeof value==='function'?value(states[idx]):value;}];
    },
    useMemo:fn=>fn()
  };
  const componentExports={};
  const mockedTable = function BorderedTwoColumnTable() {};
  const mods={
    'react':{__esModule:true,default:React,...React},
    '../engine/kundliPanchangVivaranEngine.ts':{calculateKundliPanchangVivaran:()=>report},
    '../engine/calculationCache.ts':{getOrComputeDerived:(_,factory)=>factory()},
    './BorderedTwoColumnTable.tsx':{BorderedTwoColumnTable:mockedTable,cleanRepeatedDisplayText:value=>value},
    'lucide-react':{ScrollText:()=>null,Edit3:()=>null,Check:()=>null},
  };
  vm.runInNewContext(code,{exports:componentExports,require:name=>{
    if(!(name in mods)) throw Error(`Unexpected dependency: ${name}`);
    return mods[name];
  },console},{filename:'panchangPanel.phase371.cjs'});
  const props={birthCacheKey:'key',personName:'जातक',gender:'पुरुष',birthDate:'2001-02-03',birthTime:'12:05',
    selectedCity:{name:'Delhi'},ayanamsha:'Lahiri',parsedDate:new Date('2001-02-03T06:35:00Z'),chartData:{planets:[],ascendant:{},ayanamsha:0,julianDay:0}};
  return {render:()=>{stateIndex=0;return componentExports.KundliPanchangVivaranPanel(props);},tableType:mockedTable};
}
function nodes(tree,predicate,found=[]){
  if(tree === null || typeof tree!=='object')return found;
  if(Array.isArray(tree)){for(const child of tree)nodes(child,predicate,found);return found;}
  if(predicate(tree))found.push(tree);
  nodes(tree.props?.children,predicate,found);
  return found;
}
const byTestId=(root,id)=>nodes(root,node=>node.props?.['data-testid']===id);

test('Phase371 actual initial TSX render puts original 23 + moved 11 rows into one visible table',()=>{
  const h=createHarness(),tree=h.render();
  const tables=nodes(tree,node=>node.type===h.tableType);
  assert.equal(tables.length,1);
  assert.equal(tables[0].props.tableTestId,'pv-sec1-table');
  const rows=tables[0].props.rows;
  assert.equal(rows.length,34);
  assert.equal(rows[0].key,'panchang0');
  assert.deepEqual(Array.from(rows.slice(23),r=>r.key),nakshatraKeys);
  assert.deepEqual(Array.from(rows.slice(23),r=>r.testId),nakshatraKeys.map(k=>`pv-sec3-${k}`));
  assert.equal(byTestId(tree,'panchang-vivaran-section-1').length,1);
  assert.equal(byTestId(tree,'panchang-vivaran-kundli-chart').length,0);
});

test('Phase371 actual TSX render has four navigation tabs, and no removed Nakshatra tab',()=>{
  const h=createHarness(),tree=h.render();
  assert.deepEqual(nodes(tree,n=>typeof n.props?.['data-testid']==='string' && n.props['data-testid'].startsWith('pv-subtab-'))
    .map(n=>n.props['data-testid']),['pv-subtab-sec1','pv-subtab-sec2','pv-subtab-sec4','pv-subtab-sec6']);
  assert.equal(byTestId(tree,'pv-subtab-sec3').length,0);
  assert.equal(byTestId(tree,'panchang-vivaran-section-3').length,0);
});

test('Phase371 clicking other tabs hides merged details and returning shows the same 11 rows',()=>{
  const h=createHarness();let tree=h.render();
  byTestId(tree,'pv-subtab-sec2')[0].props.onClick();
  tree=h.render();
  assert.equal(byTestId(tree,'panchang-vivaran-section-2').length,1);
  assert.equal(byTestId(tree,'panchang-vivaran-section-1').length,0);
  byTestId(tree,'pv-subtab-sec4')[0].props.onClick();
  tree=h.render();
  assert.equal(byTestId(tree,'panchang-vivaran-section-4').length,1);
  byTestId(tree,'pv-subtab-sec1')[0].props.onClick();
  tree=h.render();
  const tables=nodes(tree,n=>n.type===h.tableType);
  assert.equal(tables.length,1);
  assert.equal(tables[0].props.rows.length,34);
  assert.equal(byTestId(tree,'panchang-vivaran-kundli-chart').length,0);
});
