#!/usr/bin/env python3
"""Zeestraten en waarschuwingen: shipping through chokepoints and official airspace and sea warnings.

Writes site/data/watch.json for the Situatiebeeld tab and the trend signals.

Sources
- Chokepoints: IMF PortWatch (Daily_Chokepoints_Data, ArcGIS, no key). Daily transit calls per
  vessel type from satellite and coastal AIS. Published with a few days' delay, so the newest day
  is usually 3 to 7 days old. Cite as "IMF PortWatch (portwatch.imf.org)".
- Airspace: the FAA page "Prohibitions, Restrictions and Notices" (public domain, US government):
  per country the flight prohibitions (SFAR, KICZ NOTAMs) and advisories for US operators.
- Sea: NGA Maritime Safety Information broadcast warnings (NAVAREA IV/XII, HYDROLAN/HYDROPAC/HYDROARC,
  public domain). Only warnings about missile and rocket launches, firing exercises and other military
  activity inside a conflict zone are kept. When the NGA service is unavailable this part stays empty.

Every source fails on its own: the previous values are kept when a source cannot be fetched.
"""
import html
import json
import os
import re
import statistics
import sys
import time
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from situation import load_zones, zones_of  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "data" / "watch.json"
UA = "DefensieTLDR/1.0 (+https://github.com/GVerkerkINC/defensie-tldr)"
NOW = datetime.now(timezone.utc)

PORTWATCH = "https://services9.arcgis.com/weJ1QsnbMYJlCHdG/ArcGIS/rest/services"
FAA = "https://www.faa.gov/air_traffic/publications/us_restrictions/"
NGA = "https://msi.nga.mil/api/publications/broadcast-warn?status=A&output=json"

# PortWatch id -> Dutch name, English name, conflict it belongs to (None = shown, no conflict)
CHOKEPOINTS = {
    "chokepoint6": ("Straat van Hormuz", "Strait of Hormuz", "iran"),
    "chokepoint4": ("Bab el-Mandeb", "Bab el-Mandeb Strait", "redsea"),
    "chokepoint1": ("Suezkanaal", "Suez Canal", "redsea"),
    "chokepoint7": ("Kaap de Goede Hoop", "Cape of Good Hope", "redsea"),
    "chokepoint3": ("Bosporus", "Bosporus Strait", "ukraine"),
    "chokepoint28": ("Straat van Kertsj", "Kerch Strait", "ukraine"),
    "chokepoint11": ("Straat van Taiwan", "Taiwan Strait", "taiwan"),
    "chokepoint14": ("Straat Luzon", "Luzon Strait", "scs"),
    "chokepoint12": ("Straat van Korea", "Korea Strait", "korea"),
    "chokepoint10": ("Sont (Øresund)", "Øresund", "baltic"),
    "chokepoint5": ("Straat van Malakka", "Malacca Strait", None),
}
SERIES_DAYS = 120
CHANGE_FLAG = 0.30   # a change of 30% or more against last year (or the previous 4 weeks) is notable
MIN_TRAFFIC = 5      # ships a day: below this, percentages say little

