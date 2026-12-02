import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeBhriguNandiNadi, normalizeLongitude } from '../engine/bhriguNandiNadiEngine.ts';
test('longitude normalization and rejection', () => {assert.equal(normalizeLongitude(-30),330); assert.equal(normalizeLongitude(360),0); assert.throws(()=>normalizeLongitude(NaN));});
test('same sign conjunction',()=>{const r=analyzeBhriguNandiNadi([{id:'A',longitude:0},{id:'B',longitude:29.99}]);assert.equal(r.relations[0].category,'युति');assert.equal(r.relations[0].weight,100);});
test('trine in both traditions',()=>{const p=[{id:'A',longitude:0},{id:'B',longitude:120}];assert.equal(analyzeBhriguNandiNadi(p).relations[0].weight,75);assert.equal(analyzeBhriguNandiNadi(p,'equal-trine').relations[0].weight,100);});
test('seventh, third and adjacent classifications',()=>{const p=[{id:'A',longitude:0},{id:'B',longitude:180},{id:'C',longitude:60},{id:'D',longitude:30}];const r=analyzeBhriguNandiNadi(p);assert.equal(r.relations.find(x=>x.first==='A'&&x.second==='B').weight,50);assert.equal(r.relations.find(x=>x.first==='A'&&x.second==='C').weight,25);assert.equal(r.relations.find(x=>x.first==='A'&&x.second==='D').weight,15);});
test('invalid and duplicate planets',()=>{assert.throws(()=>analyzeBhriguNandiNadi([]));assert.throws(()=>analyzeBhriguNandiNadi([{id:'A',longitude:1},{id:'A',longitude:2}]));assert.throws(()=>analyzeBhriguNandiNadi([{id:'A',longitude:Infinity}]));});
test('no input mutation',()=>{const p=Object.freeze([{id:'A',longitude:-1},{id:'B',longitude:100}].map(Object.freeze));analyzeBhriguNandiNadi(p);assert.equal(p[0].longitude,-1);});
