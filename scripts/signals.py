#!/usr/bin/env python3
"""Trendsignalen: sudden increases in news, fires or aircraft per conflict and per area, compared with normal.

Runs after every build (also the 15-minute news updates; it needs no network) and writes
site/data/signals.json. Inputs: site/data/news.json, site/data/situation.json, the fire history in
the situation state, and its own state (SIGNALS_STATE) with article counts per conflict per hour and
per area per day, so a baseline of 7 days builds up even though news.json only holds the last ~500 articles.

Signals
- news:    articles about a conflict in the last 24 hours against the median of the 7 days before.
- quiet:   far fewer articles than normal (a lull, a ceasefire, or a feed problem).
- place:   a town or area (0.5 degree cell) suddenly named by several articles from several sources.
- fires:   fires in the conflict zone in the last 24 hours against the median of the previous days,
           or several fire clusters on spots that normally do not burn.
- air:     more military aircraft (or more tankers, AWACS, drones) than normal in the zone.
- ships:   ship transits through a chokepoint (7-day average) far below or above the same week last
           year (or the 4 weeks before), from site/data/watch.json.
- link:    connections: fires on spots that normally do not burn near a place in the news, and
           conflicts where two kinds of signals rise at the same time.

Strong signals (level 2 and 3) are also added to the Tijdlijn (site/data/events.json) once a day.
"""
import json
import math
import os
import statistics
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site" / "data"
OUT = SITE / "signals.json"
STATE = Path(os.environ.get("SIGNALS_STATE") or ROOT / "build" / "signals_state.json")
SIT_STATE = Path(os.environ.get("SITUATION_STATE") or ROOT / "build" / "situation_state.json")
NOW = datetime.now(timezone.utc)
HOUR_KEEP = 15 * 24
BASE_DAYS = 7
MIN_BASE_DAYS = 3
PLACE_CELL = 0.5
LINK_KM = 60
SEASONAL_FIRES = 300   # fires per day: above this a zone's fires are mostly farmland and bush

sys.path.insert(0, str(Path(__file__).resolve().parent))
import events  # noqa: E402


def log(*a):
    print("[signals]", *a, file=sys.stderr, flush=True)


def read(path, default):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return default


def km(a_lat, a_lon, b_lat, b_lon):
    p = math.pi / 180
    h = (math.sin((b_lat - a_lat) * p / 2) ** 2 +
         math.cos(a_lat * p) * math.cos(b_lat * p) * math.sin((b_lon - a_lon) * p / 2) ** 2)
    return 12742 * math.asin(math.sqrt(h))


def hour_key(dt):
    return dt.strftime("%Y-%m-%dT%H")