# FAA page sections -> Dutch name, English name, map point, conflict
AIRSPACE = {
    "afghanistan": ("Afghanistan", "Afghanistan", 34.5, 66.0, None),
    "belarus": ("Belarus", "Belarus", 53.7, 28.0, "ukraine"),
    "iran": ("Iran", "Iran", 32.5, 54.0, "iran"),
    "iraq": ("Irak", "Iraq", 33.0, 43.7, "iran"),
    "korea, north": ("Noord-Korea", "North Korea", 40.2, 127.2, "korea"),
    "libya": ("Libië", "Libya", 27.0, 17.5, None),
    "mali": ("Mali", "Mali", 17.5, -2.0, "sahel"),
    "persian gulf and gulf of oman": ("Perzische Golf en Golf van Oman", "Persian Gulf and Gulf of Oman", 26.0, 55.5, "iran"),
    "russian federation": ("Rusland", "Russia", 55.5, 40.0, "ukraine"),
    "saudi arabia": ("Saudi-Arabië (Jeddah FIR)", "Saudi Arabia (Jeddah FIR)", 21.5, 40.5, "redsea"),
    "somalia": ("Somalië", "Somalia", 5.5, 46.0, "somalia"),
    "syria": ("Syrië", "Syria", 35.0, 38.5, "syria"),
    "ukraine": ("Oekraïne", "Ukraine", 49.0, 31.5, "ukraine"),
    "yemen": ("Jemen", "Yemen", 15.5, 47.5, "redsea"),
    "venezuela": ("Venezuela", "Venezuela", 7.5, -66.0, "caribbean"),
    "israel": ("Israël", "Israel", 31.4, 34.9, "gaza"),
    "lebanon": ("Libanon", "Lebanon", 33.9, 35.9, "lebanon"),
    "sudan": ("Soedan", "Sudan", 15.5, 30.0, "sudan"),
    "pakistan": ("Pakistan", "Pakistan", 30.0, 70.0, "indopak"),
    "india": ("India", "India", 23.0, 78.0, "indopak"),
}
# A document that names another country's flight information region belongs to that country.
FIR_HINTS = {"jeddah": "saudi arabia", "oejd": "saudi arabia", "tehran": "iran", "baghdad": "iraq",
             "sanaa": "yemen", "damascus": "syria", "minsk": "belarus", "pyongyang": "korea, north",
             "tripoli": "libya", "mogadishu": "somalia", "kabul": "afghanistan", "khartoum": "sudan",
             "beirut": "lebanon", "tel aviv": "israel", "caracas": "venezuela"}

# Navigational warnings worth showing (military activity), and words that mark routine notices.
NAV_MILITARY = re.compile(r"MISSILE|ROCKET|GUNNERY|FIRING|LIVE FIRE|MILITARY|NAVAL (?:EXERCISE|OPERATION)|EXERCISE|"
                          r"SUBMARINE|WEAPON|HAZARDOUS OPERATIONS|SPACE DEBRIS|MINE(?:S|FIELD)?\b|ORDNANCE|DRONE|"
                          r"UNMANNED|ATTACK|HOSTILE|ARMED", re.I)
NAV_KIND = [("launch", re.compile(r"MISSILE|ROCKET|SPACE DEBRIS|LAUNCH", re.I)),
            ("firing", re.compile(r"GUNNERY|FIRING|LIVE FIRE|ORDNANCE|WEAPON", re.I)),
            ("mines", re.compile(r"MINE(?:S|FIELD)?\b", re.I)),
            ("threat", re.compile(r"ATTACK|HOSTILE|ARMED|DRONE|UNMANNED", re.I)),
            ("exercise", re.compile(r"EXERCISE|MILITARY|NAVAL|SUBMARINE|HAZARDOUS OPERATIONS", re.I))]
COORD = re.compile(r"(\d{1,2})-(\d{1,2}(?:\.\d+)?)\s*([NS])\s*[,/]?\s*(\d{1,3})-(\d{1,2}(?:\.\d+)?)\s*([EW])")


def log(*a):
    print("[watch]", *a, file=sys.stderr, flush=True)


