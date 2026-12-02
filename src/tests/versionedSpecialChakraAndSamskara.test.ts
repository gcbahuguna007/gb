import test from 'node:test';
import assert from 'node:assert/strict';
import {buildKalachakra108PadaMatrix, getKalachakraPadaStructure,
  calculateKotaBirthStarSequence, ABHIJIT_NAKSHATRA_28} from '../engine/classicalChakraVerificationEngine.ts';
import {MUHURAT_VERSIONED_VERIFICATION,VIVAH_MC_6_55_NAKSHATRAS,
  VIVAH_MC_6_55_TITHIS,MUNDAN_MC_5_29_NAKSHATRAS,MUNDAN_MC_5_29_TITHIS,
  compareVersionedNakshatraLists,getCeremonyVerificationStatus} from '../engine/muhuratVersionedRuleEngine.ts';
import {CEREMONY_SHASTRIC_RULES,MUHURAT_SOURCE_AUDIT} from '../engine/muhuratEngine.ts';
import {SPECIAL_METHODS} from '../engine/specialChakraEngine.ts';
import {SPECIAL_CHAKRA_SOURCE_LEDGER} from '../engine/specialChakraSourceLedger.ts';

test('BPHS 46.57–81: all 27 stars × 4 padas have one of four documented structural templates',()=>{
  const rows=buildKalachakra108PadaMatrix();
  assert.equal(rows.length,108);
  assert.equal(new Set(rows.map(r=>`${r.nakshatraIndex}:${r.pada}`)).size,108);
  const distribution={savyaA:40,savyaB:20,apasavyaC:16,apasavyaD:32};
  for(const [group,count] of Object.entries(distribution)){
    assert.equal(rows.filter(r=>r.group===group).length,count,group);
  }
  assert.equal(rows.filter(r=>r.direction==='savya').length,60);
  assert.equal(rows.filter(r=>r.direction==='apasavya').length,48);
  assert.equal(rows.every(r=>r.precision==='POSITIONAL_SOURCE_TRANSCRIPTION_ONLY'),true);
});

test('BPHS primary passage checks across Ashwini, Bharani, Rohini, Mrigashira rows',()=>{
  const a=getKalachakraPadaStructure(0,1);
  assert.equal(a.direction,'savya');assert.deepEqual([a.dehaSignIndex,a.jivaSignIndex],[0,8]);
  const b=getKalachakraPadaStructure(1,4);
  assert.equal(b.group,'savyaB');assert.deepEqual([b.dehaSignIndex,b.jivaSignIndex],[3,8]);
  const c=getKalachakraPadaStructure(3,2);
  assert.equal(c.group,'apasavyaC');assert.deepEqual([c.dehaSignIndex,c.jivaSignIndex],[6,5]);
  const d=getKalachakraPadaStructure(4,3);
  assert.equal(d.group,'apasavyaD');assert.deepEqual([d.dehaSignIndex,d.jivaSignIndex],[9,2]);
  assert.throws(()=>getKalachakraPadaStructure(27,1),/जन्मनक्षत्र/);
  assert.throws(()=>getKalachakraPadaStructure(0,0),/चरण/);
});

test('Kota 28 positions: Abhijit at 276°40′–280°53′20″ and all relative slots wrap',()=>{
  assert.equal(ABHIJIT_NAKSHATRA_28.length,28);
  assert.equal(ABHIJIT_NAKSHATRA_28[20],'उत्तराषाढ़ा');
  assert.equal(ABHIJIT_NAKSHATRA_28[21],'अभिजित');
  assert.equal(ABHIJIT_NAKSHATRA_28[22],'श्रवण');
  const preceding=calculateKotaBirthStarSequence(276+39/60);
  const inAbhijit=calculateKotaBirthStarSequence(277);
  const beyond=calculateKotaBirthStarSequence(281);
  assert.equal(preceding.janmaStar,'उत्तराषाढ़ा');
  assert.equal(inAbhijit.janmaStar,'अभिजित');
  assert.equal(beyond.janmaStar,'श्रवण');
  assert.equal(inAbhijit.relativeStars.length,28);
  assert.equal(new Set(inAbhijit.relativeStars.map(s=>s.nakshatra)).size,28);
  assert.equal(inAbhijit.relativeStars[27].nakshatra,'उत्तराषाढ़ा');
  assert.equal(inAbhijit.precision,'28_STAR_POSITIONAL_ONLY');
  assert.throws(()=>calculateKotaBirthStarSequence(NaN),/चंद्रदेशांतर/);
  assert.throws(()=>calculateKotaBirthStarSequence(360),/चंद्रदेशांतर/);
});

