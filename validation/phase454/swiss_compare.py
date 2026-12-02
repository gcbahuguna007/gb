#!/usr/bin/env python3
"""Independent QA only. Never substitutes Swiss Ephemeris results into app.

Reads published 2026 reference entries captured by the previous independent QA,
recalculates 12 ingress instants with Swiss Ephemeris/Moshier Lahiri, and
optionally compares actual app-exported instants if the dependency-backed
TypeScript export was run. Does NOT claim the app has passed when no app data.
"""
from __future__ import annotations
import argparse
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'validation/phase451/independent_verification_2026.json'

def norm(deg: float) -> float:
    return (deg + 180) % 360 - 180

def independent_ingress(swe, target: float, published_local: str) -> datetime:
    local = datetime.strptime(published_local, '%Y-%m-%d %H:%M').replace(tzinfo=ZoneInfo('Asia/Kolkata'))
    centre = local.astimezone(timezone.utc)
    def residual(dt: datetime) -> float:
        jd = swe.julday(dt.year, dt.month, dt.day, dt.hour + dt.minute / 60 + dt.second / 3600 + dt.microsecond / 3.6e9)
        xyz, _ = swe.calc_ut(jd, swe.SUN, swe.FLG_MOSEPH | swe.FLG_SIDEREAL)
        return norm(xyz[0] - target)
    lo, hi = centre - timedelta(days=3), centre + timedelta(days=3)
    if not residual(lo) < 0 < residual(hi):
        raise RuntimeError('Ingress bracket does not encompass root; do not use a made-up event')
    for _ in range(45):
        mid = lo + (hi - lo) / 2
        if residual(mid) < 0: lo = mid
        else: hi = mid
    return (lo + (hi - lo) / 2).astimezone(timezone.utc)

def run(app_results=None):
    try:
        import swisseph as swe
    except ImportError as e:
        raise SystemExit('INCOMPLETE: pyswisseph is not installed; comparison was not performed.') from e
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    references=json.loads(SOURCE.read_text(encoding='utf-8'))['ingress']
    app_by_target={}
    if app_results:
        for row in json.loads(Path(app_results).read_text(encoding='utf-8'))['ingress']:
            app_by_target[int(row['target_sidereal_degrees'])]=int(row['utc_ms'])
    results=[]
    for ref in references:
        target=int(ref['target_sidereal_degrees'])
        root=independent_ingress(swe,target,ref['published'])
        pub=datetime.strptime(ref['published'],'%Y-%m-%d %H:%M').replace(tzinfo=ZoneInfo('Asia/Kolkata'))
        diff=round(abs((root-pub).total_seconds())/60,2)
        row={'target_sidereal_degrees':target,'published_local':ref['published'],
             'swiss_utc':root.isoformat(),'swiss_local':root.astimezone(ZoneInfo('Asia/Kolkata')).strftime('%Y-%m-%d %H:%M:%S'),
             'published_difference_minutes':diff,'swiss_published_date_match':root.astimezone(ZoneInfo('Asia/Kolkata')).date()==pub.date(),
             'app_status':'NOT_RUN', 'app_difference_minutes':None}
        if target in app_by_target:
            app_diff=round(abs(root.timestamp()*1000-app_by_target[target])/60000,3)
            row['app_status']='WITHIN_20_MIN' if app_diff<=20 else 'DIFF_OVER_20_MIN'
            row['app_difference_minutes']=app_diff
        results.append(row)
    out={'source':'pyswisseph Swiss Ephemeris using Moshier, Lahiri; QA-only. No astronomical output injected into app.',
         'reference':'Drik Panchang 2026 Delhi 12-Sankranti calendar (captured Phase451).',
         'independent_checks':len(results),'app_comparison':'COMPARED' if app_results else 'NOT_RUN - install npm deps and export app engine first',
         'ingress':results}
    dest=ROOT/'validation/phase454/independent_swiss_2026.json'
    dest.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'independent':len(results),'published_date_matches':sum(r['swiss_published_date_match'] for r in results),
       'max_difference_published_minutes':max(r['published_difference_minutes'] for r in results),
       'app_comparison':out['app_comparison']},ensure_ascii=False))
    if len(results)!=12 or not all(r['swiss_published_date_match'] for r in results): raise SystemExit(2)
    if app_results and any(r['app_status']!='WITHIN_20_MIN' for r in results): raise SystemExit(3)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--app-json',help='Actual app engine export JSON; if absent app is explicitly unverified.')
    args=ap.parse_args()
    run(args.app_json)
