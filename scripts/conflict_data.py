"""Daily figures per conflict: losses (Ukraine, Gaza) and occupied territory (Ukraine).

Every function returns None on failure, so the site still builds when a source is down.
"""
import gzip
import io
import json
import sys
import urllib.request
from datetime import date

UA = "Mozilla/5.0 (compatible; DefensieTLDR/1.0)"
UKR_DATA = "https://raw.githubusercontent.com/PetroIvaniuk/2022-Ukraine-Russia-War-Dataset/main/data/"
DEEPSTATE = "https://raw.githubusercontent.com/cyterat/deepstate-map-data/main/deepstate-map-data.geojson.gz"
GAZA = "https://data.techforpalestine.org/api/v2/casualties_daily.min.json"

UKRAINE_KM2 = 603_628          # total area of Ukraine incl. Crimea
PRE_INVASION_KM2 = 43_000      # approx. occupied before 24 Feb 2022 (Crimea ~27,000 + parts of Donbas ~16,000)

# General Staff categories -> our keys (order = display order)
UKR_CATS = [
    ("personnel", "personnel"), ("tank", "tank"), ("APC", "apc"), ("field artillery", "artillery"),
    ("MRL", "mrl"), ("anti-aircraft warfare", "air_defence"), ("aircraft", "aircraft"),
    ("helicopter", "helicopter"), ("drone", "drone"), ("naval ship", "ship"), ("submarines", "submarine"),
    ("cruise missiles", "cruise_missile"), ("vehicles and fuel tanks", "vehicle"),
    ("ground robotic systems", "ground_robot"), ("special equipment", "special"),
]
def log(*a):
    print(*a, file=sys.stderr, flush=True)


def get(url, timeout=60):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def ukraine_losses():
    try:
        eq = json.loads(get(UKR_DATA + "russia_losses_equipment.json"))
        pe = json.loads(get(UKR_DATA + "russia_losses_personnel.json"))
    except Exception as ex:  # noqa: BLE001
        log(f"ukraine losses failed: {ex}")
        return None
    eq.sort(key=lambda r: r["date"])
    pe.sort(key=lambda r: r["date"])
    last, prev = eq[-1], (eq[-2] if len(eq) > 1 else {})
    plast, pprev = pe[-1], (pe[-2] if len(pe) > 1 else {})
    cats = []
    for src, key in UKR_CATS:
        if key == "personnel":
            total, before = plast.get("personnel"), pprev.get("personnel")
        else:
            total, before = last.get(src), prev.get(src)
        if total is None:
            continue
        cats.append({"key": key, "total": total, "d24": (total - before) if before is not None else None})
    confirmed = warspotting()
    # personnel per day over the last 30 days, for a small chart
    trend = [[r["date"], r["personnel"] - p["personnel"]] for p, r in zip(pe[-31:-1], pe[-30:])]
    return {"date": last["date"], "categories": cats, "confirmed": confirmed, "personnel_trend": trend,
            "sources": [
                {"name": "General Staff of the Armed Forces of Ukraine (via PetroIvaniuk dataset)",
                 "url": "https://github.com/PetroIvaniuk/2022-Ukraine-Russia-War-Dataset"},
                {"name": "WarSpotting (visually confirmed)", "url": "https://ukr.warspotting.net/"}]}


def warspotting():
    """Visually confirmed Russian losses per equipment type. Response shape is parsed defensively."""
    try:
        raw = json.loads(get("https://ukr.warspotting.net/api/stats/russia/", 30))
    except Exception as ex:  # noqa: BLE001
        log(f"warspotting failed: {ex}")
        return None
    log("warspotting shape:", json.dumps(raw)[:400])
    rows = None
    stack = [raw]
    while stack and rows is None:  # find the first list of objects
        x = stack.pop(0)
        if isinstance(x, list) and x and all(isinstance(i, dict) for i in x):
            rows = x
        elif isinstance(x, dict):
            stack.extend(x.values())
    if not rows:
        return None
    out = []
    for r in rows:
        name = next((v for k, v in r.items() if isinstance(v, str) and k.lower() in ("type", "name", "type_name", "category")), None)
        if name is None:
            name = next((v for v in r.values() if isinstance(v, str)), None)
        nums = {k.lower(): v for k, v in r.items() if isinstance(v, int)}
        total = nums.get("count", nums.get("total", nums.get("losses", next(iter(nums.values()), None))))
        d24 = next((v for k, v in nums.items() if "24" in k or "last" in k or "new" in k), None)
        if name and total is not None:
            out.append({"type": name, "total": total, "d24": d24})
    out.sort(key=lambda r: -r["total"])
    return out[:14] or None


