#!/usr/bin/env python3
"""Independent Decimal dasha-balance fixture from pre-existing Swiss Moon positions.

This is NOT an ephemeris implementation: the Moon positions in the Phase372
and Phase379 fixtures originate from independent Swiss Ephemeris calculations.
The independent Decimal calculation exercises ONLY fractions, lords, balances.
Run from repository root, no pip dependencies required.
"""
from __future__ import annotations
from decimal import Decimal, getcontext
from pathlib import Path
import json

getcontext().prec=38
ROOT=Path(__file__).resolve().parent
VIMS=[('Ketu',7),('Venus',20),('Sun',6),('Moon',10),('Mars',7),('Rahu',18),('Jupiter',16),('Saturn',19),('Mercury',17)]
YOG=[('Mangala',1,'Moon'),('Pingala',2,'Sun'),('Dhanya',3,'Jupiter'),('Bhramari',4,'Mars'),
     ('Bhadrika',5,'Mercury'),('Ulka',6,'Saturn'),('Siddha',7,'Venus'),('Sankata',8,'Rahu')]
YEARDAYS=Decimal('365.2425')
SPAN=Decimal(360)/Decimal(27)

def load(name):return json.loads((ROOT/name).read_text('utf-8'))

def expected(id,source,moon):
    angle=Decimal(str(moon))%Decimal(360)
    if angle<0:angle+=Decimal(360)
    coordinate=angle/SPAN
    n=int(coordinate)
    elapsed=coordinate-Decimal(n)
    remaining=Decimal(1)-elapsed
    vim=VIMS[n%9]
    yog=YOG[(n+3)%8]
    def result(name,years,planet=None):
        return dict(lord=name,years=years,planetLord=planet,
                    elapsedYears=str((Decimal(years)*elapsed).quantize(Decimal('0.000000000001'))),
                    remainingYears=str((Decimal(years)*remaining).quantize(Decimal('0.000000000001'))),
                    remainingDays=str((Decimal(years)*remaining*YEARDAYS).quantize(Decimal('0.000000001'))))
    return dict(id=id,source=source,moonDeg=float(angle),nakshatraIndex=n,
                nakshatraElapsedFraction=str(elapsed.quantize(Decimal('0.000000000000001'))),
                vimshottari=result(*vim),yogini=result(*yog[:2],planet=yog[2]))

cases=[]
for item in load('phase372SwissMoonDashaBirthReference.json')['cases']:
    cases.append(expected(item['id'],'swiss_phase372',item['moonSiderealLongitudeDeg']))
for item in load('phase379SwissApparentMoonReference.json')['cases']:
    for ref in item['sidereal']:
        cases.append(expected(item['id']+'_'+ref['mode'],'swiss_phase379_modes',ref['swissSiderealMoonDeg']))
for item in load('phase379SwissApparentMoonReference.json')['birthMoments']:
    cases.append(expected(item['id'],'swiss_phase379_birth_moment',item['swissLahiriMoonDeg']))
for item in load('phase379SwissMoonBoundaryReference.json')['cases']:
    for sample in item['samples']:
        cases.append(expected(f"pada{item['boundarySector']:03}_{sample['when']}", 'swiss_phase379_108_pada',sample['siderealMoonDeg']))
for n in range(27):
    for frac in ('0.00001','0.25','0.50','0.75','0.99999'):
        cases.append(expected(f'nak{n+1:02}_frac{frac}','synthetic_exact_sector',SPAN*(Decimal(n)+Decimal(frac))))
for i,deg in enumerate(['0','360','-360','720','-720','20','13.3333333','359.9999999995']):
    cases.append(expected(f'geometry_{i:02}','synthetic_exact_sector',deg))
out=dict(source='Phase380: Decimal(38 digits) formula over Phase372/379 independent Swiss positions; no Astronomy Engine executed',
         yearBasis='MEAN_GREGORIAN_365_2425',yearDays=str(YEARDAYS),nakshatraArcDeg='360/27',
         sourceCounts={k:sum(1 for x in cases if x['source']==k) for k in sorted(set(x['source'] for x in cases))},
         cases=cases)
p=(ROOT/'phase380DashaBirthBalanceIndependent.json')
p.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Wrote',p,len(cases),'cases',out['sourceCounts'])