def parse(iso):
    return datetime.strptime(iso[:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=timezone.utc)


def level_for(ratio):
    return 3 if ratio >= 4 else 2 if ratio >= 2.5 else 1


# ------------------------------------------------------------------- history
def update_history(items, st):
    """Article counts per conflict per hour (and per area per day), merged with max() so articles that
    dropped out of news.json still count."""
    hours = st.setdefault("hours", {})
    places = st.setdefault("places", {})
    first = st.setdefault("first", hour_key(NOW))
    oldest_item = min((it["published"] for it in items), default=None)
    counts, pcounts, pnames = {}, {}, {}
    for it in items:
        hk = it["published"][:13]
        for k in it.get("conflicts") or []:
            counts.setdefault(k, {}).setdefault(hk, set()).add(it["id"])
        for p in it.get("places") or []:
            ck = f"{math.floor(p['lat'] / PLACE_CELL) * PLACE_CELL:.1f},{math.floor(p['lon'] / PLACE_CELL) * PLACE_CELL:.1f}"
            pcounts.setdefault(ck, {}).setdefault(it["published"][:10], set()).add(it["id"])
            pnames.setdefault(ck, {})[p["name"]] = pnames.setdefault(ck, {}).get(p["name"], 0) + 1
    for k, per in counts.items():
        h = hours.setdefault(k, {})
        for hk, ids in per.items():
            h[hk] = max(h.get(hk, 0), len(ids))
    for ck, per in pcounts.items():
        h = places.setdefault(ck, {})
        for d, ids in per.items():
            h[d] = max(h.get(d, 0), len(ids))
    # history only counts from the moment news.json covered it
    if oldest_item and oldest_item[:13] < first:
        st["first"] = oldest_item[:13]
    cut_h = hour_key(NOW - timedelta(hours=HOUR_KEEP))
    cut_d = (NOW - timedelta(days=15)).strftime("%Y-%m-%d")
    st["hours"] = {k: {hk: n for hk, n in v.items() if hk >= cut_h} for k, v in hours.items()}
    st["places"] = {ck: {d: n for d, n in v.items() if d >= cut_d} for ck, v in places.items() if any(d >= cut_d for d in v)}
    return pnames


def window(hmap, end, hours=24):
    return sum(hmap.get(hour_key(end - timedelta(hours=i)), 0) for i in range(hours))


def news_baseline(hmap, first):
    """Median of the 24-hour windows of the previous 7 days that history fully covers."""
    vals = []
    for d in range(1, BASE_DAYS + 1):
        end = NOW - timedelta(days=d)
        if hour_key(end - timedelta(hours=23)) < first:
            break
        vals.append(window(hmap, end))
    return (statistics.median(vals) if len(vals) >= MIN_BASE_DAYS else None), len(vals)


def daily_series(hmap, first, days=14):
    """Articles per 24 hours for the last 14 days (None before the history starts)."""
    out = []
    for d in range(days - 1, -1, -1):
        end = NOW - timedelta(days=d)
        full = hour_key(end - timedelta(hours=23)) >= first
        out.append([end.strftime("%Y-%m-%d"), window(hmap, end) if full else None])
    return out


# ------------------------------------------------------------------- signals
def main():
    news = read(SITE / "news.json", None)
    if not news:
        log("no news.json; nothing to do")
        return
    sit = read(SITE / "situation.json", {}) or {}
    sit_state = read(SIT_STATE, {}) or {}
    st = read(STATE, {}) or {}
    items = news.get("items") or []
    conflicts = {c["key"]: c for c in news.get("conflicts") or []}
    pnames = update_history(items, st)
    first = st["first"]
    since24 = (NOW - timedelta(hours=24)).strftime("%Y-%m-%dT%H:%M:%SZ")
    since48 = (NOW - timedelta(hours=48)).strftime("%Y-%m-%dT%H:%M:%SZ")
    recent = [it for it in items if it["published"] >= since24]
    signals, series, baseline_days = [], {}, 0

    def top_articles(pred, n=4):
        rel = [it for it in recent if pred(it)]
        rel.sort(key=lambda it: (bool(it.get("ai")), it["published"]), reverse=True)
        return [it["id"] for it in rel[:n]]

    # --- news per conflict
    for k in conflicts:
        hmap = st["hours"].get(k, {})
        now24 = window(hmap, NOW)
        norm, ndays = news_baseline(hmap, first)
        baseline_days = max(baseline_days, ndays)
        srcs = {it["source"] for it in recent if k in it["conflicts"]}
        fire_days = (sit_state.get("fire_days") or {}).get(k) or {}
        fd_first = min(fire_days) if fire_days else None
        series[k] = {"news": daily_series(hmap, first),
                     "fires": [[d, fire_days.get(d, 0) if d >= fd_first else None] for d, _ in daily_series({}, first)]
                     if fire_days else None}
        if norm is None:
            continue
        ratio = now24 / max(norm, 1)
        if now24 >= 6 and len(srcs) >= 3 and ratio >= 1.8:
            signals.append({"conflict": k, "kind": "news", "level": level_for(ratio), "now": now24,
                            "norm": norm, "ratio": round(ratio, 1), "sources": len(srcs),
                            "ids": top_articles(lambda it: k in it["conflicts"])})
        elif norm >= 10 and now24 <= 0.35 * norm:
            signals.append({"conflict": k, "kind": "quiet", "level": 1, "now": now24, "norm": norm,
                            "ratio": round(now24 / norm, 2), "sources": len(srcs), "ids": []})

    # --- new hotspots: an area suddenly in the news
    for ck, per in st["places"].items():
        ids = [it for it in recent if any(
            f"{math.floor(p['lat'] / PLACE_CELL) * PLACE_CELL:.1f},{math.floor(p['lon'] / PLACE_CELL) * PLACE_CELL:.1f}" == ck
            for p in it.get("places") or [])]
        if len(ids) < 3 or len({it["source"] for it in ids}) < 2:
            continue
        prev_days = [(NOW - timedelta(days=d)).strftime("%Y-%m-%d") for d in range(2, BASE_DAYS + 2)]
        covered = [d for d in prev_days if d >= first[:10]]
        if len(covered) < MIN_BASE_DAYS - 1:
            continue
        before = sum(per.get(d, 0) for d in covered) / len(covered)
        if before > 0.6 or len(ids) < 3 * max(before, 0.34):
            continue
        name = max((pnames.get(ck) or {"?": 1}).items(), key=lambda x: x[1])[0]
        confl = [c for it in ids for c in it["conflicts"]]
        main = max(set(confl), key=confl.count) if confl else None
        lat, lon = (float(x) + PLACE_CELL / 2 for x in ck.split(","))
        signals.append({"conflict": main, "kind": "place", "level": 2 if len(ids) >= 5 else 1, "place": name,
                        "lat": round(lat, 2), "lon": round(lon, 2), "now": len(ids), "norm": round(before, 1),
                        "sources": len({it["source"] for it in ids}),
                        "ids": [it["id"] for it in sorted(ids, key=lambda it: it["published"], reverse=True)[:4]]})

    # --- fires and aircraft per conflict zone
    act = sit.get("activity") or {}
    fires = sit.get("fires") or []
    fire_zone = {}
    for k, a in act.items():
        if k not in conflicts:
            continue
        f = (a or {}).get("fires") or {}
        if f:
            norm = f.get("norm")
            if norm is None:  # the situation picture wants 5 days; 3 are enough for a signal
                days = (sit_state.get("fire_days") or {}).get(k) or {}
                prev = [n for d, n in sorted(days.items()) if d < NOW.strftime("%Y-%m-%d")][-14:]
                norm = statistics.median(prev) if len(prev) >= MIN_BASE_DAYS else None
            unusual = [x for x in fires if x.get("conflict") == k and x.get("unusual")]
            # Zones with hundreds of fires a day burn mostly farmland and bush (seasonal); a rise there
            # says little, so it counts as a weak signal at most and new spots are not reported.
            seasonal = norm is not None and norm >= SEASONAL_FIRES
            fire_zone[k] = seasonal
            if norm is not None and f.get("now", 0) >= max(15, 2 * norm):
                ratio = f["now"] / max(norm, 1)
                signals.append({"conflict": k, "kind": "fires", "level": 1 if seasonal else level_for(ratio),
                                "now": f["now"], "norm": norm, "ratio": round(ratio, 1), "new_spots": len(unusual),
                                "seasonal": seasonal, "spots": [[x["lat"], x["lon"]] for x in unusual[:8]]})
            elif len(unusual) >= 3 and norm is not None and not seasonal:
                signals.append({"conflict": k, "kind": "fires", "level": 1,
                                "now": f.get("now"), "norm": norm, "new_spots": len(unusual),
                                "spots": [[x["lat"], x["lon"]] for x in unusual[:8]]})
        air = (a or {}).get("air") or {}
        if air.get("unusual") or air.get("key_unusual"):
            keyed = bool(air.get("key_unusual"))
            now_n, norm = (air.get("key_now"), air.get("key_norm")) if keyed else (air.get("now"), air.get("norm"))
            ratio = (now_n or 0) / max(norm or 0, 1)
            signals.append({"conflict": k, "kind": "air", "level": min(2, level_for(ratio)), "now": now_n,
                            "norm": norm, "ratio": round(ratio, 1), "key": keyed,
                            "roles": {r: n for r, n in (air.get("roles") or {}).items() if r != "other"}})

    # --- shipping through chokepoints (IMF PortWatch, daily data a few days old)
    watch = read(SITE / "watch.json", {}) or {}
    for cp in watch.get("chokepoints") or []:
        if not cp.get("flag") or not cp.get("conflict") or cp["conflict"] not in conflicts:
            continue
        base = "ly" if cp.get("change_ly") is not None else "prev"
        ch = cp["change_ly"] if base == "ly" else cp["change_prev"]
        drop = -ch
        level = (3 if drop >= 0.75 else 2 if drop >= 0.5 else 1) if ch < 0 else (2 if ch >= 1 else 1)
        signals.append({"conflict": cp["conflict"], "kind": "ships", "level": level, "place": cp["name"]["en"],
                        "name": cp["name"], "lat": cp["lat"], "lon": cp["lon"], "now": cp["now7"],
                        "norm": cp["ly7"] if base == "ly" else cp["prev28"], "base": base,
                        "change": ch, "latest": cp["latest"], "ids": []})

    # --- connections: new fires near places in the news (last 48 hours)
    places48 = []
    for it in items:
        if it["published"] < since48:
            continue
        for p in it.get("places") or []:
            places48.append((p, it))
    links = {}
    for x in fires:
        if not x.get("unusual"):
            continue
        radius = LINK_KM / 2 if fire_zone.get(x["conflict"]) else LINK_KM
        near = [(p, it) for p, it in places48 if km(x["lat"], x["lon"], p["lat"], p["lon"]) <= radius]
        if not near:
            continue
        # group by the place named most often nearby
        names = [p["name"] for p, _ in near]
        name = max(set(names), key=names.count)
        g = links.setdefault((x["conflict"], name), {"fires": [], "ids": set(), "lat": None, "lon": None})
        g["fires"].append([x["lat"], x["lon"]])
        g["ids"] |= {it["id"] for _, it in near}
        pl = next(p for p, _ in near if p["name"] == name)
        g["lat"], g["lon"] = pl["lat"], pl["lon"]
    pub = {it["id"]: it["published"] for it in items}
    for (k, name), g in links.items():
        ids = sorted(g["ids"], key=lambda i: pub.get(i, ""), reverse=True)
        nf, na = len(g["fires"]), len(ids)
        if fire_zone.get(k) and nf < 3:
            continue  # in a farmland-burning zone one or two fires near a town are normal
        lv = 3 if na >= 3 and nf >= 3 else 2 if na >= 2 and nf >= 2 else 1
        signals.append({"conflict": k, "kind": "link", "sub": "fires_news", "level": lv,
                        "place": name, "lat": g["lat"], "lon": g["lon"], "fires": len(g["fires"]),
                        "spots": g["fires"][:8], "articles": len(ids), "ids": ids[:4]})

    # --- connections: several kinds of signals rising in one conflict at the same time
    by_conf = {}
    for s in signals:
        if s["kind"] in ("news", "fires", "air", "place") and s.get("conflict"):
            by_conf.setdefault(s["conflict"], set()).add(s["kind"])
    for k, kinds in by_conf.items():
        if len(kinds) >= 2:
            lv = max(s["level"] for s in signals if s.get("conflict") == k and s["kind"] in kinds)
            signals.append({"conflict": k, "kind": "link", "sub": "together", "level": min(3, lv + 1),
                            "kinds": sorted(kinds),
                            "ids": next((s["ids"] for s in signals if s.get("conflict") == k and s["kind"] == "news"), [])})

    order = {"link": 0, "place": 1, "news": 2, "fires": 3, "air": 4, "ships": 5, "quiet": 6}
    signals.sort(key=lambda s: (-s["level"], order.get(s["kind"], 9)))
    for s in signals:
        s["id"] = "-".join(str(x) for x in (s.get("conflict") or "x", s["kind"], s.get("sub") or "", s.get("place") or "")).strip("-")
        if isinstance(s.get("norm"), float):
            s["norm"] = round(s["norm"], 1)

    # baseline status for the page ("still building up")
    fire_base = max((len([d for d in v if d < NOW.strftime("%Y-%m-%d")]) for v in (sit_state.get("fire_days") or {}).values()), default=0)
    out = {"generated": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"),
           "baseline": {"news_days": baseline_days, "fire_days": fire_base, "needed": MIN_BASE_DAYS, "window": BASE_DAYS,
                        "fires_on": bool((sit.get("sources") or {}).get("fires", {}).get("ok"))},
           "signals": signals, "series": series}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    STATE.parent.mkdir(parents=True, exist_ok=True)
    STATE.write_text(json.dumps(st, separators=(",", ":")), encoding="utf-8")
    log(f"{len(signals)} signals: " + ", ".join(f"{s['id']} L{s['level']}" for s in signals[:12])
        + f"; news baseline {baseline_days} days, fire baseline {fire_base} days")
    add_to_timeline(signals, {it['id']: it for it in items})


def add_to_timeline(signals, by_id):
    """Strong signals become timeline entries (one per conflict, kind and day; the latest values win)."""
    strong = [s for s in signals if s["level"] >= 2 and s.get("conflict") and s["kind"] not in ("quiet", "ships")]  # ships: slow, would repeat daily
    if not strong:
        return
    doc = events.load()
    today = NOW.strftime("%Y-%m-%d")
    have = {e["id"]: e for e in doc["events"]}
    for s in strong:
        eid = f"sig-{today}-{s['id']}"[:80]
        entry = {"id": eid, "conflict": s["conflict"], "date": today, "kind": "signal", "importance": s["level"],
                 "signal": {k: v for k, v in s.items() if k not in ("id", "conflict", "spots")},
                 "sources": [{"source": by_id[i]["source"], "link": by_id[i]["link"],
                              "title_en": by_id[i].get("title_en") or by_id[i]["title_orig"],
                              "title_nl": by_id[i].get("title_nl") or by_id[i]["title_orig"]}
                             for i in s.get("ids") or [] if i in by_id][:3]}
        if s.get("lat") is not None:
            entry["lat"], entry["lon"], entry["place"] = s["lat"], s["lon"], s.get("place")
        if eid in have:
            old = have[eid]
            if old.get("importance", 1) > s["level"]:
                continue  # keep the strongest reading of the day
            old.update(entry)
        else:
            doc["events"].append(entry)
            have[eid] = entry
    events.save(doc, NOW)


if __name__ == "__main__":
    main()
