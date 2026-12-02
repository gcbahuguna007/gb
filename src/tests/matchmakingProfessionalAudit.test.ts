import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  calculateKundliMatching, calculateKundliMatchingFromProfiles,
  getVashyaCategoryFromLongitude, evaluateManglikDosha,
  NAKSHATRA_YONI, NAKSHATRA_GANA, NAKSHATRA_NADI, getYoniScore
} from '../engine/matchmakingEngine.ts';
import {
  KundliMatchmakingView, autoSaveMatchmakingCoupleKundlis,
  resolveSavedKundliAutoFill, validateMatchmakingBirthDetails,
  formatCoupleManglikSentence
} from '../components/KundliMatchmakingView.tsx';
import { DdMmYyyyDateField } from '../components/DdMmYyyyDateField.tsx';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';
import { calculateVedicPlanets } from '../engine/astronomy.ts';
import {
  getSavedKundlis, saveKundliRecord, type KundliCalculationSettings
} from '../engine/kundliStorageEngine.ts';
import { localTimeToUtc } from '../engine/timezoneEngine.ts';

const cityA=OFFLINE_CITIES[4],cityB=OFFLINE_CITIES[3];
const options:KundliCalculationSettings={houseSystem:'Placidus',nodeType:'True',defaultDivision:1};

test('Matching UI starts empty; no fictional names, historical dates, or results are preloaded',()=>{
  const html=renderToStaticMarkup(React.createElement(KundliMatchmakingView));
  assert.ok(!html.includes('रोहित शर्मा'));
  assert.ok(!html.includes('अंकिता बहुगुणा'));
  assert.ok(!html.includes('1996-05-14'));
  assert.ok(!html.includes('1998-09-22'));
  assert.ok(!html.includes('matchmaking-fullscreen-result'));
  // Matchmaking now exposes one birthplace field per partner; detailed
  // calculation settings remain internal/are loaded from saved Kundlis.
  assert.equal((html.match(/data-testid="groom-input-pob"/g) || []).length, 1);
  assert.equal((html.match(/data-testid="bride-input-pob"/g) || []).length, 1);
  assert.ok(!html.includes('groom-pob-input'));
  assert.ok(!html.includes('bride-pob-input'));
  assert.ok(!html.includes('गणना पद्धति (सेव्ड कुंडली से स्वतः)'));
  assert.ok(!html.includes('groom-match-ayanamsha'));
  assert.ok(!html.includes('bride-match-ayanamsha'));
  const field=renderToStaticMarkup(React.createElement(DdMmYyyyDateField,{
    isoDate:'',onValidIsoDateChange:()=>{}
  }));
  assert.ok(field.includes('placeholder="DD/MM/YYYY"'));
  assert.ok(!field.includes('15/08/1985'));
});

test('Matching validates mandatory details, calendar dates, seconds, coordinates, ancient years',()=>{
  assert.ok(validateMatchmakingBirthDetails('','2000-01-01','10:15',cityA));
  assert.ok(validateMatchmakingBirthDetails('वर','2000-02-30','10:15',cityA));
  assert.ok(validateMatchmakingBirthDetails('वर','2000-01-01','24:15',cityA));
  assert.ok(validateMatchmakingBirthDetails('वर','2000-01-01','10:60',cityA));
  assert.ok(validateMatchmakingBirthDetails('वर','2000-01-01','10:15:61',cityA));
  assert.ok(validateMatchmakingBirthDetails('वर','2000-01-01','10:15',
    {...cityA,latitude:91}));
  assert.equal(validateMatchmakingBirthDetails('वर','0008-02-29','00:00:00',cityA),null);
  assert.equal(validateMatchmakingBirthDetails('वर','2000-02-29','23:59:59',cityA),null);
});

test('Matching rejects invalid longitude or ascendant rather than silently returning a score',()=>{
  assert.throws(()=>calculateKundliMatching(Number.NaN,30),RangeError);
  assert.throws(()=>calculateKundliMatching(20,Number.POSITIVE_INFINITY),RangeError);
  assert.throws(()=>calculateKundliMatching(20,30,Number.NaN),RangeError);
  assert.throws(()=>calculateKundliMatching(20,30,0,0,0,Number.NEGATIVE_INFINITY),RangeError);
});

