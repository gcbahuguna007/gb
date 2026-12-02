import test from 'node:test';
import assert from 'node:assert/strict';
import { jupiterTwelveYearProgression, analyzeBNNTransits, bnnTimingWindow, bnnKaraka } from '../engine/bnnAdvancedEngine.ts';
test('progression 12-year cycle wraps exactly',()=>{assert.equal(jupiterTwelveYearProgression(0,0).sign,0);assert.equal(jupiterTwelveYearProgression(0,11).sign,11);assert.equal(jupiterTwelveYearProgression(0,12).sign,0);assert.equal(jupiterTwelveYearProgression(0,12).cycle,2);});
test('progression validates age',()=>{assert.throws(()=>jupiterTwelveYearProgression(0,-1));assert.throws(()=>jupiterTwelveYearProgression(0,NaN));});
test('transits use sign relationships and retrograde flags',()=>{const r=analyzeBNNTransits([{id:'Sun',longitude:0}],[{id:'Saturn',longitude:0,isRetrograde:true}]);assert.equal(r[0].category,'युति');assert.equal(r[0].movingRetrograde,true);});
test('transit rejects invalid longitude',()=>{assert.throws(()=>analyzeBNNTransits([{id:'Sun',longitude:0}],[{id:'Rahu',longitude:NaN}]));});
test('time window rejects dates before birth',()=>{assert.throws(()=>bnnTimingWindow(new Date('2020-01-01'),new Date('2019-01-01'),90));});
test('karaka lookup handles unknown planets',()=>{assert.match(bnnKaraka('Jupiter'),/ज्ञान/);assert.match(bnnKaraka('unknown'),/उपलब्ध नहीं/);});
