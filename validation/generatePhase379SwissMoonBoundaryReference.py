"""Independent Swiss/Moshier 2.10.03 reference for Phase379 lunar position.

Generates crossing times of 108 lunar-pada cusps spanning one lunar zodiac
revolution in Nov/Dec 2026. For every cusp, saves positions 30 seconds
before and after, avoiding ambiguity at a floating-point exact boundary.
This does NOT execute the application or certify Astronomy Engine parity.
"""
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
import swisseph as swe

START = swe.julday(2026, 11, 1, 0)
SPAN = 360 / 108
FLAGS = swe.FLG_MOSEPH | swe.FLG_SIDEREAL
swe.set_sid_mode(swe.SIDM_LAHIRI)

def moon(jd):
    return swe.calc_ut(jd, swe.MOON, FLAGS)[0][0] % 360

def unwrap_after(value, start_value):
    return ((value - start_value + 540) % 360) - 180

def as_iso(jd):
    return (datetime(2000, 1, 1, 12, tzinfo=timezone.utc)
            + timedelta(days=jd - 2451545.0)).isoformat(timespec='milliseconds').replace('+00:00', 'Z')

def generate():
    events=[]
    step=0.055
    prev_t=START
    prev_l=moon(prev_t)
    prev_u=prev_l
    while len(events) < 108:
        new_t=prev_t+step
        new_l=moon(new_t)
        new_u=prev_u+unwrap_after(new_l, prev_l)
        lower=int(prev_u // SPAN)+1
        upper=int(new_u // SPAN)
        for boundary in range(lower, upper+1):
            target=boundary*SPAN
            low,high=prev_t,new_t
            for _ in range(45):
                mid=(low+high)/2
                mid_u=prev_u+unwrap_after(moon(mid),prev_l)
                if mid_u < target: low=mid
                else: high=mid
            center=(low+high)/2
            rootlong=moon(center)
            samples=[]
            for seconds, suffix in [(-30,'before'),(30,'after')]:
                jd=center+seconds/86400
                lng=moon(jd)
                padaIndex=int((lng / SPAN)) % 108
                nakshatraIndex=int(lng/(360/27)) % 27
                samples.append({
                    'when':suffix,
                    'utc':as_iso(jd),
                    'siderealMoonDeg':round(lng,12),
                    'nakshatraIndex':nakshatraIndex,
                    'padaSector':padaIndex,
                    'pada':padaIndex%4+1,
                    'arcsecondsFromCusp':round(abs(((lng - (boundary%108)*SPAN+540)%360)-180)*3600,6)
                })
            events.append({
                'index':len(events)+1,
                'boundarySector':boundary%108,
                'nakshatraBoundary':boundary%4==0,
                'utcCrossingApprox':as_iso(center),
                'moonDegAtCrossing':round(rootlong,12),
                'samples':samples
            })
            if len(events)==108: break
        prev_t,prev_l,prev_u=new_t,new_l,new_u
        assert new_t-START<35, 'Could not find all 108 lunar-pada cusps in 35 days'
    return {
        'source':'PySwissEph 2.10.03 Moshier; geocentric sidereal Lahiri, independent of app',
        'scope':'108 lunar-pada cusp crossings, 30-second bracketing; lunar app engine not executed',
        'flags':FLAGS,
        'cuspCount':108,
        'samplingSeconds':[-30,30],
        'cases':events
    }

if __name__=='__main__':
    path=Path(__file__).with_name('phase379SwissMoonBoundaryReference.json')
    result=generate()
    path.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print('Cusp count:',len(result['cases']))
    print('First:',result['cases'][0]['utcCrossingApprox'])
    print('Last:',result['cases'][-1]['utcCrossingApprox'])