def gaza():
    try:
        rows = json.loads(get(GAZA))
    except Exception as ex:  # noqa: BLE001
        log(f"gaza failed: {ex}")
        return None
    rows = [r for r in rows if r.get("report_date")]
    rows.sort(key=lambda r: r["report_date"])
    last = rows[-1]

    def pick(*keys):
        for k in keys:
            if isinstance(last.get(k), (int, float)):
                return int(last[k])
        return None
    prev = rows[-2] if len(rows) > 1 else {}
    killed = pick("killed_cum", "ext_killed_cum")
    prev_k = prev.get("killed_cum") or prev.get("ext_killed_cum")
    return {"date": last["report_date"],
            "killed": killed,
            "injured": pick("injured_cum", "ext_injured_cum"),
            "children": pick("killed_children_cum", "ext_killed_children_cum"),
            "women": pick("killed_women_cum", "ext_killed_women_cum"),
            "d24": (killed - int(prev_k)) if killed is not None and prev_k else None,
            "sources": [{"name": "Gaza Ministry of Health (via Tech for Palestine)",
                         "url": "https://data.techforpalestine.org/docs/casualties-daily/"}]}


def territory(geojson_out):
    """Occupied area of Ukraine from the DeepStateMap archive; writes a simplified map layer."""
    try:
        from shapely import make_valid
        from shapely.geometry import mapping, shape
        from shapely.ops import transform
        from pyproj import Transformer
        data = json.load(io.TextIOWrapper(gzip.GzipFile(fileobj=io.BytesIO(get(DEEPSTATE, 180))), "utf-8"))
    except Exception as ex:  # noqa: BLE001
        log(f"territory failed: {ex}")
        return None
    to_m = Transformer.from_crs("EPSG:4326", "+proj=laea +lat_0=48.5 +lon_0=31 +datum=WGS84 +units=m",
                                always_xy=True).transform
    by_date = {}
    for f in data.get("features", []):
        d = (f.get("properties") or {}).get("date")
        if d and f.get("geometry"):
            by_date[d] = f["geometry"]
    dates = sorted(by_date)
    if not dates:
        return None
    # Area series: daily for the last 400 days, weekly before that (keeps the file small)
    series = []
    for i, d in enumerate(dates):
        recent = i >= len(dates) - 400
        if recent or date.fromisoformat(d).weekday() == 0 or i == 0:
            g = make_valid(shape(by_date[d]))
            series.append([d, round(transform(to_m, g).area / 1e6)])
    area = dict(series)
    cur_d = dates[-1]
    cur = area[cur_d]

    def back(days):
        target = date.fromordinal(date.fromisoformat(cur_d).toordinal() - days).isoformat()
        cands = [d for d in area if d <= target]
        return (cands[-1], area[cands[-1]]) if cands else (None, None)

    changes = {}
    for label, days in (("d1", 1), ("d7", 7), ("d30", 30)):
        d, a = back(days)
        if a:
            changes[label] = {"from": d, "km2": cur - a, "pct": round((cur - a) / a * 100, 3)}
    # Map layer: current area (simplified) + changes over 7 days
    try:
        g_now = make_valid(shape(by_date[cur_d]))
        d7, _ = back(7)
        feats = [{"type": "Feature", "properties": {"kind": "occupied"},
                  "geometry": mapping(g_now.simplify(0.004, preserve_topology=True))}]
        if d7:
            g_old = make_valid(shape(by_date[d7]))
            for kind, diff in (("gained", g_now.difference(g_old)), ("lost", g_old.difference(g_now))):
                parts = [p for p in getattr(diff, "geoms", [diff]) if not p.is_empty
                         and transform(to_m, p).area > 0.3e6]
                for p in parts:
                    feats.append({"type": "Feature", "properties": {"kind": kind,
                                  "km2": round(transform(to_m, p).area / 1e6, 1)},
                                  "geometry": mapping(p.simplify(0.001, preserve_topology=True))})
        with open(geojson_out, "w", encoding="utf-8") as fh:
            json.dump({"type": "FeatureCollection", "date": cur_d, "features": feats}, fh, separators=(",", ":"))
    except Exception as ex:  # noqa: BLE001
        log(f"territory layer failed: {ex}")
    return {"date": cur_d, "km2": cur, "pct_of_ukraine": round(cur / UKRAINE_KM2 * 100, 2),
            "changes": changes,
            "since_invasion_km2": cur - PRE_INVASION_KM2,
            "pre_invasion_km2": PRE_INVASION_KM2,
            "series": series,
            "sources": [{"name": "DeepStateMap.Live (via cyterat/deepstate-map-data)",
                         "url": "https://deepstatemap.live/"}]}
