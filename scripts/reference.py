#!/usr/bin/env python3
"""Reference data for the Landen tab and the weapon-system cards (free sources, no keys).

Writes
- site/data/countries.json: per country of data/countries.json the defence budget and share of GDP
  (SIPRI via Our World in Data), armed forces personnel, arms imports/exports (SIPRI trend-indicator
  values via the World Bank), alliances (kept by hand) and support for Ukraine (Kiel Ukraine Support Tracker).
- data/systems_wikidata.json: per catalogue system the Wikidata facts (operators, manufacturer,
  service entry, units built, mass, length, speed, range).

Each part is optional: when a source fails, the previous values in the output file are kept.
Runs weekly in .github/workflows/reference.yml.
"""
import csv
import io
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
COUNTRIES_OUT = ROOT / "site" / "data" / "countries.json"
WIKIDATA_OUT = DATA / "systems_wikidata.json"
UA = "DefensieTLDR-bot/1.0 (static defence news digest; weekly reference data)"
YEARS = 16  # years of history kept per series


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def fetch(url, binary=False, timeout=90):
    for attempt in range(4):
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Api-User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                data = r.read()
            return data if binary else data.decode("utf-8", "replace")
        except urllib.error.HTTPError as ex:
            if ex.code not in (429, 500, 502, 503, 504) or attempt == 3:
                raise
            wait = int(ex.headers.get("Retry-After") or 10 * (attempt + 1))
            log(f"  {ex.code} from {urllib.parse.urlsplit(url).netloc}, waiting {wait}s")
            time.sleep(min(wait, 60))
        except urllib.error.URLError:
            if attempt == 3:
                raise
            time.sleep(10)


def fetch_json(url):
    return json.loads(fetch(url))


# ------------------------------------------------------------------ countries

def owid(slug):
    """Our World in Data grapher CSV -> {iso3: {year: value}}."""
    text = fetch(f"https://ourworldindata.org/grapher/{slug}.csv?v=1&csvType=full&useColumnShortNames=false")
    rows = list(csv.reader(io.StringIO(text)))
    head, out = rows[0], {}
    ci, yi = head.index("Code"), head.index("Year")
    vi = next(i for i, h in enumerate(head) if i > yi and "region" not in h.lower())  # first value column
    for r in rows[1:]:
        if len(r) <= vi or not re.fullmatch(r"[A-Z]{3}", r[ci] or "") or not r[vi]:
            continue
        try:
            out.setdefault(r[ci], {})[int(r[yi])] = float(r[vi])
        except ValueError:
            pass
    log(f"OWID {slug}: {len(out)} countries, column '{head[vi]}'")
    return out, head[vi]


def worldbank(indicator):
    """World Bank indicator for all countries -> {iso3: {year: value}}."""
    first = date.today().year - YEARS
    url = (f"https://api.worldbank.org/v2/country/all/indicator/{indicator}"
           f"?format=json&per_page=20000&date={first}:{date.today().year}")
    res = fetch_json(url)
    out = {}
    for r in res[1] or []:
        if r.get("value") is not None and r.get("countryiso3code"):
            out.setdefault(r["countryiso3code"], {})[int(r["date"])] = float(r["value"])
    log(f"World Bank {indicator}: {len(out)} countries")
    return out


def series(by_year, digits=None):
    """{year: value} -> [[year, value], ...] for the last YEARS years."""
    if not by_year:
        return []
    last = max(by_year)
    pts = [[y, by_year[y]] for y in sorted(by_year) if y > last - YEARS]
    if digits is not None:
        pts = [[y, round(v, digits)] for y, v in pts]
    return pts


KIEL_PAGES = [
    "https://www.kielinstitut.de/publications/ukraine-support-tracker-data-6453",
    "https://www.ifw-kiel.de/publications/ukraine-support-tracker-data-20758",
    "https://www.ifw-kiel.de/topics/war-against-ukraine/ukraine-support-tracker/",
]


