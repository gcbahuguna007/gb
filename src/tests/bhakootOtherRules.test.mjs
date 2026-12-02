import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateBhakootOther, rashiDistance, BHAKOOT_CHAKRAS } from '../engine/bhakootOtherRules.ts';

test('all 144 ordered pairs: inclusive distance, reverse direction and chakra partition', () => {
  const counts = {};
  for (let a=1;a<=12;a++) for(let b=1;b<=12;b++) {
    const r=evaluateBhakootOther(a,b), swapped=evaluateBhakootOther(b,a);
    assert.equal(r.forward,swapped.reverse);
    assert.equal(r.group,swapped.group);
    assert.equal(r.forward+r.reverse,a===b?2:14);
    counts[r.relation]=(counts[r.relation]||0)+1;
    for(const [key,chart] of Object.entries(BHAKOOT_CHAKRAS)) {
      const entries=[...chart.mitra,...chart.shatru].filter(([x,y])=>(x===a&&y===b)||(x===b&&y===a));
      const expected=key==='navpancham'?[5,9]:key==='shadashtak'?[6,8]:[2,12];
      assert.equal(entries.length,expected.includes(r.forward)?1:0);
    }
  }
  assert.deepEqual(Object.values(counts).sort((a,b)=>a-b),[12,12,24,24,24,24,24]);
});
test('direction reversal preserves pair class but changes navpancham rule',()=>{
  const forward=evaluateBhakootOther(12,4), reverse=evaluateBhakootOther(4,12);
  assert.equal(forward.forward,5); assert.equal(forward.mixed,true);
  assert.equal(reverse.forward,9); assert.equal(reverse.mixed,false);
  assert.ok(forward.rules.some(r=>r.text.includes('पाँचवीं')));
  assert.ok(!reverse.rules.some(r=>r.text.includes('पाँचवीं')));
});
test('same lord exception, alternate opinion, and saptaka exclusions remain explicit',()=>{
  assert.ok(evaluateBhakootOther(1,8).rules.some(r=>r.text.includes('समान स्वामी का परिहार उपलब्ध')));
  assert.ok(evaluateBhakootOther(5,6).rules.some(r=>r.text.includes('मतान्तर')));
  for(const pair of [[4,10],[10,4],[5,11],[11,5]]) assert.ok(evaluateBhakootOther(...pair).rules.some(r=>r.text.includes('विशेष अपवाद')));
  assert.ok(!evaluateBhakootOther(1,7).rules.some(r=>r.text.includes('विशेष अपवाद')));
});
test('reject missing and invalid signs instead of fabricating a result',()=>{
  for(const n of [0,13,-1,NaN,1.5,undefined]) assert.throws(()=>rashiDistance(n,1),RangeError);
});
