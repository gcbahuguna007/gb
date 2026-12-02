import test from 'node:test';
import assert from 'node:assert/strict';
import { areMutualNaturalFriends, calculateKundliMatching, calculateKundliMatchingFromProfiles } from '../engine/matchmakingEngine.ts';
import { MATCHING_EDITION_REFERENCE_MATRIX, MATCHING_PRIMARY_EDITIONS } from '../engine/matchmakingEditionReferences.ts';
import { buildMatchmakingPdfSnapshot } from '../engine/matchmakingPdfReport.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';

test('edition matrix covers each classical koota but does not falsely certify 5×5 and 14×14 score tables', () => {
  assert.deepEqual(MATCHING_EDITION_REFERENCE_MATRIX.map(x => x.maxPoints), [1,2,3,4,5,6,7,8]);
  assert.equal(MATCHING_EDITION_REFERENCE_MATRIX.reduce((n,x)=>n+x.maxPoints,0),36);
  assert.equal(MATCHING_PRIMARY_EDITIONS.length,3);
  assert.ok(MATCHING_EDITION_REFERENCE_MATRIX.find(x=>x.koota==='Vashya')?.unverifiedHindi.includes('5×5'));
  assert.ok(MATCHING_EDITION_REFERENCE_MATRIX.find(x=>x.koota==='Yoni')?.unverifiedHindi.includes('14×14'));
  assert.ok(MATCHING_EDITION_REFERENCE_MATRIX.find(x=>x.koota==='Nadi')?.originalVerses.includes('6.36'));
});

test('Bhakoot friendship cancellation requires nadi and nakshatra purity per 6.31–32',()=>{
  let blocked = 0, allowed = 0;
  for(let g=0;g<108;g++)for(let b=0;b<108;b++) {
    const result=calculateKundliMatching((g+0.5)*360/108,(b+0.5)*360/108);
    const bhakoot=result.gunas[6], maitri=result.gunas[4], nadi=result.gunas[7];
    const groomLord=maitri.groomValue.split(' ')[0],brideLord=maitri.brideValue.split(' ')[0];
    const differentLords=groomLord!==brideLord;
    if(bhakoot.obtainedPoints!==0||maitri.obtainedPoints<4||!differentLords)continue;
    const bothNakshatrasDifferent=Math.floor(g/4)!==Math.floor(b/4);
    if(nadi.obtainedPoints===0||!bothNakshatrasDifferent||!areMutualNaturalFriends(groomLord,brideLord)) {
      assert.equal(bhakoot.hasDoshaParihara,false,`misreported parihara: ${g}/${b}`);
      blocked++;
    } else {
      assert.equal(bhakoot.hasDoshaParihara,true,`missed qualified parihara: ${g}/${b}`);
      allowed++;
    }
  }
  assert.ok(blocked>0&&allowed>0,`covered ${blocked} blocked and ${allowed} accepted cases`);
});

test('PDF uses exact on-screen result, original birth settings and source-version caveats',()=>{
  const result=calculateKundliMatchingFromProfiles({
    name:'अभिषेक',birthDate:'1994-02-18',birthTime:'06:32',city:OFFLINE_CITIES[4],
    ayanamsha:'Raman',calculationSettings:{houseSystem:'Placidus',nodeType:'True'}
  },{
    name:'आशा',birthDate:'1996-09-12',birthTime:'18:20',city:OFFLINE_CITIES[3],
    ayanamsha:'Lahiri',calculationSettings:{houseSystem:'WholeSign',nodeType:'Mean'}
  });
  const fixed='2026-11-07T10:30:00.000Z';
  const before=JSON.stringify(result);
  const snapshot=buildMatchmakingPdfSnapshot(result,fixed);
  assert.equal(snapshot.generatedAtIso,fixed);
  assert.equal(snapshot.input.format,'professional');
  assert.ok(snapshot.filename.endsWith('.pdf'));
  assert.deepEqual(JSON.stringify(result),before,'PDF must not recalculate/mutate charts');
  const content=snapshot.input.lines.join('\n');
  for(const koota of result.gunas) {
    assert.ok(content.includes(`${koota.hindiName} | ${koota.groomValue} | ${koota.brideValue} | ${koota.obtainedPoints.toFixed(1)} / ${koota.maxPoints}`));
  }
  assert.ok(content.includes(`${result.totalPointsObtained.toFixed(1)} / 36`));
  assert.ok(content.includes(result.groomProfile.birthUtcIso));
  assert.ok(content.includes('अयनांश: Raman'));
  assert.ok(content.includes('अयनांश: Lahiri'));
  assert.ok(content.includes('राहु: True'));
  assert.ok(content.includes('राहु: Mean'));
  assert.ok(content.includes('मुहूर्तचिन्तामणि'));
  assert.ok(content.includes('अर्धांक-तालिका'));
  assert.ok(content.includes('दोष-परिहार केवल निर्णय/व्याख्या में दर्ज हैं'));
  assert.equal(result.pariharaPointsAdded, 0);
  assert.ok(content.includes('वैवाहिक जीवन, स्वास्थ्य या संतान का निश्चित पूर्वानुमान नहीं'));
});
