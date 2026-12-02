"""Optional, separate Swiss/Moshier numerical reference audit for JGB-031.

Requires independent installed pyswisseph (not shipped with application); this
script is not invoked at runtime, nor is its library/ephemeris redistributed.
Run from project root:
    python validation/verifyStage2SwissIndependent.py --write
    python validation/verifyStage2SwissIndependent.py --verify

A reference archive is not a comparison against the *built Android app*.
"""
import argparse
import datetime as dt
import json
import math
import hashlib
from pathlib import Path

import swisseph as swe

HERE = Path(__file__).resolve().parent
REFERENCE = HERE / 'STAGE2_SWISS_132_OFFLINE_REFERENCE.json'
PREVIOUS = HERE / 'phase262-astronomical-scenario-fixtures.json'
BODIES = [('sun', swe.SUN), ('moon', swe.MOON), ('mars', swe.MARS),
          ('mercury', swe.MERCURY), ('jupiter', swe.JUPITER),
          ('venus', swe.VENUS), ('saturn', swe.SATURN)]
PLACES = [
    ('Delhi', 28.6139, 77.209), ('London', 51.5074, -0.1278),
    ('New_York', 40.7128, -74.0060), ('Sydney', -33.8688, 151.2093),
    ('Tokyo', 35.6762, 139.6503), ('Kathmandu', 27.7172, 85.3240),
    ('Cape_Town', -33.9249, 18.4241), ('Santiago', -33.4489, -70.6693),
    ('Nairobi', -1.2864, 36.8172), ('Auckland', -36.8509, 174.7645),
    ('Rome', 41.9028, 12.4964), ('Singapore', 1.3521, 103.8198)
]
YEARS = [1800, 1850, 1900, 1947, 1975, 1999, 2000, 2010, 2026, 2050, 2100]


def jd_utc(timestamp):
    instant = dt.datetime.fromisoformat(timestamp.replace('Z', '+00:00'))
    hour = (instant.hour + instant.minute / 60 + instant.second / 3600)
    return swe.julday(instant.year, instant.month, instant.day, hour)


def distance(a, b):
    difference = abs((a-b) % 360)
    return min(difference, 360-difference)


def positions(timestamp, latitude, longitude):
    jd = jd_utc(timestamp)
    flags = swe.FLG_MOSEPH | swe.FLG_SIDEREAL
    planets = {}
    for name, num in BODIES:
        planets[name] = round(swe.calc_ut(jd, num, flags)[0][0], 9)
    for mode, num in [('mean', swe.MEAN_NODE), ('true', swe.TRUE_NODE)]:
        rahu = swe.calc_ut(jd, num, flags)[0][0]
        planets[f'rahu_{mode}'] = round(rahu, 9)
        planets[f'ketu_{mode}'] = round((rahu+180)%360, 9)
    asc = swe.houses_ex(jd, latitude, longitude, b'P', swe.FLG_SIDEREAL)[1][0]
    return dict(utc=timestamp, latitude=latitude, longitude=longitude,
                lagnaLongitudeSidereal=round(asc, 9),
                planets=planets)


def build_reference():
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    samples = []
    for i, year in enumerate(YEARS):
        for j, (name, lat, lon) in enumerate(PLACES):
            # 132 non-personal synthetic UTC/place combinations.
            month = (i+j) % 12 + 1
            day = 1 + (i * 2 + j * 3) % 24
            hour = (i * 7 + j * 11) % 24
            minute = (i * 13 + j * 5) % 60
            iso = f'{year:04d}-{month:02d}-{day:02d}T{hour:02d}:{minute:02d}:00Z'
            samples.append(dict(id=f'SWISS_{year}_{name}', **positions(iso, lat, lon)))
    return {'format': 'jgb-stage2-independent-swiss-reference-v1',
            'swissVersion': str(swe.version), 'engine': 'pyswisseph MOSEPH + sidereal Lahiri',
            'licenseNote': 'Numerical references only; external Swiss library and ephemeris not included.',
            'validationScope': 'INDPENDENT_REFERENCE_ONLY_NOT_APPLICATION_REGRESSION',
            'containsPersonalData': False, 'count': len(samples), 'samples': samples}


def verify_prior_four():
    original = json.loads(PREVIOUS.read_text(encoding='utf8'))
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    worst = 0
    count = 0
    for chart in original['samples']:
        actual = positions(chart['utc'], chart['latitude'], chart['longitude'])
        worst = max(worst, distance(actual['lagnaLongitudeSidereal'], chart['lagnaLongitudeSidereal']))
        count += 1
        for p in chart['planets']:
            expected = p['longitude']
            observed = actual['planets'][p['id']]
            delta = distance(observed, expected)
            worst = max(worst, delta)
            count += 1
            if delta > 1e-6:
                raise AssertionError(f"Previous Swiss fixture differs: {chart['id']} {p['id']} {delta:.10f}°")
    if worst > 1e-6:
        raise AssertionError(f'Legacy Swiss fixture mismatch {worst}°')
    return count, worst


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--write', action='store_true')
    p.add_argument('--verify', action='store_true')
    options = p.parse_args()
    legacy_count, worst = verify_prior_four()
    current = build_reference()
    if len(current['samples']) != 132:
        raise AssertionError('Independent reference must contain 132 cases')
    canonical = json.dumps(current, indent=2, ensure_ascii=False, sort_keys=True) + '\n'
    if options.write:
        REFERENCE.write_text(canonical, encoding='utf8')
    if options.verify:
        stored = json.loads(REFERENCE.read_text(encoding='utf8'))
        if stored != current:
            raise AssertionError('Numerical Swiss reference differs from current installed Swiss calculations')
    print(json.dumps({'swiss':str(swe.version),'legacyReferenceValuesCompared':legacy_count,
       'maxLegacyDifferenceDegrees':worst,'independentNonPersonalReferenceCases':132,
       'externalAppCalculationsCompared':0,'mode':'write' if options.write else 'verify' if options.verify else 'inspect',
       'storedReferenceSHA256':hashlib.sha256(canonical.encode()).hexdigest()}, ensure_ascii=False))

if __name__ == '__main__': main()
