#!/usr/bin/env python3
"""Situatiebeeld: hourly snapshot of military aircraft and fires inside each conflict's zone.

Writes site/data/situation.json for the "Situatiebeeld" tab, and keeps a small state file
(SITUATION_STATE) between runs with short aircraft trails and the baselines used to tell
unusual activity from normal activity.

Sources
- Military aircraft: airplanes.live /v2/mil (no key; adsb.lol and adsb.fi as fallbacks). Only
  aircraft with their transponder on are visible: mostly NATO, rarely Russian or Iranian.
- Aircraft roles: plane-alert-db (sdr-enthusiasts, ODbL), matched on the ICAO hex code.
- Fires: NASA FIRMS VIIRS near-real-time, only when the FIRMS_MAP_KEY secret is set.

An aircraft or fire belongs to a conflict when it is inside that conflict's zone
(data/zones.json). Everything outside the zones is dropped.
"""
import csv
import io
import json
import math
import os
import statistics
import sys
import time
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = ROOT / "site" / "data" / "situation.json"
STATE = Path(os.environ.get("SITUATION_STATE") or ROOT / "build" / "situation_state.json")
FIRMS_KEY = os.environ.get("FIRMS_MAP_KEY", "").strip()
UA = "Mozilla/5.0 (compatible; DefensieTLDR/1.0; +https://github.com/)"
NOW = datetime.now(timezone.utc)
NOW_TS = int(NOW.timestamp())

AIRCRAFT_APIS = [("airplanes.live", "https://api.airplanes.live/v2/mil"),
                 ("adsb.lol", "https://api.adsb.lol/v2/mil"),
                 ("adsb.fi", "https://opendata.adsb.fi/api/v2/mil")]
PLANE_ALERT = "https://raw.githubusercontent.com/sdr-enthusiasts/plane-alert-db/main/plane-alert-db.csv"
FIRMS_SOURCES = ["VIIRS_SNPP_NRT", "VIIRS_NOAA20_NRT", "VIIRS_NOAA21_NRT"]
TRAIL_HOURS = 6
AIR_HISTORY_DAYS = 7
FIRE_HISTORY_DAYS = 21
FIRE_BASELINE_DAYS = 14
FIRE_CELL = 0.2       # degrees: grid for "has this spot burned recently?"
FIRE_CLUSTER = 0.1    # degrees: grid for the dots on the map
MAX_FIRES_PER_ZONE = 400
KEY_ROLES = ("tanker", "awacs", "isr", "drone", "bomber")


def log(*a):
    print("[situation]", *a, file=sys.stderr, flush=True)


def get(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def set_output(name, value):
    gh = os.environ.get("GITHUB_OUTPUT")
    if gh:
        with open(gh, "a", encoding="utf-8") as fh:
            fh.write(f"{name}={value}\n")
    log(f"{name}={value}")


# ------------------------------------------------------------------ zones
def circle(lat, lon, km, n=36):
    out = []
    for i in range(n + 1):
        a = 2 * math.pi * i / n
        dlat = km / 111.0 * math.sin(a)
        dlon = km / (111.0 * max(0.2, math.cos(math.radians(lat)))) * math.cos(a)
        out.append([round(lon + dlon, 3), round(lat + dlat, 3)])
    return out


def inside(lon, lat, ring):
    """Ray casting point-in-polygon for a [lon, lat] ring."""
    hit = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi) + xi:
            hit = not hit
        j = i
    return hit


def bbox(ring):
    xs, ys = [p[0] for p in ring], [p[1] for p in ring]
    return min(xs), min(ys), max(xs), max(ys)


