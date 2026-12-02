"""Generate previously unseen, independently computed Swiss MOSEPH snapshots.

Offline audit only, NOT application runtime or redistributable Swiss binary.
The test cases are fixed here before examining the app's calculated values.
Run: PYTHONPATH=../swiss-audit-py python3 validation/generatePhase8SwissHoldouts.py
"""
import datetime as dt
import json
from pathlib import Path

import swisseph as swe


# All coordinates are independent testing positions, not a person's private
# birth data. UTC avoids historical IANA localization uncertainty.
CASE_INPUTS = [
    ("1701-cape-town", "1701-04-09T05:32:00Z", -33.9249, 18.4241),
    ("1763-buenos-aires", "1763-12-21T18:45:00Z", -34.6037, -58.3816),
    ("1812-rome", "1812-03-04T21:17:00Z", 41.9028, 12.4964),
    ("1876-tokyo", "1876-07-17T02:06:00Z", 35.6762, 139.6503),
    ("1904-quito", "1904-10-04T10:34:00Z", -0.1807, -78.4678),
    ("1928-reykjavik", "1928-09-27T23:55:00Z", 64.1466, -21.9426),
    ("1964-oslo", "1964-04-02T17:43:00Z", 59.9139, 10.7522),
    ("1982-prince-william", "1982-06-21T20:03:00Z", 51.516, -0.175),
    ("1991-delhi", "1991-08-19T03:21:00Z", 28.6139, 77.209),
    ("2007-sao-paulo", "2007-02-03T13:52:00Z", -23.5505, -46.6333),
    ("2017-lagos", "2017-10-22T11:37:00Z", 6.5244, 3.3792),
    ("2024-fort-worth", "2024-04-08T18:41:00Z", 32.725, -97.321),
    ("2058-helsinki", "2058-05-11T06:49:00Z", 60.1699, 24.9384),
    ("2088-high-arctic", "2088-11-03T14:14:00Z", 67.5, 20.0),
]

BODIES = (
    ("sun", swe.SUN), ("moon", swe.MOON), ("mars", swe.MARS),
    ("mercury", swe.MERCURY), ("jupiter", swe.JUPITER),
    ("venus", swe.VENUS), ("saturn", swe.SATURN),
    ("rahu", swe.TRUE_NODE),
)
AYAN_MODES = (
    ("Lahiri", swe.SIDM_LAHIRI), ("Raman", swe.SIDM_RAMAN),
    ("KP_Old", swe.SIDM_KRISHNAMURTI),
    ("KP_New", swe.SIDM_KRISHNAMURTI_VP291),
)


def julday(iso):
    instant = dt.datetime.fromisoformat(iso.replace("Z", "+00:00"))
    return swe.julday(instant.year, instant.month, instant.day,
                      instant.hour + instant.minute / 60 + instant.second / 3600)


def generate():
    cases = []
    for case_id, iso, latitude, longitude in CASE_INPUTS:
        jd = julday(iso)
        eps = swe.calc_ut(jd, swe.ECL_NUT, swe.FLG_MOSEPH)[0][0]
        armc = (swe.sidtime(jd) * 15 + longitude) % 360
        ayan = []
        for name, sid_id in AYAN_MODES:
            swe.set_sid_mode(sid_id)
            _, deg = swe.get_ayanamsa_ex_ut(jd, swe.FLG_MOSEPH | swe.FLG_NONUT)
            ayan.append({"mode": name, "degrees": round(deg, 10)})
        swe.set_sid_mode(swe.SIDM_LAHIRI)
        positions = []
        for name, body in BODIES:
            tropical, _ = swe.calc_ut(jd, body, swe.FLG_MOSEPH)
            sidereal, _ = swe.calc_ut(jd, body, swe.FLG_MOSEPH | swe.FLG_SIDEREAL)
            positions.append({"id": name,
                              "siderealLongitude": round(sidereal[0], 10),
                              "tropicalLongitude": round(tropical[0], 10),
                              "tropicalLatitude": round(tropical[1], 10),
                              "placidus3D": round(swe.house_pos(armc, latitude, eps,
                                                               (tropical[0], tropical[1]), b"P"), 10)})
            if name == "rahu":
                k_long = (tropical[0] + 180) % 360
                k_lat = -tropical[1]
                positions.append({"id": "ketu",
                                  "siderealLongitude": round((sidereal[0] + 180) % 360, 10),
                                  "tropicalLongitude": round(k_long, 10),
                                  "tropicalLatitude": round(k_lat, 10),
                                  "placidus3D": round(swe.house_pos(armc, latitude, eps,
                                                                   (k_long, k_lat), b"P"), 10)})
        cases.append({"id": case_id, "utc": iso, "latitude": latitude,
                      "longitude": longitude, "jdUT": round(jd, 10),
                      "armc": round(armc, 10), "trueObliquity": round(eps, 10),
                      "ayanamsha": ayan, "planets": positions})
    return {"source": "Swiss Ephemeris pyswisseph 2.10.03, independently calculated",
            "referenceURL": "https://www.astro.com/swisseph/swephinfo_e.htm",
            "methodURL": "https://www.astro.com/swisseph-download/doc/swephprg.pdf",
            "version": swe.version,
            "ephemerisMode": "SEFLG_MOSEPH; offline internal Moshier; not DE441",
            "casesChosenBeforeOutcomes": True,
            "notice": "Swiss binary/library not bundled; numeric samples only for audit, licensing review required for redistribution",
            "cases": cases}


if __name__ == "__main__":
    output = Path(__file__).with_name("phase8SwissHoldoutReference.json")
    dataset = generate()
    output.write_text(json.dumps(dataset, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Generated {len(dataset['cases'])} independent cases / "
          f"{sum(len(case['planets']) for case in dataset['cases'])} nine-body rows / "
          f"{sum(len(case['ayanamsha']) for case in dataset['cases'])} ayanamsa rows")
