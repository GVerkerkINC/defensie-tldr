"""Generic losses per party, for every conflict.

Each figure has a kind:
  official   - published by authorities about their own side or territory (e.g. Gaza MoH)
  confirmed  - independently, visually confirmed (WarSpotting, Oryx)
  estimated  - estimate by an independent research body (UCDP, when UCDP_TOKEN is set)
  claim      - claim by one party about the other, or a figure quoted in a news article

The site never shows 0 for a missing figure: a party without figures is shown as "unknown".
The AI never produces numbers itself: claims come only from figures stated in articles, with a link.
"""
import json
import os
import re
import sys
import urllib.request


UA = "Mozilla/5.0 (compatible; DefensieTLDR/1.0)"
ORYX = {
    "ru": "https://www.oryxspioenkop.com/2022/02/attack-on-europe-documenting-equipment.html",
    "ua": "https://www.oryxspioenkop.com/2022/02/attack-on-europe-documenting-ukrainian.html",
}
METRICS = {  # metrics as the summary prompt asks for them (plus a few synonyms) -> display keys
    "killed": "killed", "dead": "killed", "deaths": "killed",
    "wounded": "wounded", "injured": "wounded",
    "killed_or_wounded": "casualties", "casualties": "casualties",
    "captured": "captured", "prisoners": "captured",
    "tanks": "tank", "armoured_vehicles": "apc", "artillery": "artillery", "aircraft": "aircraft",
    "helicopters": "helicopter", "drones": "drone", "ships": "ship", "air_defence": "air_defence",
}


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def get(url, timeout=40):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=timeout) as r:
        return r.read()


def fig(metric, value, kind, source, url, date=None, claimed_by=None, d24=None, since=None):
    """since = start of the period the figure covers (cumulative since that date)."""
    return {"metric": metric, "value": value, "kind": kind, "source": source, "url": url,
            "date": date, "claimed_by": claimed_by, "d24": d24, "since": since}


def warspotting(side):
    try:
        raw = json.loads(get(f"https://ukr.warspotting.net/api/stats/{side}/", 30))
        total = sum(int((r.get("counts") or {}).get("losses") or 0) for r in raw.get("counts_by_type") or [])
        new = sum(int((r.get("counts") or {}).get("losses_new") or 0) for r in raw.get("counts_by_type") or [])
        return total or None, new or None
    except Exception as ex:  # noqa: BLE001
        log(f"warspotting {side} failed: {ex}")
        return None, None


def oryx(side):
    """Total equipment losses from the Oryx list heading, e.g. 'Russia - 21234, of which: destroyed: ...'."""
    try:
        text = re.sub(r"<[^>]+>", " ", get(ORYX[side], 60).decode("utf-8", "replace"))
        m = re.search(r"(Russia|Ukraine)\s*-\s*([\d,\.]+)\s*,\s*of which", text)
        if not m:
            log(f"oryx {side}: total not found")
        return int(re.sub(r"\D", "", m.group(2))) if m else None
    except Exception as ex:  # noqa: BLE001
        log(f"oryx {side} failed: {ex}")
        return None


def ukraine(stats_ukr):
    """Side 0 = Russia (+DPRK), side 1 = Ukraine."""
    ru, ua = [], []
    los = (stats_ukr or {}).get("losses") or {}
    gs = "https://github.com/PetroIvaniuk/2022-Ukraine-Russia-War-Dataset"
    for c in los.get("categories") or []:
        if c["key"] in ("personnel", "tank", "artillery", "aircraft", "helicopter", "ship", "drone"):
            ru.append(fig({"personnel": "casualties"}.get(c["key"], c["key"]), c["total"], "claim",
                          "Generale Staf Oekraïne / General Staff of Ukraine", gs, los.get("date"),
                          "ua", c.get("d24"), "2022-02-24"))
    for side, out in (("russia", ru),):  # WarSpotting only tracks Russian losses
        total, new = warspotting(side)
        if total:
            out.append(fig("equipment", total, "confirmed", "WarSpotting", "https://ukr.warspotting.net/", None, None, new, "2022-02-24"))
    for side, out in (("ru", ru), ("ua", ua)):
        total = oryx(side)
        if total:
            out.append(fig("equipment", total, "confirmed", "Oryx", ORYX[side], since="2022-02-24"))
    return [ru, ua]