def kiel():
    """Kiel Ukraine Support Tracker: committed support per donor and aid type (EUR billion)."""
    import openpyxl  # only needed here
    link, page_url = None, None
    for page in KIEL_PAGES:
        try:
            html = fetch(page)
        except Exception as ex:  # noqa: BLE001
            log(f"Kiel page {page}: {ex}")
            continue
        m = re.search(r'href="([^"]*Ukraine_Support_Tracker[^"]*\.xlsx)"', html, re.I)
        if m:
            link, page_url = urllib.parse.urljoin(page, m.group(1)), page
            break
    if not link:
        raise RuntimeError("no Kiel xlsx link found")
    release = (re.search(r"Release_?(\d+)", link) or [None, None])[1]
    log(f"Kiel: {link}")
    wb = openpyxl.load_workbook(io.BytesIO(fetch(link, binary=True, timeout=300)), read_only=True, data_only=True)
    for ws in wb.worksheets:
        rows = ws.iter_rows(values_only=True)
        head = None
        for _ in range(6):  # header is in one of the first rows
            r = next(rows, None)
            if r and "donor" in [str(c).strip() for c in r if c is not None] and \
                    "aid_type_general" in [str(c).strip() for c in r if c is not None]:
                head = [str(c).strip() if c is not None else "" for c in r]
                break
        if not head:
            continue
        col = {h: i for i, h in enumerate(head) if h}
        # rows with total_value_dummy == 1 carry the commitment total at the activity level
        # (release 32: US military EUR 65.9 bn); the sub-activity column holds only the parts
        val_col = next((col[c] for c in ("tot_activity_value_EUR", "tot_sub_activity_value_EUR") if c in col), None)
        if val_col is None:
            continue
        dummy = col.get("total_value_dummy")
        out = {}
        diag = {}  # per value column: US military total with and without the dummy filter (for the log)
        vcols = [h for h in col if "value" in h.lower() and "dummy" not in h.lower()]
        for r in rows:
            if r and r[col["donor"]] == "United States" and str(r[col["aid_type_general"]] or "").lower() == "military":
                for h in vcols:
                    try:
                        x = float(r[col[h]] or 0)
                    except (TypeError, ValueError):
                        continue
                    d = diag.setdefault(h, [0, 0])
                    d[0] += x
                    if dummy is not None and str(r[dummy]).strip() in ("1", "1.0", "True"):
                        d[1] += x
            if not r or r[col["donor"]] is None:
                continue
            if dummy is not None and str(r[dummy]).strip() not in ("1", "1.0", "True"):
                continue  # nested entries: counted in their parent (see the dataset documentation)
            try:
                v = float(r[val_col] or 0)
            except (TypeError, ValueError):
                continue
            kind = str(r[col["aid_type_general"]] or "").strip().lower()
            kind = kind if kind in ("military", "financial", "humanitarian") else "other"
            d = out.setdefault(str(r[col["donor"]]).strip(), {})
            d[kind] = d.get(kind, 0) + v
        total = sum(sum(d.values()) for d in out.values())
        log(f"Kiel sheet '{ws.title}': {len(out)} donors, total EUR {total / 1e9:.0f} bn")
        for h, (all_, dum) in diag.items():
            log(f"  US military, column {h}: all rows {all_ / 1e9:.1f} bn, total_value_dummy=1 {dum / 1e9:.1f} bn")
        # sanity checks: the tracker counts a few hundred billion, and the US and Germany each committed
        # well over EUR 10 bn in military aid, so anything lower means the sheet is read the wrong way
        us_de = sum((out.get(d) or {}).get("military", 0) for d in ("United States", "Germany"))
        if not 150e9 < total < 1500e9 or us_de < 30e9:
            raise RuntimeError(f"Kiel figures look wrong (total {total / 1e9:.0f} bn, US+DE military "
                               f"{us_de / 1e9:.0f} bn); not shown")
        donors = {k: {kk: round(vv / 1e9, 2) for kk, vv in v.items()} for k, v in out.items()}
        return {"release": release, "url": page_url, "file": link, "donors": donors}
    raise RuntimeError("no sheet with donor and aid_type_general columns")