test('Ashtakoota exhaustive 108×108 Moon-pada grid preserves 36-point arithmetic and non-negative components',()=>{
  const max=[1,2,3,4,5,6,7,8];
  let examined=0;
  for(let groom=0;groom<108;groom++){
    for(let bride=0;bride<108;bride++){
      const g=(groom+0.5)*360/108,b=(bride+0.5)*360/108;
      const m=calculateKundliMatching(g,b,0,75,0,75);
      assert.equal(m.gunas.length,8);
      m.gunas.forEach((k,i)=>{
        assert.equal(k.maxPoints,max[i]);
        assert.ok(k.obtainedPoints>=0&&k.obtainedPoints<=max[i]);
        assert.ok((k.effectivePoints??k.obtainedPoints)<=max[i]);
      });
      assert.equal(m.totalPointsObtained,
        Math.round(m.gunas.reduce((sum,k)=>sum+k.obtainedPoints,0)*100)/100);
      assert.equal(m.effectivePointsWithParihara,
        Math.round(m.gunas.reduce((sum,k)=>sum+(k.effectivePoints??k.obtainedPoints),0)*100)/100);
      assert.equal(m.pariharaPointsAdded,
        m.effectivePointsWithParihara-m.totalPointsObtained);
      examined++;
    }
  }
  assert.equal(examined,11_664);
});

test('Vashya edge cases and Moon/Lagna Manglik distinctions are deterministic',()=>{
  assert.equal(getVashyaCategoryFromLongitude(254.99999).code,'Manava');
  assert.equal(getVashyaCategoryFromLongitude(255).code,'Chatushpada');
  assert.equal(getVashyaCategoryFromLongitude(284.99999).code,'Chatushpada');
  assert.equal(getVashyaCategoryFromLongitude(285).code,'Jalachara');
  const moonOnly=evaluateManglikDosha(0,120,135);
  assert.equal(moonOnly.isRawManglik,false);
  assert.equal(moonOnly.isMoonManglik,true);
  assert.equal(moonOnly.intensity,'Mild');
  const matched=calculateKundliMatching(135,55,0,120,0,75);
  assert.equal(matched.groomManglik.isMoonManglik,true);
  assert.equal(matched.groomManglik.isRawManglik,false);
  assert.equal(matched.manglikMatchStatus,'Mitigated');
  assert.ok(formatCoupleManglikSentence('वर','वधू',matched).includes('चन्द्र लग्न'));
});

test('Muhurta Chintamani vivaha 6.25–26, 6.29 and 6.34: 27 nakshatra lookup tables',()=>{
  // Separate literal indices transcribed from Sanskrit verse groups, not derived
  // by iterating over the application tables. Abhijit is extra to this 27-star grid.
  // https://vedicpupil.in/library/books/muhurta-chintamani/chapter-6
  const expectedYoni=[
    'Horse','Elephant','Sheep','Serpent','Serpent','Dog','Cat','Sheep','Cat',
    'Rat','Rat','Cow','Buffalo','Tiger','Buffalo','Tiger','Deer','Deer',
    'Dog','Monkey','Mongoose','Monkey','Lion','Horse','Lion','Cow','Elephant'
  ];
  const ganaRakshasa=new Set([2,8,9,13,15,17,18,22,23]);
  const ganaHuman=new Set([1,3,5,10,11,19,20,24,25]);
  const nadiFirst=new Set([0,5,6,11,12,17,18,23,24]);
  const nadiMiddle=new Set([1,4,7,10,13,16,19,22,25]);
  for(let i=0;i<27;i++){
    assert.equal(NAKSHATRA_YONI[i].animal,expectedYoni[i],`yoni ${i}`);
    assert.equal(NAKSHATRA_GANA[i],ganaRakshasa.has(i)?'Rakshasa':
      ganaHuman.has(i)?'Manushya':'Deva',`gana ${i}`);
    assert.equal(NAKSHATRA_NADI[i],nadiFirst.has(i)?'Adi':
      nadiMiddle.has(i)?'Madhya':'Antya',`nadi ${i}`);
  }
  assert.throws(()=>getYoniScore(-1,0),RangeError);
  assert.throws(()=>getYoniScore(0,Number.NaN),RangeError);
  assert.equal(getYoniScore(0,8),0);
});

test('14×14 customary Yoni matrix is symmetric, bounded and all documented sworn-enemy pairs zero',()=>{
  for(let i=0;i<14;i++){
    assert.equal(getYoniScore(i,i),4);
    const enemy=NAKSHATRA_YONI.find(p=>p.index===i)!;
    const opposite=NAKSHATRA_YONI.find(p=>p.animal===enemy.swornEnemy)!;
    assert.equal(getYoniScore(i,opposite.index),0);
    for(let j=0;j<14;j++){
      assert.equal(getYoniScore(i,j),getYoniScore(j,i));
      assert.ok(getYoniScore(i,j)>=0&&getYoniScore(i,j)<=4);
    }
  }
});