def gaza(stats_gaza):
    g = (stats_gaza or {}).get("casualties") or {}
    if not g.get("killed"):
        return []
    src, url = "Ministerie van Volksgezondheid Gaza / Gaza Ministry of Health", "https://data.techforpalestine.org/docs/casualties-daily/"
    out = [fig("killed", g["killed"], "official", src, url, g.get("date"), None, g.get("d24"), "2023-10-07")]
    if g.get("injured"):
        out.append(fig("wounded", g["injured"], "official", src, url, g.get("date"), since="2023-10-07"))
    for f in out:  # MoH counts all Palestinians in Gaza (civilians and fighters), not one party
        f["scope_en"], f["scope_nl"] = "All Palestinians in Gaza, civilians included", "Alle Palestijnen in Gaza, inclusief burgers"
    return out


def ucdp(conflict):
    """Best-estimate fatalities from UCDP Candidate Events (needs a free token: UCDP_TOKEN)."""
    token, cid = os.environ.get("UCDP_TOKEN"), conflict.get("ucdp_country")
    if not token or not cid:
        return None
    try:
        req = urllib.request.Request(f"https://ucdpapi.pcr.uu.se/api/gedevents/25.0.1?pagesize=1000&Country={cid}",
                                     headers={"User-Agent": UA, "x-ucdp-access-token": token})
        rows = json.loads(urllib.request.urlopen(req, timeout=60).read()).get("Result") or []
        best = sum(int(r.get("best") or 0) for r in rows)
        return fig("killed", best, "estimated", "UCDP", "https://ucdp.uu.se/") if best else None
    except Exception as ex:  # noqa: BLE001
        log(f"ucdp failed: {ex}")
        return None


def side_of(party, conflict):
    p = party.lower().strip()
    for i, side in enumerate(conflict.get("sides") or []):
        for member in side:
            if member.get("flag") and p == member["flag"]:
                return i
            names = [str(v).lower() for v in (member.get("name") or {}).values()]
            names += re.findall(r"\(([^)]+)\)", " ".join(names))  # abbreviations like (RSF)
            names += [n[:5] for n in names if " " not in n and len(n) >= 6]  # stems: ukrai(ne|nian), russi(a|an)
            if any(len(n) >= 3 and (n in p or (len(p) >= 4 and p in n)) for n in names):
                return i
    return None


def claims(items, conflict):
    """Figures quoted in articles. Cumulative totals (scope 'total') go into the tables, newest per
    (metric, source); single incidents go into a separate list of recent reports, never into totals."""
    totals, incidents = [{}, {}], [[], []]
    for it in sorted(items, key=lambda x: x["published"]):
        if conflict["key"] not in it["conflicts"]:
            continue
        for c in it.get("loss_claims") or []:
            i = side_of(c["party"], conflict)
            metric = METRICS.get(re.sub(r"\s+", "_", c["metric"].lower()))
            if i is None or not metric:
                continue
            f = fig(metric, c["value"], "claim", it["source"], it["link"], it["published"][:10],
                    c.get("claimed_by") or None, since=c.get("since") or conflict.get("start"))
            if c.get("scope") == "total":
                totals[i][(metric, it["source"])] = f
            else:
                f["title_en"], f["title_nl"] = it.get("title_en") or it["title_orig"], it.get("title_nl") or it["title_orig"]
                incidents[i].append(f)
    return ([sorted(o.values(), key=lambda f: f["date"] or "", reverse=True)[:8] for o in totals],
            [sorted(o, key=lambda f: f["date"] or "", reverse=True)[:6] for o in incidents])


def build(conflicts, items, stats):
    result = {}
    for c in conflicts:
        sides, total = [[], []], []
        if c["key"] == "ukraine":
            sides = ukraine(stats.get("ukraine"))
        elif c["key"] == "gaza":
            total = gaza(stats.get("gaza"))
        tot, inc = claims(items, c)
        for i, extra in enumerate(tot):
            sides[i] += extra
        est = ucdp(c)  # UCDP counts all fatalities of the conflict, not per side
        if est:
            est["scope_en"], est["scope_nl"] = "All parties and civilians", "Alle partijen en burgers"
            total.append(est)
        result[c["key"]] = {"sides": sides, "total": total, "incidents": inc}
    return result