# Kiel donor names that differ from the English short names below
KIEL_ALIASES = {"United States": "us", "United Kingdom": "gb", "Czech Republic": "cz", "Czechia": "cz",
                "Korea": "kr", "South Korea": "kr", "Turkey": "tr", "Türkiye": "tr", "Slovak Republic": "sk",
                "North Macedonia": "mk", "Taiwan": "tw"}


def build_countries():
    cfg = json.loads((DATA / "countries.json").read_text(encoding="utf-8"))
    prev = json.loads(COUNTRIES_OUT.read_text(encoding="utf-8")) if COUNTRIES_OUT.exists() else {}
    prev_c = {c["iso2"]: c for c in prev.get("countries", [])}
    sources = prev.get("sources", {})

    def attempt(name, fn):
        try:
            return fn()
        except Exception as ex:  # noqa: BLE001
            log(f"{name} failed: {ex}")
            return None

    milex = attempt("milex", lambda: owid("military-spending-sipri"))
    gdp = attempt("milex share", lambda: owid("military-spending-as-a-share-of-gdp-sipri"))
    if not milex:  # fallback: SIPRI figures in current US$ as published by the World Bank
        wb = attempt("milex (World Bank)", lambda: worldbank("MS.MIL.XPND.CD"))
        milex = (wb, "current US$ (World Bank, from SIPRI)") if wb else None
    if not gdp:
        wb = attempt("milex share (World Bank)", lambda: worldbank("MS.MIL.XPND.GD.ZS"))
        gdp = (wb, "% of GDP") if wb else None
    pers = attempt("personnel", lambda: worldbank("MS.MIL.TOTL.P1"))
    imp = attempt("arms imports", lambda: worldbank("MS.MIL.MPRT.KD"))
    exp = attempt("arms exports", lambda: worldbank("MS.MIL.XPRT.KD"))
    kd = attempt("Kiel", kiel)

    today = date.today().isoformat()
    if milex:
        sources["milex"] = {"name": "SIPRI Military Expenditure Database", "via": "Our World in Data",
                            "unit": milex[1], "url": "https://www.sipri.org/databases/milex", "fetched": today}
    if gdp:
        sources["milex_gdp"] = {"name": "SIPRI Military Expenditure Database", "via": "Our World in Data",
                                "url": "https://www.sipri.org/databases/milex", "fetched": today}
    if pers:
        sources["personnel"] = {"name": "IISS Military Balance", "via": "World Bank (MS.MIL.TOTL.P1)",
                                "url": "https://data.worldbank.org/indicator/MS.MIL.TOTL.P1", "fetched": today}
    if imp or exp:
        sources["arms"] = {"name": "SIPRI Arms Transfers Database (trend-indicator values)",
                           "via": "World Bank (MS.MIL.MPRT.KD / MS.MIL.XPRT.KD)",
                           "url": "https://www.sipri.org/databases/armstransfers", "fetched": today}
    if kd:
        sources["kiel"] = {"name": "Kiel Institute Ukraine Support Tracker", "release": kd["release"],
                           "url": kd["url"], "fetched": today}

    # Kiel donors by ISO code, matched on the English country name
    kiel_by_iso = {}
    if kd:
        try:
            import pycountry  # optional
            names = {c.name: c.alpha_2.lower() for c in pycountry.countries}
        except ImportError:
            names = {}
        for donor, v in kd["donors"].items():
            iso = KIEL_ALIASES.get(donor) or names.get(donor)
            if iso:
                kiel_by_iso[iso] = v
        total = {}
        for v in kd["donors"].values():
            for k, x in v.items():
                total[k] = round(total.get(k, 0) + x, 2)
        top = sorted(((sum(v.values()), d) for d, v in kd["donors"].items()), reverse=True)[:12]
        ukraine_kiel = {"total": total, "top": [{"donor": d, "iso2": KIEL_ALIASES.get(d) or names.get(d),
                                                 "bn_eur": round(t, 2)} for t, d in top]}
    else:  # never keep Kiel numbers that were not checked in this run
        ukraine_kiel = None
        sources.pop("kiel", None)

    out = []
    for c in cfg["countries"]:
        iso2, iso3 = c["iso2"], c["iso3"]
        p = prev_c.get(iso2, {})
        row = {"iso2": iso2, "iso3": iso3,
               "alliances": [k for k, a in cfg["alliances"].items() if iso2 in a["members"]]}

        def put(key, src, digits=None):
            if src is not None:
                s = series((src[0] if isinstance(src, tuple) else src).get(iso3, {}), digits)
                if s:
                    row[key] = s
            elif p.get(key):
                row[key] = p[key]
        put("milex", milex, 0)
        put("milex_gdp", gdp, 2)
        put("personnel", pers, 0)
        put("arms_imports", imp, 0)
        put("arms_exports", exp, 0)
        if kd:
            if iso2 in kiel_by_iso:
                row["kiel_given"] = kiel_by_iso[iso2]
        if iso2 == "ua" and ukraine_kiel:
            row["kiel_received"] = ukraine_kiel
        out.append(row)

    COUNTRIES_OUT.parent.mkdir(parents=True, exist_ok=True)
    fresh = any(x is not None for x in (milex, gdp, pers, imp, exp, kd))
    COUNTRIES_OUT.write_text(json.dumps({"updated": today if fresh else prev.get("updated"), "sources": sources, "alliances": cfg["alliances"],
                                         "countries": out}, ensure_ascii=False, separators=(",", ":")) + "\n",
                             encoding="utf-8")
    log(f"wrote {COUNTRIES_OUT.name}: {len(out)} countries")


