"""UCDP (Uppsala Conflict Data Program): estimated deaths per conflict, per party and per month.

Two parts:

  python scripts/ucdp.py fetch   - downloads new UCDP releases into data/ucdp/ (needs UCDP_ACCESS_TOKEN).
                                   Runs once a day from .github/workflows/ucdp.yml.
  summary(conflict)              - used by losses.py on every build; reads data/ucdp/ only, no network.

What is fetched (GED = Georeferenced Event Dataset, one row per event with deaths per side):
  - the final yearly GED release (e.g. 26.1, covering up to the end of 2025), once per release;
  - the monthly GED Candidate releases for the months after that (e.g. 26.0.10 = October 2026), once per
    month, one request per country. Each request asks only for that month (StartDate/EndDate), so a
    release is never counted twice.
A downloaded release never changes, so it is not fetched again. On a normal day the script makes a few
requests to see whether a new release is out; a new month costs about 10-20 requests, a new yearly
release a few hundred, well within the 5,000 per day (every request counts, errors too).

The token is only read from the environment and sent as a request header. It is never written to a
file or a log line; error messages carry the status code and the URL (which has no token in it).

Events are stored compactly, added up per day, country and pair of parties, in data/ucdp/<version>.json.
UCDP data is CC BY 4.0: the site names UCDP as the source with a link.
"""
import datetime as dt
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "data" / "ucdp"
META = DIR / "meta.json"
API = "https://ucdpapi.pcr.uu.se/api/gedevents/"
UA = "Mozilla/5.0 (compatible; DefensieTLDR/1.0)"
PAGESIZE = 1000
MAX_REQUESTS = int(os.environ.get("UCDP_MAX_REQUESTS") or 3000)  # per run; the daily limit is 5,000
SOURCE_URL = "https://ucdp.uu.se/"

# Which UCDP events belong to which conflict on the site. Country = Gleditsch-Ward code (UCDP country_id).
#   any:  keep the event only if side A or B contains one of these names
#   all:  keep it only if the two sides together contain all of these names
#   none: drop it if a side contains one of these names
RULES = {
    "ukraine": [{"country": 369}, {"country": 365, "any": ["Ukraine"]}],
    "gaza": [{"country": 666, "none": ["Hezbollah", "Iran"]}],
    "lebanon": [{"country": 660}, {"country": 666, "any": ["Hezbollah"]}],
    "iran": [{"country": 630}, {"country": 666, "any": ["Iran"]}],
    "redsea": [{"country": 678, "any": ["United States", "United Kingdom", "Israel"]}],
    "syria": [{"country": 652}],
    "sudan": [{"country": 625}],
    "sahel": [{"country": 432}, {"country": 439}, {"country": 436}],
    "drc": [{"country": 490}],
    "somalia": [{"country": 520}],
    "myanmar": [{"country": 775}],
    "indopak": [{"country": 750, "all": ["India", "Pakistan"]}, {"country": 770, "all": ["India", "Pakistan"]}],
    "caribbean": [{"country": 101, "any": ["United States"]}],
    "haiti": [{"country": 41}],
}
# UCDP actors that belong to a side of the conflict under another name (key -> side index).
ALIASES = {
    "redsea": {"Government of Yemen (North Yemen)": 0},  # UCDP codes the Houthi-run government in Sanaa this way
}
# Conflicts whose side lists many armed groups under one name: every non-state actor that does not
# match a named party counts for this side.
REST = {"gaza": 1, "syria": 1, "sahel": 1, "myanmar": 1, "haiti": 1}
# Our flags -> Gleditsch-Ward codes, to put a government side on the right side of the conflict.
GW = {"ru": 365, "ua": 369, "kp": 731, "kr": 732, "il": 666, "us": 2, "gb": 200, "ir": 630, "sy": 652,
      "sd": 625, "ml": 432, "bf": 439, "ne": 436, "cd": 490, "so": 520, "mm": 775, "in": 750, "pk": 770,
      "ve": 101, "ht": 41, "lb": 660, "ye": 678, "cn": 710, "tw": 713, "ph": 840, "vn": 816}


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def load_json(path, default):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


# ------------------------------------------------------------------ fetching

class Budget(Exception):
    pass