test('Muhurta Cintamani 6.55: correct 11 wedding stars, Rikta+Amavasya gate',()=>{
  const r=CEREMONY_SHASTRIC_RULES.Vivah;
  assert.deepEqual(r.allowedNakshatras,[...VIVAH_MC_6_55_NAKSHATRAS]);
  assert.deepEqual(r.allowedVaras,[1,3,4,5]);
  assert.ok(!r.allowedNakshatras.includes(0)); // Ashvini not in marriage v.6.55
  assert.ok(!r.allowedNakshatras.includes(13)); // Chitra not in marriage v.6.55
  assert.deepEqual(r.allowedTithis,VIVAH_MC_6_55_TITHIS);
  assert.equal(r.allowedTithis.length,23);
  for(const forbidden of [4,9,14,19,24,29,30])assert.ok(!r.allowedTithis.includes(forbidden));
  const previous=[0,3,4,9,11,12,13,14,16,18,20,25,26];
  assert.deepEqual(compareVersionedNakshatraLists(previous,r.allowedNakshatras).extra,[0,13]);
});

test('Muhurta Cintamani 1906 5.29: Mundan omits Rohini/Anuradha and restricted tithis',()=>{
  const r=CEREMONY_SHASTRIC_RULES.Mundan;
  assert.deepEqual(r.allowedNakshatras,[...MUNDAN_MC_5_29_NAKSHATRAS]);
  assert.deepEqual(r.allowedTithis,MUNDAN_MC_5_29_TITHIS);
  assert.ok(r.allowedNakshatras.includes(17)); // Jyeshtha included
  assert.ok(!r.allowedNakshatras.includes(16)); // Anuradha specifically removed
  assert.ok(!r.allowedNakshatras.includes(3)); // Rohini is fixed/dhruva, not mṛdu/cara/laghu
  for(const forbidden of [4,6,8,9,12,14,15,19,21,23,24,27,29,30])assert.ok(!r.allowedTithis.includes(forbidden));
  assert.ok(r.allowedTithis.includes(1)&&r.allowedTithis.includes(16),
    'The verse does not separately veto either pratipada; other customs may do so');
  assert.equal(r.allowedTithis.length,16);
  assert.deepEqual(r.allowedVaras,[1,3,4,5]);
});

test('All ceremony and five special-chakra families explicitly disclose incomplete edition validation',()=>{
  assert.equal(Object.keys(MUHURAT_VERSIONED_VERIFICATION).length,7);
  assert.ok(Object.keys(MUHURAT_VERSIONED_VERIFICATION).every(c=>
    getCeremonyVerificationStatus(c as keyof typeof MUHURAT_VERSIONED_VERIFICATION).complete===false));
  assert.ok(MUHURAT_SOURCE_AUDIT.some(x=>x.method.includes('विवाह')&&x.status==='VERSE_LEVEL_PARTIAL'));
  assert.ok(MUHURAT_SOURCE_AUDIT.some(x=>x.method.includes('मुण्डन')&&x.status==='VERSE_LEVEL_PARTIAL'));
  assert.equal(SPECIAL_METHODS.find(x=>x.id==='kota')?.status,'partial');
  assert.equal(SPECIAL_METHODS.find(x=>x.id==='kalachakra')?.status,'partial');
  for(const id of ['kalanala','shoola','tripataki']){
    assert.equal(SPECIAL_METHODS.find(x=>x.id===id)?.status,'pending');
  }
  assert.deepEqual(Object.keys(SPECIAL_CHAKRA_SOURCE_LEDGER).sort(),
    ['kota','kalanala','shoola','tripataki','kalachakra'].sort());
  assert.ok(Object.values(SPECIAL_CHAKRA_SOURCE_LEDGER).every(row=>
    row.missing.length>40&&row.edition.length>10&&row.sourceUrl.startsWith('https://')));
});
