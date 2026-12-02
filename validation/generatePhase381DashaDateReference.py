#!/usr/bin/env python3
"""Independent Decimal UTC reference for Vimshottari/Yogini period boundaries.

The Moon longitudes are archived Swiss Ephemeris fixtures. This script does not
run the application's astronomy or dasha engine. It independently calculates
half-open period intervals and nominal year offsets, using 365.2425 d/year.
"""
from __future__ import annotations
import json
from datetime import datetime, timezone
from decimal import Decimal, getcontext
from pathlib import Path

getcontext().prec=46
ROOT=Path(__file__).resolve().parent
DAY=Decimal(86400000)
YEAR=Decimal('365.2425')
YEAR_MS=YEAR*DAY
NAK=Decimal(360)/Decimal(27)
VIM=[('Ketu',7),('Venus',20),('Sun',6),('Moon',10),('Mars',7),('Rahu',18),('Jupiter',16),('Saturn',19),('Mercury',17)]
YOG=[('Mangala',1),('Pingala',2),('Dhanya',3),('Bhramari',4),('Bhadrika',5),('Ulka',6),('Siddha',7),('Sankata',8)]
EPOCH=datetime(1970,1,1,tzinfo=timezone.utc)

def read(p):return json.loads((ROOT/p).read_text(encoding='utf-8'))
def epoch_ms(iso):
    d=datetime.fromisoformat(iso.replace('Z','+00:00'))
    x=d-EPOCH
    return Decimal(x.days)*DAY+Decimal(x.seconds*1000+x.microseconds//1000)

def ms_string(ms):return str(ms.quantize(Decimal('0.000001')))

def children(start,end,parent_years,start_idx,lords,denom,birth):
    cur=start
    periods=[]
    for j in range(len(lords)):
        idx=(start_idx+j)%len(lords)
        name,full=lords[idx]
        duration=parent_years*Decimal(full)/Decimal(denom)*YEAR_MS
        nxt=end if j==len(lords)-1 else cur+duration
        if nxt>birth:
            periods.append({'lord':name,'startMs':ms_string(max(cur,birth)),
                            'endMs':ms_string(nxt)})
        cur=nxt
    return periods

def model(moon,birth,lords,denom,lord_at_birth,limit):
    nak_idx=int(moon/NAK)
    elapsed=moon/NAK-Decimal(nak_idx)
    idx=lord_at_birth(nak_idx)
    first_full=Decimal(lords[idx][1])
    remaining=(Decimal(1)-elapsed)*first_full
    nominal_start=birth-elapsed*first_full*YEAR_MS
    first_end=birth+remaining*YEAR_MS
    out=[]
    previous=first_end
    for i in range(limit):
        m_idx=(idx+i)%len(lords)
        m_full=Decimal(lords[m_idx][1])
        start=birth if i==0 else previous
        nominal=nominal_start if i==0 else start
        end=first_end if i==0 else start+m_full*YEAR_MS
        antars=[]
        nom_a=nominal
        for j in range(len(lords)):
            a_idx=(m_idx+j)%len(lords)
            a_years=m_full*Decimal(lords[a_idx][1])/Decimal(denom)
            a_end=end if j==len(lords)-1 else nom_a+a_years*YEAR_MS
            if a_end>birth:
                prs=children(nom_a,a_end,a_years,a_idx,lords,denom,birth)
                antars.append({'lord':lords[a_idx][0],
                               'startMs':ms_string(max(nom_a,birth)),
                               'endMs':ms_string(a_end), 'pratyantar':prs})
            nom_a=a_end
        out.append({'lord':lords[m_idx][0], 'startMs':ms_string(start),
                    'endMs':ms_string(end), 'antars':antars})
        previous=end
    return out

rows=[]
for c in read('phase372SwissMoonDashaBirthReference.json')['cases']:
    rows.append((c['id'],'phase372_swiss',c['utc'],c['moonSiderealLongitudeDeg']))
for c in read('phase379SwissApparentMoonReference.json')['cases']:
    for mode in c['sidereal']:
        rows.append((c['id']+'_'+mode['mode'],'phase379_swiss_modes',c['utc'],mode['swissSiderealMoonDeg']))
for c in read('phase379SwissApparentMoonReference.json')['birthMoments']:
    rows.append((c['id'],'phase379_swiss_timezone',c['expectedUtc'],c['swissLahiriMoonDeg']))

cases=[]
for cid,src,utc,moon in rows:
    birth=epoch_ms(utc)
    angle=Decimal(str(moon))%Decimal(360)
    cases.append({'id':cid,'source':src,'utc':utc,'moonDeg':str(angle),
                  'birthUTCms':ms_string(birth),
                  'vimshottari':model(angle,birth,VIM,120,lambda n:n%9,3),
                  'yogini':model(angle,birth,YOG,36,lambda n:(n+3)%8,3)})

out={'source':'Python Decimal 46 digits from archived Phase372/379 Swiss lunar positions; independent date arithmetic, not Astronomy Engine parity',
     'yearDays':'365.2425', 'intervals':'half-open [start,end) UTC instants, nearest 1ms practical comparison',
     'cases':cases,
     'yearBasisComparisons':[
         {'offsetYears':n,'savanaDeltaDays':str(Decimal(n)*(Decimal(360)-YEAR)),
          'julianDeltaDays':str(Decimal(n)*(Decimal('365.25')-YEAR))}
         for n in [0,10,20,36,120]
     ]}
p=ROOT/'phase381IndependentDashaDatesReference.json'
p.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
print('Phase381 independent fixture:',len(cases),'Swiss-source birth cases; bytes:',p.stat().st_size)