class Client:
    def __init__(self, token):
        self.token, self.used = token, 0

    def get(self, url, probe=False):
        """One request. Returns the parsed JSON, or None for 404 (release not out yet)."""
        url = re.sub(r"^http://", "https://", url)
        if not url.startswith(API):  # never send the token anywhere else
            raise ValueError("unexpected url")
        if self.used >= MAX_REQUESTS:
            raise Budget()
        self.used += 1
        req = urllib.request.Request(url, headers={"User-Agent": UA, "x-ucdp-access-token": self.token})
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as ex:
            body = re.sub(r"\s+", " ", ex.read(300).decode("utf-8", "replace"))
            log(f"ucdp: HTTP {ex.code} for {url}: {body}")
            if ex.code in (400, 404) or (probe and ex.code == 500):  # this API answers 500 for an unknown version
                return None
            raise RuntimeError(f"HTTP {ex.code} for {url}") from None

    def events(self, version, **params):
        """All events of a release for the given filters, following the pages. None = release not found."""
        url = API + version + "?" + urllib.parse.urlencode({"pagesize": PAGESIZE, **params}, safe=",")
        rows, page = [], self.get(url, probe=True)
        if page is None:
            return None
        while True:
            rows += page.get("Result") or []
            nxt = page.get("NextPageUrl") or ""
            if not nxt:
                return rows
            page = self.get(nxt)
            if page is None:
                raise RuntimeError(f"page missing: {nxt}")


def compact(rows):
    """Add up events per day, country and pair of sides: [day, country, side_a, side_b, gwnoa, gwnob,
    deaths_a, deaths_b, civilians, unknown, best, events]."""
    agg = {}
    for r in rows:
        k = ((r.get("date_start") or "")[:10], int(r.get("country_id") or 0), r.get("side_a") or "",
             r.get("side_b") or "", str(r.get("gwnoa") or ""), str(r.get("gwnob") or ""))
        a = agg.setdefault(k, [0, 0, 0, 0, 0, 0])
        for i, f in enumerate(("deaths_a", "deaths_b", "deaths_civilians", "deaths_unknown", "best")):
            a[i] += int(r.get(f) or 0)
        a[5] += 1
    return [list(k) + v for k, v in sorted(agg.items())]


def countries_since():
    """Each country with the earliest conflict start that uses it."""
    conflicts = {c["key"]: c for c in load_json(ROOT / "data" / "conflicts.json", [])}
    out = {}
    for key, rules in RULES.items():
        start = (conflicts.get(key) or {}).get("start") or "1989-01-01"
        for rule in rules:
            out[rule["country"]] = min(out.get(rule["country"], start), start)
    return out


