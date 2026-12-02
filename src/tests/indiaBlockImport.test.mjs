import assert from 'node:assert/strict';
import {parseLgdBlockCsv,searchBlocks} from '../engine/indiaBlockImport.ts';
const csv='State Code,State Name English,District Code,District Name English,Block Code,Block Name English\n03,Punjab,37,Jalandhar,101,Nakodar\n03,Punjab,38,Kapurthala,101,Nakodar\n03,Punjab,37,Jalandhar,101,Nakodar\n';
const rows=parseLgdBlockCsv(csv);assert.equal(rows.length,2);assert.equal(searchBlocks(rows,'nakodar').length,2);assert.equal(searchBlocks(rows,'kapurthala').length,1);assert.equal(searchBlocks(rows,'x').length,0);
assert.throws(()=>parseLgdBlockCsv('Block Code,Name\n1,Test'),/कॉलम/);assert.throws(()=>parseLgdBlockCsv(''),/खाली/);assert.throws(()=>parseLgdBlockCsv('State Code,State Name English,District Code,District Name English,Block Code,Block Name English\n03,Punjab,37,Jalandhar,abc,Nakodar'),/मान्य/);
console.log('PASS: LGD block CSV validation, parent-aware deduplication, search (7 assertions)');