# ------------------------------------------------------------------ Wikidata

WD_API = "https://www.wikidata.org/w/api.php"
WP_API = "https://en.wikipedia.org/w/api.php"
UNITS = {  # Wikidata unit QID -> (symbol, factor to the shown unit)
    "Q11570": ("kg", 1), "Q191118": ("t", 1), "Q100995": ("lb", 1), "Q11573": ("m", 1), "Q828224": ("km", 1),
    "Q174728": ("cm", 1), "Q174789": ("mm", 1), "Q3710": ("ft", 1), "Q218593": ("in", 1), "Q253276": ("mi", 1),
    "Q93318": ("nmi", 1), "Q180154": ("km/h", 1), "Q182429": ("m/s", 1), "Q128822": ("kn", 1),
    "Q211256": ("mph", 1), "Q160680": ("Mach", 1),
}
FACTS = {"P729": "service_entry", "P1092": "produced", "P2067": "mass", "P2043": "length",
         "P2050": "wingspan", "P2052": "speed", "P2073": "range", "P4176": "range"}


def wd_entities(ids, props="claims"):
    out = {}
    ids = list(ids)
    for i in range(0, len(ids), 50):
        res = fetch_json(f"{WD_API}?" + urllib.parse.urlencode(
            {"action": "wbgetentities", "ids": "|".join(ids[i:i + 50]), "props": props, "languages": "en",
             "format": "json"}))
        out.update(res.get("entities", {}))
        time.sleep(1)
    return out


def claim_values(ent, prop):
    for c in (ent.get("claims") or {}).get(prop, []):
        if c.get("rank") == "deprecated":
            continue
        snak = c.get("mainsnak", {})
        if snak.get("snaktype") == "value":
            yield snak["datavalue"]["value"], c


def fmt_quantity(v):
    amount = float(v["amount"])
    unit = v.get("unit", "1").rsplit("/", 1)[-1]
    if unit == "1":
        return f"{amount:,.0f}" if amount.is_integer() else f"{amount:g}"
    if unit not in UNITS:
        return None
    sym = UNITS[unit][0]
    if sym == "kg" and amount >= 10000:
        amount, sym = amount / 1000, "t"
    n = f"{amount:,.0f}" if amount.is_integer() or amount >= 100 else f"{amount:,.1f}".rstrip("0").rstrip(".")
    return f"Mach {n}" if sym == "Mach" else f"{n} {sym}"


