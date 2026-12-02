#!/usr/bin/env python3
"""Independent Python Decimal first-three Mahadasha UTC endpoints.

Inputs: archived upstream Astronomy Engine observation, independently stored
Swiss sidereal Moon. This never executes the app's astronomy/dasha code.
Archive ≠ production-app runtime evidence.
"""
import json
from decimal import Decimal, getcontext
from datetime import datetime, timezone
from pathlib import Path
getcontext().prec=46
root=Path(__file__).resolve().parent
archive=json.loads((root/'phase383OfficialUpstreamAstronomyVersusSwiss.json').read_text())
swiss=json.loads((root/'phase379SwissApparentMoonReference.json').read_text())
YEAR_MS=Decimal('365.2425')*Decimal('86400000')
NAK=Decimal(360)/Decimal(27)
EPOCH=datetime(1970,1,1,tzinfo=timezone.utc)
V=[('Ketu',7),('Venus',20),('Sun',6),('Moon',10),('Mars',7),('Rahu',18),('Jupiter',16),('Saturn',19),('Mercury',17)]
Y=[('Mangala',1),('Pingala',2),('Dhanya',3),('Bhramari',4),('Bhadrika',5),('Ulka',6),('Siddha',7),('Sankata',8)]
def epochms(iso):
 delta=datetime.fromisoformat(iso.replace('Z','+00:00'))-EPOCH
 return Decimal(delta.days)*Decimal('86400000')+Decimal(delta.seconds)*1000+Decimal(delta.microseconds)/1000

def first_three(moon,birth,lords,idx_fn):
 norm=moon%360
 nk=int(norm/NAK)
 f=(norm-Decimal(nk)*NAK)/NAK
 i=idx_fn(nk)
 start=birth
 end=start+Decimal(lords[i][1])*(1-f)*YEAR_MS
 out=[]
 for j in range(3):
  idx=(i+j)%len(lords)
  if j:
   start=end
   end=start+Decimal(lords[idx][1])*YEAR_MS
  out.append({'lord':lords[idx][0],'startMs':str(start),'endMs':str(end)})
 return {'nakshatraIndex':nk,'initialLord':lords[i][0], 'fractionElapsed':str(f),
         'remainingYears':str(Decimal(lords[i][1])*(1-f)), 'mahadashas':out}

rows=[]
for observation,ref in zip(archive['moonCases'],swiss['cases'],strict=True):
 assert observation['id']==ref['id'] and observation['utc']==ref['utc']
 for a,b in zip(observation['modes'],ref['sidereal'],strict=True):
  assert a['mode']==b['mode']
  assert abs(Decimal(str(a['swissSiderealMoonDeg']))-Decimal(str(b['swissSiderealMoonDeg'])))<Decimal('0.00000000001')
  birth=epochms(observation['utc'])
  engine=Decimal(str(a['upstreamReconstructedAppSiderealMoonDeg']))
  benchmark=Decimal(str(b['swissSiderealMoonDeg']))
  v1=first_three(engine,birth,V,lambda n:n%9)
  v2=first_three(benchmark,birth,V,lambda n:n%9)
  y1=first_three(engine,birth,Y,lambda n:(n+3)%8)
  y2=first_three(benchmark,birth,Y,lambda n:(n+3)%8)
  rows.append({'id':observation['id']+'/'+a['mode'],'utc':observation['utc'],'mode':a['mode'],
    'upstreamMoonDeg':str(engine), 'swissMoonDeg':str(benchmark),
    'vimshottari':{'upstream':v1,'swiss':v2},'yogini':{'upstream':y1,'swiss':y2},
    'firstEndDifferenceDays':{
       'vimshottari':str((Decimal(v1['mahadashas'][0]['endMs'])-Decimal(v2['mahadashas'][0]['endMs']))/Decimal('86400000')),
       'yogini':str((Decimal(y1['mahadashas'][0]['endMs'])-Decimal(y2['mahadashas'][0]['endMs']))/Decimal('86400000'))
    }})
assert len(rows)==48
output={'phase':384,'referenceType':'PYTHON_DECIMAL_46_INDEPENDENT_DASHA_ARITHMETIC_FROM_ARCHIVED_UPSTREAM_AND_SWISS_MOON',
 'astronomyEngineExecution':'ARCHIVED_PHASE383_OFFICIAL_UPSTREAM_NOT_PRODUCTION_APP',
 'daysPerYear':'365.2425', 'caseCount':len(rows),'cases':rows}
p=root/'phase384BirthChainDecimalReference.json'
p.write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
print('Independent Phase384 reference:',len(rows),'cases',p.stat().st_size,'bytes')
