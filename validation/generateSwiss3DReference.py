"""OPTIONAL DEVELOPMENT AUDIT: extract small Swiss Ephemeris reference samples.

This script is not called by the app. Requires separately installed
`pyswisseph` (Swiss Ephemeris AGPL/professional license); it is NOT included
in the deliverable ZIP. The generated samples use explicit built-in MOSEPH,
not a Swiss compressed ephemeris or JPL DE441. The generated numbers are
limited reference test fixtures, not a redistribution of ephemeris files.

Run from project root:
  PYTHONPATH=/path/to/swiss-audit-py python validation/generateSwiss3DReference.py
"""

import datetime as dt
import json
from pathlib import Path

import swisseph as swe


DATES = [
    "1600-01-01T12:00:00Z", "1750-05-19T06:15:00Z",
    "1850-09-12T22:45:00Z", "1900-01-01T12:00:00Z",
    "1947-08-15T00:00:00Z", "2000-01-01T12:00:00Z",
    "2026-11-07T06:30:00Z", "2100-12-31T09:00:00Z",
]

# An additional 25 years×4 modes are deliberately OFF the separate
# 25-year-on-1-January interpolation calibration grid used by the app.
AYANAMSHA_DATES = DATES + [
    f"{year}-07-19T18:27:00Z" for year in range(1605, 2086, 20)
]

LOCATIONS = [
    ("Equator", 0.0, 0.0),
    ("New Delhi", 28.6139, 77.209),
    ("Sydney", -33.8688, 151.2093),
    ("London", 51.5074, -0.1278),
    ("Faroe Islands", 62.0, -6.8),
    ("Near polar circle", 65.9, 30.0),
    ("Beyond polar circle", 70.0, 20.0),
]

BODIES = (
    ("sun", swe.SUN), ("moon", swe.MOON), ("mars", swe.MARS),
    ("mercury", swe.MERCURY), ("jupiter", swe.JUPITER),
    ("venus", swe.VENUS), ("saturn", swe.SATURN),
    ("rahu", swe.TRUE_NODE),
)

AYANAMSHA_MODES = (
    ("Lahiri", swe.SIDM_LAHIRI),
    ("Raman", swe.SIDM_RAMAN),
    ("KP_Old", swe.SIDM_KRISHNAMURTI),
    ("KP_New", swe.SIDM_KRISHNAMURTI_VP291),
)

# Publicly documented Rodden-AA birth times. Case histories and evidence
# citations are maintained in validation/publicBtrNadiCases.ts. This optional
# independent generator knows only the astronomical birth moment, not events.
PUBLIC_BIRTHS = (
    ("barack-obama", "1961-08-05T05:24:00Z"),
    ("elizabeth-ii", "1926-04-21T01:40:00Z"),
)


def jd_ut(iso):
    date = dt.datetime.fromisoformat(iso.replace("Z", "+00:00"))
    hour = date.hour + date.minute / 60 + date.second / 3600
    return swe.julday(date.year, date.month, date.day, hour)


def snapshot(iso, name, lat, lon):
    jd = jd_ut(iso)
    eps = swe.calc_ut(jd, swe.ECL_NUT, swe.FLG_MOSEPH)[0][0]
    # Placidus *cusps* are undefined beyond the polar circle, but its Swiss
    # 3-D `house_pos` can still give a position there. Derive ARMC directly.
    armc = (swe.sidtime(jd) * 15 + lon) % 360
    entries = []
    for planet, body in BODIES:
        coords, retflag = swe.calc_ut(jd, body, swe.FLG_MOSEPH | swe.FLG_SPEED)
        elon, elat = coords[0], coords[1]
        position = swe.house_pos(armc, lat, eps, (elon, elat), b"P")
        entries.append({
            "planet": planet, "tropicalLongitude": round(elon, 10),
            "tropicalLatitude": round(elat, 10),
            "swissFractionalHouse": round(position, 10),
            "ephemerisReturnFlag": retflag,
        })
        if planet == "rahu":
            kelon = (elon + 180) % 360
            ketu_pos = swe.house_pos(armc, lat, eps, (kelon, -elat), b"P")
            entries.append({
                "planet": "ketu", "tropicalLongitude": round(kelon, 10),
                "tropicalLatitude": round(-elat, 10),
                "swissFractionalHouse": round(ketu_pos, 10),
                "ephemerisReturnFlag": retflag,
            })
    return {
        "utc": iso, "place": name, "geographicLatitude": lat,
        "geographicLongitude": lon, "jdUT": round(jd, 10),
        "armc": round(armc, 10), "trueObliquity": round(eps, 10),
        "planets": entries,
    }


def main():
    positions = [snapshot(day, *place) for day in DATES for place in LOCATIONS]
    ayan = []
    for day in AYANAMSHA_DATES:
        jd = jd_ut(day)
        for mode, sid_mode in AYANAMSHA_MODES:
            swe.set_sid_mode(sid_mode)
            # Compare mean ayanamsha to the app's mean reference; Swiss
            # otherwise includes short-period nutation in the returned value.
            retflags, value = swe.get_ayanamsa_ex_ut(jd, swe.FLG_MOSEPH | swe.FLG_NONUT)
            ayan.append({
                "utc": day, "jdUT": round(jd, 10),
                "mode": mode, "swissDegrees": round(value, 10),
                "siderealModeId": sid_mode, "returnFlag": retflags,
            })
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    public_birth_positions = []
    for case_id, birth_utc in PUBLIC_BIRTHS:
        jd = jd_ut(birth_utc)
        planets = []
        for planet, body in BODIES:
            coords, _ = swe.calc_ut(jd, body, swe.FLG_MOSEPH | swe.FLG_SIDEREAL)
            planets.append({"id": planet, "siderealLongitude": round(coords[0], 10)})
            if planet == "rahu":
                planets.append({"id": "ketu", "siderealLongitude": round((coords[0] + 180) % 360, 10)})
        public_birth_positions.append({
            "caseId": case_id, "utc": birth_utc,
            "siderealMode": "Lahiri", "planets": planets
        })
    data = {
        "sourceURL": "https://github.com/aloistr/swisseph",
        "methodURL": "https://www.astro.com/swisseph-download/doc/swephprg.pdf",
        "version": swe.version,
        "ephemerisMode": "SEFLG_MOSEPH (internal Moshier, without proprietary DE441 files)",
        "planetCount": len(BODIES) + 1,
        "siderealModeNames": [row[0] for row in AYANAMSHA_MODES],
        "licenseNotice": "Swiss Ephemeris source code is NOT bundled. A separate AGPL/professional installation is required to regenerate this limited numeric fixture.",
        "threeDimensionalHousePositions": positions,
        "historicalAyanamsha": ayan,
        "publicCaseBirthPositions": public_birth_positions,
    }
    target = Path(__file__).resolve().with_name("swiss3DAndHistoricalReference.json")
    target.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Generated {len(positions)} snapshots × 9 planets = {len(positions)*9} 3D house references; {len(ayan)} historical ayanamsha rows; {len(public_birth_positions)*9} real-case planets using {swe.version}")


if __name__ == "__main__":
    main()