test('Saved Kundli metadata retains Raman, Placidus and True Node when loaded for matching',()=>{
  const person=saveKundliRecord({personName:'मिलान-रमन-परीक्षण',
    birthDate:'1984-10-12',birthTime:'11:23',city:cityA,
    ayanamsha:'Raman',calculationSettings:options});
  assert.ok(person.success&&person.kundli);
  const restored=resolveSavedKundliAutoFill(person.kundli!,'पुरुष');
  assert.equal(restored.ayanamsha,'Raman');
  assert.deepEqual(restored.calculationSettings,options);
  const m=calculateKundliMatchingFromProfiles({
    name:restored.name,birthDate:restored.birthDate,birthTime:restored.birthTime,
    city:restored.city,ayanamsha:restored.ayanamsha,calculationSettings:restored.calculationSettings
  },{name:'साथी-परीक्षण',birthDate:'1987-05-06',birthTime:'16:30',city:cityB,
    ayanamsha:'Lahiri'});
  const instant=localTimeToUtc(restored.birthDate,restored.birthTime,restored.city);
  const independentlyCalculated=calculateVedicPlanets(instant,restored.city.latitude,
    restored.city.longitude,'Raman',{houseSystem:'Placidus',nodeMode:'True'});
  assert.equal(m.groomProfile.birthUtcIso,instant.toISOString());
  assert.equal(m.groomProfile.ayanamsha,'Raman');
  assert.equal(m.groomProfile.actualHouseSystem,independentlyCalculated.houseSystem);
  assert.equal(m.groomProfile.calculationSettings.nodeType,'True');
  assert.equal(m.groomProfile.moonLongitude,
    independentlyCalculated.planets.find(p=>p.id==='moon')!.longitude);
});

test('Profile matching uses historical IANA DST instead of a fixed birth offset',()=>{
  const london={...cityA,latitude:51.516,longitude:-0.175,timezone:0,
    timezoneId:'Europe/London'};
  const sydney={...cityB,latitude:-33.8688,longitude:151.2093,timezone:10,
    timezoneId:'Australia/Sydney'};
  const result=calculateKundliMatchingFromProfiles({name:'लंदन समय परीक्षण',
    birthDate:'1982-06-21',birthTime:'21:03',city:london,ayanamsha:'Raman',
    calculationSettings:options},{name:'सिडनी DST परीक्षण',
    birthDate:'2026-11-07',birthTime:'12:00',city:sydney,ayanamsha:'Lahiri'});
  assert.equal(result.groomProfile.birthUtcIso,'1982-06-21T20:03:00.000Z');
  assert.equal(result.groomProfile.effectiveTimezoneOffsetHours,1);
  assert.equal(result.brideProfile.birthUtcIso,'2026-11-07T01:00:00.000Z');
  assert.equal(result.brideProfile.effectiveTimezoneOffsetHours,11);
});

test('Matchmaking never overwrites an unchanged saved chart or its timestamp',()=>{
  const person=saveKundliRecord({personName:'मूल-अभिलेख-अ',
    birthDate:'1992-10-11',birthTime:'04:22',city:cityA,
    ayanamsha:'Raman',calculationSettings:options});
  assert.ok(person.kundli);
  const original=person.kundli!;
  const matched=autoSaveMatchmakingCoupleKundlis({
    groomName:original.personName,groomDate:original.birthDate,groomTime:original.birthTime,
    groomCity:original.city,groomExistingId:original.id,
    groomAyanamsha:'Raman',groomCalculationSettings:options,
    brideName:'मूल-अभिलेख-ब',brideDate:'1994-02-08',brideTime:'08:15',
    brideCity:cityB
  });
  assert.equal(matched.groomKundli?.id,original.id);
  assert.equal(getSavedKundlis().find(p=>p.id===original.id)?.updatedAt,original.updatedAt);
  assert.equal(getSavedKundlis().find(p=>p.id===original.id)?.ayanamsha,'Raman');
});

test('Editing a selected saved Kundli while matching creates another record, preserving source',()=>{
  const original=saveKundliRecord({personName:'अपरिवर्तनीय-मूल',
    birthDate:'1993-02-14',birthTime:'06:44',city:cityA,
    ayanamsha:'KP',calculationSettings:options}).kundli!;
  const next=autoSaveMatchmakingCoupleKundlis({
    groomName:'नया संस्करण',groomDate:original.birthDate,groomTime:'06:45',
    groomCity:original.city,groomExistingId:original.id,
    groomAyanamsha:'KP',groomCalculationSettings:options,
    brideName:'द्वितीय-सहयोगी',brideDate:'1995-03-15',brideTime:'12:00',brideCity:cityB
  });
  assert.ok(next.groomKundli);
  assert.notEqual(next.groomKundli?.id,original.id);
  assert.equal(next.groomKundli?.birthTime,'06:45');
  const unchanged=getSavedKundlis().find(k=>k.id===original.id)!;
  assert.equal(unchanged.personName,'अपरिवर्तनीय-मूल');
  assert.equal(unchanged.birthTime,'06:44');
  assert.equal(unchanged.ayanamsha,'KP');
  assert.deepEqual(unchanged.calculationSettings,options);
  assert.equal(unchanged.updatedAt,original.updatedAt);
});