def save(version, rows, info):
    DIR.mkdir(parents=True, exist_ok=True)
    data = {"version": version, **info, "rows": compact(rows)}
    (DIR / f"{version}.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    log(f"ucdp {version}: {len(rows)} events, {len(data['rows'])} rows")


def fetch():
    token = (os.environ.get("UCDP_ACCESS_TOKEN") or os.environ.get("UCDP_TOKEN") or "").strip()
    if not token:
        log("ucdp: no UCDP_ACCESS_TOKEN, nothing to do")
        return
    client, meta = Client(token), load_json(META, {})
    today = dt.date.today()
    since = countries_since()
    try:
        # 1. the newest final yearly release: yy.1, this year's first, then last year's
        final = meta.get("final")
        for yy in (today.year % 100, today.year % 100 - 1):
            v = f"{yy}.1"
            if final and float(v) <= float(final):
                break
            if (DIR / f"{v}.json").exists():
                final = v
                break
            if client.get(API + v + "?pagesize=1", probe=True) is None:
                continue
            rows = []
            for country, start in sorted(since.items()):
                rows += client.events(v, Country=country, StartDate=start) or []
                log(f"ucdp {v} country {country} since {start}: {len(rows)} events so far, {client.used} requests")
            save(v, rows, {"kind": "final", "through": f"{2000 + yy - 1}-12-31"})
            if final and final != v:
                (DIR / f"{final}.json").unlink(missing_ok=True)
            final = v
            break
        meta["final"] = final

        # 2. monthly candidate releases for every month after the final release, in order;
        #    stop at the first month that is not out yet
        covered = int(final.split(".")[0]) + 2000 - 1 if final else today.year - 1
        months = []
        y, m = covered + 1, 1
        while (y, m) < (today.year, today.month):
            months.append((y, m))
            y, m = (y + 1, 1) if m == 12 else (y, m + 1)
        for y, m in months:
            v = f"{y % 100}.0.{m}"
            if (DIR / f"{v}.json").exists():
                continue
            last = (dt.date(y + m // 12, m % 12 + 1, 1) - dt.timedelta(days=1)).isoformat()
            # one request per country: a list of many countries in one filter returns only the first few
            rows = []
            for country in sorted(since):
                part = client.events(v, Country=country, StartDate=f"{y}-{m:02d}-01", EndDate=last)
                if part is None:
                    break
                rows += part
            else:
                save(v, rows, {"kind": "candidate", "through": last})
                continue
            log(f"ucdp {v}: not released yet")
            break
        # candidate months now covered by the final release are no longer needed
        for f in DIR.glob("*.0.*.json"):
            if int(f.name.split(".")[0]) + 2000 <= covered:
                f.unlink()
    except Budget:
        log(f"ucdp: stopped at the limit of {MAX_REQUESTS} requests for one run; the rest follows tomorrow")
    meta["checked"] = today.isoformat()
    DIR.mkdir(parents=True, exist_ok=True)
    META.write_text(json.dumps(meta, indent=1) + "\n", encoding="utf-8")
    log(f"ucdp: {client.used} requests")


# ------------------------------------------------------------------ summary for the site

_cache = None


def releases():
    global _cache
    if _cache is None:
        files = [f for f in DIR.glob("*.json") if f.name != "meta.json"]
        _cache = [load_json(f, {}) for f in sorted(files, key=lambda f: [int(x) for x in f.stem.split(".")])]
    return _cache


def _keep(rule, a, b):
    text = (a + " " + b).lower()
    if any(n.lower() in text for n in rule.get("none", [])):
        return False
    if rule.get("any") and not any(n.lower() in text for n in rule["any"]):
        return False
    return all(n.lower() in text for n in rule.get("all", []))


def _side(actor, gw, conflict, side_of):
    """0 or 1 for the conflict's sides, None if the actor is not one of the listed parties."""
    if actor in ALIASES.get(conflict["key"], {}):
        return ALIASES[conflict["key"]][actor]
    codes = {int(c) for c in re.findall(r"\d+", gw or "")}
    if actor.startswith("Government of") and codes:
        for i, side in enumerate(conflict.get("sides") or []):
            if any(GW.get(m.get("flag")) in codes for m in side):
                return i
    i = side_of(re.sub(r"^Government of ", "", actor), conflict)
    if i is None and not actor.startswith("Government of"):
        i = REST.get(conflict["key"])
    return i


def summary(conflict, side_of):
    """Estimated deaths since the conflict's start: per side, civilians, unknown, total and per month."""
    rules = RULES.get(conflict["key"])
    if not rules:
        return None
    start = conflict.get("start") or "1989-01-01"
    sides, other, civ, unk, best, n, through, monthly, versions = [0, 0], {}, 0, 0, 0, 0, None, {}, []
    for rel in releases():
        rows = [r for r in rel.get("rows") or [] if r[0] >= start
                and any(r[1] == ru["country"] and _keep(ru, r[2], r[3]) for ru in rules)]
        versions.append(rel.get("version"))
        if rel.get("through") and (not through or rel["through"] > through):
            through = rel["through"]
        for day, _, a, b, ga, gb, da, db, dc, du, bst, cnt in rows:
            for actor, gw, deaths in ((a, ga, da), (b, gb, db)):
                if not deaths or actor == "Civilians" or actor.startswith("XXX"):
                    continue  # one-sided violence (already in the civilians) or an unidentified side
                i = _side(actor, gw, conflict, side_of)
                if i is None:
                    other[actor] = other.get(actor, 0) + deaths
                else:
                    sides[i] += deaths
            civ, unk, best, n = civ + dc, unk + du, best + bst, n + cnt
            mo = monthly.setdefault(day[:7], [0, 0])
            mo[0] += bst
            mo[1] += dc
    if not best:
        return None
    return {"since": start, "through": through, "versions": versions, "sides": sides, "civilians": civ,
            "unknown": unk, "best": best, "events": n,
            "other": sorted(([k, v] for k, v in other.items()), key=lambda x: -x[1])[:6],
            "monthly": [[k] + v for k, v in sorted(monthly.items())],
            "source": "UCDP", "url": SOURCE_URL}


if __name__ == "__main__":
    if sys.argv[1:] == ["fetch"]:
        fetch()
    elif sys.argv[1:2] == ["show"]:  # local check: python scripts/ucdp.py show ukraine
        sys.path.insert(0, str(Path(__file__).parent))
        import losses
        for c in load_json(ROOT / "data" / "conflicts.json", []):
            if c["key"] in sys.argv[2:] or len(sys.argv) == 2:
                s = summary(c, losses.side_of)
                print(c["key"], json.dumps({k: v for k, v in (s or {}).items() if k != "monthly"}, ensure_ascii=False))
    else:
        print(__doc__)