def build_wikidata():
    systems = json.loads((DATA / "systems.json").read_text(encoding="utf-8"))["systems"]
    prev = json.loads(WIKIDATA_OUT.read_text(encoding="utf-8")) if WIKIDATA_OUT.exists() else {}
    # 1. Wikipedia title -> Wikidata item (follows redirects)
    qid = {}
    titles = [s["wiki"].replace("_", " ") for s in systems]
    for i in range(0, len(titles), 50):
        res = fetch_json(f"{WP_API}?" + urllib.parse.urlencode(
            {"action": "query", "titles": "|".join(titles[i:i + 50]), "redirects": 1, "prop": "pageprops",
             "ppprop": "wikibase_item", "format": "json", "formatversion": 2}))
        q = res["query"]
        alias = {x["from"]: x["to"] for k in ("normalized", "redirects") for x in q.get(k, [])}
        by_title = {p["title"]: (p.get("pageprops") or {}).get("wikibase_item") for p in q["pages"]}
        for t in titles[i:i + 50]:
            final, n = t, 0
            while final in alias and n < 5:
                final, n = alias[final], n + 1
            if by_title.get(final):
                qid[t] = by_title[final]
    ents = wd_entities(set(qid.values()))
    # 2. operators, manufacturers and origins point to other items: resolve them to a country or a name
    refs = set()
    for e in ents.values():
        for p in ("P137", "P176", "P495"):
            refs |= {v["id"] for v, _ in claim_values(e, p)}
    ref_ents = wd_entities(refs, "claims|labels")
    countries = {k for k, e in ref_ents.items() if any(True for _ in claim_values(e, "P297"))}
    parents = {v["id"] for k, e in ref_ents.items() if k not in countries for v, _ in claim_values(e, "P17")}
    parent_ents = wd_entities(parents - set(ref_ents), "claims")
    all_ents = {**ref_ents, **parent_ents}

    def iso_of(q):
        e = all_ents.get(q) or {}
        code = next((v for v, _ in claim_values(e, "P297")), None)
        if code:
            return code.lower()
        for v, _ in claim_values(e, "P17"):  # an armed force or company: its country
            code = next((x for x, _ in claim_values(all_ents.get(v["id"]) or {}, "P297")), None)
            if code:
                return code.lower()
        return None

    def label(q):
        return ((all_ents.get(q) or {}).get("labels") or {}).get("en", {}).get("value")

    out = {}
    for s in systems:
        q = qid.get(s["wiki"].replace("_", " "))
        if not q or q not in ents:
            if s["id"] in prev:
                out[s["id"]] = prev[s["id"]]
            continue
        e = ents[q]
        row = {"qid": q}
        ops = {}
        for v, c in claim_values(e, "P137"):
            iso = iso_of(v["id"])
            if not iso:
                continue
            former = bool((c.get("qualifiers") or {}).get("P582"))
            ops[iso] = ops.get(iso, True) and former  # current if any claim is current
        if ops:
            row["operators"] = [{"iso2": k, "former": v} for k, v in sorted(ops.items())]
        mf = [label(v["id"]) for v, _ in claim_values(e, "P176")]
        if any(mf):
            row["manufacturer"] = [x for x in mf if x][:4]
        origin = sorted({iso_of(v["id"]) for v, _ in claim_values(e, "P495")} - {None})
        if origin:
            row["origin"] = origin
        for prop, key in FACTS.items():
            if key in row:
                continue
            for v, _ in claim_values(e, prop):
                if isinstance(v, dict) and "time" in v:
                    row[key] = v["time"][1:5]
                elif isinstance(v, dict) and "amount" in v:
                    txt = fmt_quantity(v)
                    if txt:
                        row[key] = txt
                if key in row:
                    break
        out[s["id"]] = row
    WIKIDATA_OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    log(f"wrote {WIKIDATA_OUT.name}: {len(out)} systems, "
        f"{sum(len(r.get('operators', [])) for r in out.values())} operator links")


def main():
    parts = sys.argv[1:] or ["countries", "wikidata"]
    if "wikidata" in parts:
        try:
            build_wikidata()
        except Exception as ex:  # noqa: BLE001
            log(f"Wikidata failed: {ex}")
    if "countries" in parts:
        build_countries()


if __name__ == "__main__":
    main()