def load_zones():
    cfg = json.loads((DATA / "zones.json").read_text(encoding="utf-8"))
    conflicts = json.loads((DATA / "conflicts.json").read_text(encoding="utf-8"))
    auto = DATA / "conflicts_auto.json"
    if auto.exists():
        try:
            known = {c["key"] for c in conflicts}
            conflicts += [c for c in json.loads(auto.read_text(encoding="utf-8")) if c.get("key") not in known]
        except Exception:  # noqa: BLE001
            pass
    status = {}
    try:
        status = json.loads((DATA / "state" / "status.json").read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        pass
    zones = {}
    for c in conflicts:
        if (status.get(c["key"]) or {}).get("status") == "ended":
            continue
        ring = cfg["zones"].get(c["key"]) or circle(c["lat"], c["lon"], cfg.get("default_radius_km", 300))
        zones[c["key"]] = {"ring": ring, "bbox": bbox(ring)}
    return zones


def zones_of(lon, lat, zones):
    return [k for k, z in zones.items()
            if z["bbox"][0] <= lon <= z["bbox"][2] and z["bbox"][1] <= lat <= z["bbox"][3] and inside(lon, lat, z["ring"])]


# --------------------------------------------------------------- aircraft
ROLE_RULES = [  # (role, words in type/tags/operator text, ICAO type codes); first match wins
    ("drone", ["uav", "unmanned", "drone", "global hawk", "reaper", "triton", "predator", "heron", "hermes",
               "bayraktar", "rq-", "mq-", "rpas"], {"Q4", "Q9", "Q1", "HRON", "TB2"}),
    ("tanker", ["tanker", "kc-", "mrtt", "voyager", "pegasus", "stratotanker", "extender", "air2air", "refuel"],
     {"K35R", "K35E", "K35A", "KC2"}),
    ("awacs", ["awacs", "aew", "early warning", "sentry", "wedgetail", "hawkeye", "globaleye", "erieye",
               "battle management", "e-3", "e-7", "e-2", "e-767"], {"E3TF", "E3CF", "E737", "E2", "E767"}),
    ("isr", ["rivet joint", "rc-135", "combat sent", "cobra ball", "poseidon", "orion", "atlantique", "sigint",
             "elint", "isr", "reconnaissance", "spyplane", "surveillance", "maritime patrol", "anti submarine", "asw",
             "artemis", "sentinel", "shadow r1", "u-2", "dragon lady", "ep-3", "e-8", "jstars", "airseeker", "covert",
             "eye in the sky", "one ping only"], {"R135", "P8", "P3", "U2", "E8", "EP3"}),
    ("bomber", ["bomber", "buff", "bone", "stratofortress", "lancer", "spirit", "b-52", "b-1", "b-2"],
     {"B52", "B1", "B2"}),
    ("fighter", ["fighter", "to fly fight and win", "multi role", "strike eagle", "danger zone", "f-16", "f-15",
                 "f-35", "eurofighter", "typhoon", "rafale", "gripen", "f/a-18", "hornet", "viper"],
     {"F16", "F15", "F35", "EUFI", "RFAL", "GRIF", "F18", "F18S", "F22"}),
    ("helicopter", ["helicopter", "chopper", "choppa", "whirly", "hubschrauber", "helikopter", "helicoptere",
                    "blackhawk", "black hawk", "chinook", "huey", "twin rotor", "seahawk", "apache"],
     {"H60", "H47", "EC35", "H64", "NH90", "EH10", "AS32", "A139"}),
    ("transport", ["cargo", "airlift", "transport", "globemaster", "heavy duty", "hercules", "atlas", "a400",
                   "c-17", "c-130", "c-5", "galaxy", "heavy lift", "spartan", "casa", "embassy support", "vip"],
     {"C17", "C130", "C30J", "A400", "C5M", "C27J", "C295", "CN35"}),
]


def load_plane_alert():
    try:
        raw = get(PLANE_ALERT, timeout=60).decode("utf-8", "replace")
    except Exception as ex:  # noqa: BLE001
        log(f"plane-alert-db failed: {ex}")
        return {}
    db = {}
    for row in csv.DictReader(io.StringIO(raw)):
        hx = (row.get("$ICAO") or "").strip().lower()
        if hx:
            db[hx] = {"op": row.get("$Operator") or "", "type": row.get("$Type") or "",
                      "tc": row.get("$ICAO Type") or "", "cat": row.get("Category") or "",
                      "tags": " ".join(row.get(k) or "" for k in ("$Tag 1", "$#Tag 2", "$#Tag 3")),
                      "link": row.get("$#Link") or ""}
    log(f"plane-alert-db: {len(db)} aircraft")
    return db


def role_of(tc, text):
    text = text.lower()
    for role, words, codes in ROLE_RULES:
        if tc in codes or any(w in text for w in words):
            return role
    return "other"


def fetch_aircraft():
    for name, url in AIRCRAFT_APIS:
        try:
            data = json.loads(get(url, timeout=30))
            ac = data.get("ac") or data.get("aircraft") or []
            log(f"{name}: {len(ac)} military aircraft")
            return name, ac
        except Exception as ex:  # noqa: BLE001
            log(f"{name} failed: {ex}")
    return None, []


def aircraft(zones, prev_state):
    provider, raw = fetch_aircraft()
    if provider is None:
        return None, [], {}
    db = load_plane_alert() if raw else {}
    trails = prev_state.get("trails") or {}
    out, new_trails = [], {}
    cutoff = NOW_TS - TRAIL_HOURS * 3600
    for a in raw:
        lat, lon = a.get("lat"), a.get("lon")
        if lat is None or lon is None:
            lat, lon = a.get("rr_lat"), a.get("rr_lon")
        if lat is None or lon is None or (a.get("seen_pos") or 0) > 600:
            continue
        hx = (a.get("hex") or "").lower().lstrip("~")
        conf = zones_of(lon, lat, zones)
        if not conf or not hx:
            continue
        pa = db.get(hx) or {}
        tc = (pa.get("tc") or a.get("t") or "").upper()
        tname = pa.get("type") or a.get("desc") or tc
        op = pa.get("op") or a.get("ownOp") or ""
        role = role_of(tc, " ".join([tname, pa.get("tags", ""), pa.get("cat", ""), a.get("desc") or ""]))
        alt = a.get("alt_baro")
        trail = [p for p in trails.get(hx, []) if p[2] >= cutoff and p[2] < NOW_TS - 300]
        trail.append([round(lat, 3), round(lon, 3), NOW_TS])
        new_trails[hx] = trail
        out.append({"hex": hx, "call": (a.get("flight") or "").strip(), "reg": a.get("r") or "",
                    "tc": tc, "type": tname, "op": op, "role": role, "key": role in KEY_ROLES,
                    "conflicts": conf, "lat": round(lat, 3), "lon": round(lon, 3),
                    "alt": "ground" if alt == "ground" else (int(alt) if isinstance(alt, (int, float)) else None),
                    "gs": round(a["gs"]) if isinstance(a.get("gs"), (int, float)) else None,
                    "trk": round(a["track"]) if isinstance(a.get("track"), (int, float)) else None,
                    "sq": a.get("squawk") or "", "trail": trail[:-1], "in_db": bool(pa), "link": pa.get("link") or ""})
    log(f"aircraft in zones: {len(out)} ({sum(1 for x in out if x['key'])} in key roles)")
    return provider, out, new_trails


def air_activity(planes, zones, prev_state):
    """Count aircraft per zone now and compare with the median of the last 7 days of hourly snapshots."""
    hist = prev_state.get("air_hist") or {}
    out, new_hist = {}, {}
    cutoff = NOW_TS - AIR_HISTORY_DAYS * 86400
    for k in zones:
        now = [p for p in planes if k in p["conflicts"]]
        roles = {}
        for p in now:
            roles[p["role"]] = roles.get(p["role"], 0) + 1
        past = [h for h in hist.get(k, []) if h[0] >= cutoff]
        norm = statistics.median([h[1] for h in past]) if len(past) >= 24 else None
        key_now = sum(1 for p in now if p["key"])
        key_norm = statistics.median([h[2] for h in past]) if len(past) >= 24 else None
        out[k] = {"now": len(now), "norm": norm, "key_now": key_now, "key_norm": key_norm, "roles": roles,
                  "unusual": norm is not None and len(now) >= max(3, 2 * norm + 1),
                  "key_unusual": key_norm is not None and key_now >= max(2, 2 * key_norm + 1)}
        new_hist[k] = past + [[NOW_TS, len(now), key_now]]
    return out, new_hist


# ------------------------------------------------------------------ fires
def fetch_fires(zone, days):
    w, s, e, n = zone["bbox"]
    area = f"{w:.2f},{s:.2f},{e:.2f},{n:.2f}"
    rows, ok = [], False
    for src in FIRMS_SOURCES:
        url = f"https://firms.modaps.eosdis.nasa.gov/api/area/csv/{FIRMS_KEY}/{src}/{area}/{days}"
        try:
            text = get(url, timeout=60).decode("utf-8", "replace")
        except Exception as ex:  # noqa: BLE001
            log(f"FIRMS {src} failed: {str(ex).replace(FIRMS_KEY, '***')}")
            continue
        if not text.startswith("latitude"):
            log(f"FIRMS {src}: {text[:120]!r}")
            continue
        ok = True
        rows += list(csv.DictReader(io.StringIO(text)))
        time.sleep(0.5)
    return ok, rows


def fire_time(r):
    try:
        t = (r.get("acq_time") or "0").zfill(4)
        return datetime.strptime(f"{r['acq_date']} {t}", "%Y-%m-%d %H%M").replace(tzinfo=timezone.utc)
    except Exception:  # noqa: BLE001
        return None


def cell(lat, lon, size):
    return f"{math.floor(lat / size) * size:.2f},{math.floor(lon / size) * size:.2f}"


def fires(zones, prev_state):
    """Fire clusters per zone. A cluster is 'unusual' when its spot (0.2° cell) had fires on at most 2 of
    the previous 14 days, so recurring farm and gas-flare fires don't drown out new ones."""
    if not FIRMS_KEY:
        return {"ok": False, "reason": "no_key"}, [], {}, prev_state.get("fire_cells") or {}, prev_state.get("fire_days") or {}
    cells = prev_state.get("fire_cells") or {}     # zone -> {cell: [dates]}
    days_hist = prev_state.get("fire_days") or {}  # zone -> {date: count}
    today = NOW.date()
    window_start = NOW - timedelta(hours=24)
    out, activity, any_ok = [], {}, False
    for k, z in zones.items():
        zc, zd = cells.get(k, {}), days_hist.get(k, {})
        seed = len(zd) < 4
        ok, rows = fetch_fires(z, 5 if seed else 2)  # the area API serves at most 5 days
        if not ok:
            continue
        any_ok = True
        seen, recent = set(), []
        per_date = {}
        for r in rows:
            try:
                lat, lon = float(r["latitude"]), float(r["longitude"])
            except (KeyError, ValueError):
                continue
            if (r.get("confidence") or "").lower() in ("l", "low"):
                continue
            ft = fire_time(r)
            if ft is None or not inside(lon, lat, z["ring"]):
                continue
            uid = (round(lat, 3), round(lon, 3), r.get("acq_date"), r.get("acq_time"))
            if uid in seen:
                continue
            seen.add(uid)
            d = r["acq_date"]
            per_date[d] = per_date.get(d, 0) + 1
            if ft >= window_start:
                recent.append((lat, lon, ft, float(r.get("frp") or 0), r.get("daynight") or ""))
            else:
                dates = zc.setdefault(cell(lat, lon, FIRE_CELL), [])
                if d not in dates:
                    dates.append(d)
        for d, n in per_date.items():
            zd[d] = max(zd.get(d, 0), n)
        # baseline check per cell, before today's fires are added to the history
        base_from = (today - timedelta(days=FIRE_BASELINE_DAYS)).isoformat()
        recent_days = {ft.date().isoformat() for _, _, ft, _, _ in recent}
        has_base = len([d for d in zd if d < min(recent_days or {today.isoformat()})]) >= 4
        clusters = {}
        for lat, lon, ft, frp, dn in recent:
            ck = cell(lat, lon, FIRE_CLUSTER)
            c = clusters.setdefault(ck, {"lat": 0.0, "lon": 0.0, "n": 0, "frp": 0.0, "t": ft, "base": cell(lat, lon, FIRE_CELL)})
            c["lat"] += lat
            c["lon"] += lon
            c["n"] += 1
            c["frp"] = max(c["frp"], frp)
            c["t"] = max(c["t"], ft)
        zone_out = []
        for ck, c in clusters.items():
            past = [d for d in zc.get(c["base"], []) if base_from <= d and d not in recent_days]
            unusual = has_base and len(past) <= 2 and (c["n"] >= 2 or c["frp"] >= 20)
            zone_out.append({"conflict": k, "lat": round(c["lat"] / c["n"], 3), "lon": round(c["lon"] / c["n"], 3),
                             "n": c["n"], "frp": round(c["frp"], 1), "t": c["t"].strftime("%Y-%m-%dT%H:%MZ"),
                             "unusual": unusual, "past_days": len(past)})
        zone_out.sort(key=lambda f: (not f["unusual"], -f["frp"]))
        out += zone_out[:MAX_FIRES_PER_ZONE]
        # now add today's fires to the cell history
        for lat, lon, ft, _, _ in recent:
            dates = zc.setdefault(cell(lat, lon, FIRE_CELL), [])
            if ft.date().isoformat() not in dates:
                dates.append(ft.date().isoformat())
        # prune
        old = (today - timedelta(days=FIRE_HISTORY_DAYS)).isoformat()
        cells[k] = {c: [d for d in ds if d >= old] for c, ds in zc.items() if any(d >= old for d in ds)}
        days_hist[k] = {d: n for d, n in zd.items() if d >= old}
        prev_days = [n for d, n in days_hist[k].items() if d < today.isoformat()][-FIRE_BASELINE_DAYS:]
        norm = statistics.median(prev_days) if len(prev_days) >= 5 else None
        activity[k] = {"now": len(recent), "norm": norm, "clusters": len(clusters),
                       "unusual_clusters": sum(1 for f in zone_out if f["unusual"]), "baseline": has_base,
                       "unusual": norm is not None and len(recent) >= max(10, 1.8 * norm)}
        log(f"fires {k}: {len(recent)} in 24h, {len(clusters)} clusters, {activity[k]['unusual_clusters']} unusual")
    return {"ok": any_ok, "reason": None if any_ok else "failed"}, out, activity, cells, days_hist


# ------------------------------------------------------------------- main
def main():
    zones = load_zones()
    try:
        prev_state = json.loads(STATE.read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        prev_state = {}
    provider, planes, trails = aircraft(zones, prev_state)
    air_act, air_hist = air_activity(planes, zones, prev_state) if provider else ({}, prev_state.get("air_hist") or {})
    fire_status, fire_list, fire_act, fire_cells, fire_days = fires(zones, prev_state)
    if provider is None and not fire_status["ok"]:
        log("no aircraft and no fire data; keeping the previous snapshot")
        set_output("changed", "false")
        return
    activity = {k: {"air": air_act.get(k), "fires": fire_act.get(k)} for k in zones}
    out = {
        "generated": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "sources": {"aircraft": {"ok": provider is not None, "provider": provider, "count": len(planes)},
                    "fires": fire_status},
        "zones": {k: z["ring"] for k, z in zones.items()},
        "activity": activity,
        "aircraft": planes,
        "fires": fire_list,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    STATE.parent.mkdir(parents=True, exist_ok=True)
    STATE.write_text(json.dumps({"trails": trails, "air_hist": air_hist, "fire_cells": fire_cells,
                                 "fire_days": fire_days}, separators=(",", ":")), encoding="utf-8")
    log(f"wrote {OUT} ({OUT.stat().st_size // 1024} KB) and {STATE} ({STATE.stat().st_size // 1024} KB)")
    set_output("changed", "true")


if __name__ == "__main__":
    main()