def get(url, timeout=60, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json,text/html;q=0.9"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(3 * (i + 1))
    raise last


def set_output(name, value):
    gh = os.environ.get("GITHUB_OUTPUT")
    if gh:
        with open(gh, "a", encoding="utf-8") as fh:
            fh.write(f"{name}={value}\n")
    log(f"{name}={value}")


# ------------------------------------------------------------- chokepoints
def arcgis(layer, params):
    """All rows of an ArcGIS FeatureServer query, page by page."""
    rows, offset = [], 0
    while True:
        q = dict(params, f="json", returnGeometry="false", resultOffset=offset, resultRecordCount=1000,
                 orderByFields="ObjectId")
        d = json.loads(get(f"{PORTWATCH}/{layer}/FeatureServer/0/query?{urllib.parse.urlencode(q)}"))
        if "error" in d:
            raise RuntimeError(d["error"])
        feats = [f["attributes"] for f in d.get("features") or []]
        rows += feats
        if not d.get("exceededTransferLimit") or not feats:
            return rows
        offset += len(feats)


def mean(xs):
    xs = [x for x in xs if x is not None]
    return sum(xs) / len(xs) if xs else None


def change(now, base):
    if now is None or base is None or base < MIN_TRAFFIC:
        return None
    return round(now / base - 1, 3)


def chokepoints():
    ids = ",".join(f"'{k}'" for k in CHOKEPOINTS)
    meta = {r["portid"]: r for r in arcgis("PortWatch_chokepoints_database",
                                           {"where": f"portid IN ({ids})", "outFields": "portid,lat,lon"})}
    rows = arcgis("Daily_Chokepoints_Data", {"where": f"portid IN ({ids}) AND year >= {NOW.year - 1}",
                                             "outFields": "date,portid,n_total,n_tanker,n_container,n_dry_bulk,n_cargo"})
    by = {}
    for r in rows:
        if r.get("date") and r.get("n_total") is not None:
            by.setdefault(r["portid"], {})[str(r["date"])[:10]] = r
    out = []
    for pid, (nl, en, conflict) in CHOKEPOINTS.items():
        days = by.get(pid) or {}
        if not days or pid not in meta:
            continue
        last = date.fromisoformat(max(days))

        def val(d, field="n_total"):
            r = days.get(d.isoformat())
            return r.get(field) if r else None

        def avg(end, n, field="n_total", shift=0):
            return mean([val(end - timedelta(days=i + shift), field) for i in range(n)])

        ly = last - timedelta(days=364)  # same weekday a year earlier
        now7, prev28, ly7 = avg(last, 7), avg(last, 28, shift=7), avg(ly, 7)
        tank7, tank_ly7 = avg(last, 7, "n_tanker"), avg(ly, 7, "n_tanker")
        ch_ly, ch_prev = change(now7, ly7), change(now7, prev28)
        main = ch_ly if ch_ly is not None else ch_prev
        flag = None
        if main is not None and abs(main) >= CHANGE_FLAG:
            flag = "drop" if main < 0 else "rise"
        series = []
        for i in range(SERIES_DAYS - 1, -1, -1):
            d = last - timedelta(days=i)
            series.append([d.isoformat(), val(d), val(d - timedelta(days=364))])
        out.append({"id": pid, "name": {"nl": nl, "en": en}, "conflict": conflict,
                    "lat": round(meta[pid]["lat"], 3), "lon": round(meta[pid]["lon"], 3),
                    "latest": last.isoformat(), "now7": round(now7, 1) if now7 is not None else None,
                    "prev28": round(prev28, 1) if prev28 is not None else None,
                    "ly7": round(ly7, 1) if ly7 is not None else None,
                    "tanker7": round(tank7, 1) if tank7 is not None else None,
                    "tanker_ly7": round(tank_ly7, 1) if tank_ly7 is not None else None,
                    "change_ly": ch_ly, "change_prev": ch_prev, "change_tanker_ly": change(tank7, tank_ly7),
                    "flag": flag, "series": series})
    if not out:
        raise RuntimeError("no chokepoint rows")
    return out


# ---------------------------------------------------------------- airspace
def text_of(fragment):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", fragment)).replace("\xa0", " ").split())


def airspace():
    page = get(FAA).decode("utf-8", errors="replace")
    end = page.find("<!--/PAGEWATCH")
    page = page[:end] if end > 0 else page
    parts = re.split(r"(<h2[^>]*>.*?</h2>)", page, flags=re.S)
    found = {}
    for head, body in zip(parts[1::2], parts[2::2]):
        section = text_of(head).strip().lower()
        if section not in AIRSPACE and section != "united states":
            continue
        for href, label in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', body, flags=re.S):
            title = text_of(label).replace(" (PDF)", "")
            low = title.lower()
            if not title or "back to top" in low or href.startswith(("mailto:", "#")):
                continue
            country = section
            for hint, c in FIR_HINTS.items():
                if hint in low and c != section:
                    country = c
                    break
            if country not in AIRSPACE:
                continue
            if "prohibition" in low or "sfar" in low:
                kind = "prohibition"
            elif "advisory" in low or "hazardous" in low:
                kind = "advisory"
            elif "pointer" in low or "notam" in low:
                kind = "notam"
            else:
                kind = "info"
            m = re.search(r"\bA(\d{4})[/-](\d{2})\b", title)
            doc = {"title": title[:220], "url": urllib.parse.urljoin(FAA, href.replace(" ", "%20")), "kind": kind,
                   "notam": f"A{m.group(1)}/{m.group(2)}" if m else None, "year": 2000 + int(m.group(2)) if m else None}
            found.setdefault(country, []).append(doc)
    out = []
    for country, docs in found.items():
        kinds = {d["kind"] for d in docs}
        level = "prohibition" if "prohibition" in kinds else "advisory" if "advisory" in kinds else None
        if not level:
            continue
        nl, en, lat, lon, conflict = AIRSPACE[country]
        newest = max((d["year"] for d in docs if d["year"]), default=None)
        out.append({"id": re.sub(r"\W+", "-", country), "name": {"nl": nl, "en": en}, "lat": lat, "lon": lon,
                    "conflict": conflict, "level": level, "newest": newest,
                    "docs": sorted(docs, key=lambda d: (d["kind"] == "info", -(d["year"] or 0)))})
    if not out:
        raise RuntimeError("no airspace sections found")
    out.sort(key=lambda a: (a["level"] != "prohibition", a["name"]["en"]))
    return out


# --------------------------------------------------------------- sea (NGA)
def dm(deg, minutes, hemi):
    v = int(deg) + float(minutes) / 60
    return -v if hemi in "SW" else v


def nav_warnings(zones):
    d = json.loads(get(NGA, tries=2))
    items = d.get("broadcast-warn") if isinstance(d, dict) else d
    out = []
    for w in items or []:
        text = " ".join(str(w.get("text") or "").split())
        if not text or not NAV_MILITARY.search(text) or w.get("cancelDate"):
            continue
        pts = [(dm(a, b, c), dm(e, f, g)) for a, b, c, e, f, g in COORD.findall(text)]
        pts = [(la, lo) for la, lo in pts if -90 <= la <= 90 and -180 <= lo <= 180]
        if not pts:
            continue
        lat, lon = mean([p[0] for p in pts]), mean([p[1] for p in pts])
        conf = zones_of(lon, lat, zones)
        if not conf:
            continue
        kind = next((k for k, rx in NAV_KIND if rx.search(text)), "exercise")
        area = w.get("navArea") or ""
        num = f"{area} {w.get('msgNumber')}/{w.get('msgYear')}".strip()
        out.append({"id": re.sub(r"\W+", "-", num).strip("-"), "num": num, "kind": kind, "conflict": conf[0],
                    "lat": round(lat, 3), "lon": round(lon, 3),
                    "area": [[round(a, 3), round(b, 3)] for a, b in pts[:40]] if len(pts) >= 3 else None,
                    "issued": str(w.get("issueDate") or ""), "authority": w.get("authority") or "",
                    "text": text[:1500]})
    out.sort(key=lambda x: x["issued"], reverse=True)
    return out[:150]


# --------------------------------------------------------------------- main
def main():
    try:
        prev = json.loads(OUT.read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        prev = {}
    out = {"generated": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"), "sources": {}}
    zones = {k: z for k, z in load_zones().items()}
    for key, fn in (("chokepoints", chokepoints), ("airspace", airspace), ("navwarnings", lambda: nav_warnings(zones))):
        try:
            out[key] = fn()
            out["sources"][key] = {"ok": True, "checked": out["generated"]}
            log(f"{key}: {len(out[key])}")
        except Exception as e:  # noqa: BLE001
            log(f"{key} failed: {e}")
            out[key] = prev.get(key) or []
            old = (prev.get("sources") or {}).get(key) or {}
            out["sources"][key] = {"ok": False, "error": str(e)[:200],
                                   "last_ok": old.get("checked") if old.get("ok") else old.get("last_ok")}
    strip = lambda d: {k: v for k, v in d.items() if k not in ("generated", "sources")}  # noqa: E731
    changed = strip(out) != strip(prev) or not prev
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    set_output("changed", "true" if changed else "false")


if __name__ == "__main__":
    main()
