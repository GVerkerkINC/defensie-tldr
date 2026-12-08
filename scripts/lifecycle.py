"""Daily conflict lifecycle: timelines, status (active / ceasefire / dormant / ended), and detection of new conflicts.

Runs once a day from build.py (DAILY=true). Everything it learns is written to data/ and committed by the
workflow, so history survives even though the site only keeps 14 days of articles.
"""
import json
import math
import os
import re
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
STATUS = DATA / "state" / "status.json"
AUTO = DATA / "conflicts_auto.json"
TIMELINE = DATA / "timeline"
UA = "Mozilla/5.0 (compatible; DefensieTLDR/1.0)"


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def read(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return default


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def is_fighting(it):
    return any(p.get("type") in ("strike", "fighting") for p in it.get("places") or []) or "operations" in it["cats"]


def km(a_lat, a_lon, b_lat, b_lon):
    p = math.pi / 180
    h = (math.sin((b_lat - a_lat) * p / 2) ** 2 +
         math.cos(a_lat * p) * math.cos(b_lat * p) * math.sin((b_lon - a_lon) * p / 2) ** 2)
    return 12742 * math.asin(math.sqrt(h))


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:40] or "conflict"


# ------------------------------------------------------------------ timelines
def update_timelines(items, conflicts, today):
    for c in conflicts:
        rel = [it for it in items if c["key"] in it["conflicts"] and it["published"][:10] >= _days_ago(today, 1)]
        path = TIMELINE / f"{c['key']}.json"
        tl = [e for e in read(path, []) if e.get("date") != today]
        top = sorted(rel, key=lambda it: (bool(it.get("ai")), it["published"]), reverse=True)[:5]
        tl.append({"date": today, "count": len(rel), "fighting": sum(1 for it in rel if is_fighting(it)),
                   "top": [{"title_en": it.get("title_en") or it["title_orig"], "title_nl": it.get("title_nl") or it["title_orig"],
                            "link": it["link"], "source": it["source"]} for it in top]})
        write(path, tl[-3650:])


def _days_ago(today, n):
    return (datetime.fromisoformat(today) - timedelta(days=n)).date().isoformat()


# --------------------------------------------------------------------- status
ASSESS_SYSTEM = (
    "You track the status of armed conflicts for a neutral news site. For each conflict you get its key, name and "
    "recent headlines with ids and sources. Return JSON {\"<key>\": {\"ceasefire\": bool, \"ended\": bool, "
    "\"outcome_en\": str|null, \"outcome_nl\": str|null, \"agreement\": str|null, \"end_date\": \"YYYY-MM-DD\"|null, "
    "\"evidence\": [ids]}}. ceasefire = a ceasefire or truce is currently in force. ended = the headlines clearly report "
    "that the conflict as a whole has ended (peace agreement signed and holding, surrender, or one side dissolved); a "
    "ceasefire, talks or a lull is NOT an end. evidence = ids of headlines supporting ceasefire/ended. Be conservative."
)


def update_status(items, conflicts, today, llm_json):
    status = read(STATUS, {})
    week, fortnight = _days_ago(today, 7), _days_ago(today, 14)
    lines = []
    for c in conflicts:
        rel = [it for it in items if c["key"] in it["conflicts"] and it["published"][:10] >= _days_ago(today, 3)][:8]
        if rel:
            lines.append(f"[{c['key']}] {c['name']['en']}\n" + "\n".join(
                f"- {it['id']} | {it['source']} | {it.get('title_en') or it['title_orig']}" for it in rel))
    assess = (llm_json(ASSESS_SYSTEM, "\n\n".join(lines), max_tokens=4000) or {}) if lines else {}
    log("status assessment: " + json.dumps({k: {x: v.get(x) for x in ("ceasefire", "ended")} for k, v in assess.items()
                                             if isinstance(v, dict) and (v.get("ceasefire") or v.get("ended"))}))
    by_id = {it["id"]: it for it in items}
    for c in conflicts:
        key = c["key"]
        st = status.get(key) or {"status": "active", "since": c.get("start") or today, "history": []}
        f7 = sum(1 for it in items if key in it["conflicts"] and it["published"][:10] >= week and is_fighting(it))
        f14 = sum(1 for it in items if key in it["conflicts"] and it["published"][:10] >= fortnight and is_fighting(it))
        tl = read(TIMELINE / f"{key}.json", [])
        a = assess.get(key) or {}
        evidence_sources = {by_id[i]["source"] for i in a.get("evidence") or [] if i in by_id}
        new = st["status"]
        if c.get("status_override"):
            new = c["status_override"]
        elif st["status"] == "ended":
            if f7 >= 3:
                new = "active"  # fighting resumed
        elif a.get("ended") and len(evidence_sources) >= 2 and f14 <= 2:
            new = "ended"
            st["end"] = {"date": a.get("end_date") or today, "outcome_en": a.get("outcome_en"),
                         "outcome_nl": a.get("outcome_nl"), "agreement": a.get("agreement")}
        elif a.get("ceasefire") and len(evidence_sources) >= 1:
            new = "ceasefire"
        elif c.get("level") != "tension" and len(tl) >= 60 and \
                sum(e.get("fighting", 0) for e in tl[-60:]) / (60 / 7) < 2:
            new = "dormant"
        elif c.get("level") != "tension" and tl and len(tl) >= 365 and sum(e.get("fighting", 0) for e in tl[-365:]) == 0:
            new = "ended"
            st["end"] = {"date": today, "outcome_en": "No reported fighting for 12 months",
                         "outcome_nl": "Twaalf maanden geen gevechten gemeld", "agreement": None}
        else:
            new = "active"
        if new == "active" and st["status"] == "ended":
            st.pop("end", None)
        if new != st["status"]:
            log(f"status {key}: {st['status']} -> {new}")
            st["history"].append({"date": today, "from": st["status"], "to": new})
            st["status"], st["since"] = new, today
        st["fighting_7d"] = f7
        status[key] = st
    write(STATUS, status)
    return status


# ------------------------------------------------------------------ detection
DETECT_SYSTEM = (
    "You find NEW armed conflicts for a neutral defence-news site. You get the list of conflicts already tracked "
    "(key, name, countries) and recent headlines (id | source | title) that did not match any tracked conflict. "
    "A new conflict needs ALL of: armed violence between at least two organised parties (at least one a state or an "
    "organised armed group); reported by at least 3 of the headlines from at least 2 different sources; deaths "
    "reported or large-scale military action. Riots, single terror attacks without follow-up, crime, and border "
    "incidents without deaths are not conflicts. Anything that belongs to a tracked conflict is not new. "
    "Return JSON {\"new\": [{\"name_en\", \"name_nl\", \"region_en\", \"region_nl\", \"countries\": [iso2], "
    "\"sides\": [[{\"name_en\", \"name_nl\", \"flag\": iso2|null}], [...]], \"lat\": number, \"lon\": number, "
    "\"level\": \"war\"|\"conflict\", \"start\": \"YYYY-MM-DD\"|null, \"cause_en\", \"cause_nl\" (2 sentences), "
    "\"keywords\": [lowercase place and actor names for matching news], \"evidence\": [ids]}]}. Usually the answer "
    "is {\"new\": []}."
)


def gdelt_global():
    q = "(clashes OR airstrike OR offensive OR militants OR \"armed group\" OR insurgents OR shelling) sourcelang:english"
    url = "https://api.gdeltproject.org/api/v2/doc/doc?" + urllib.parse.urlencode(
        {"query": q, "mode": "artlist", "format": "json", "maxrecords": "75", "timespan": "3d", "sort": "hybridrel"})
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=40) as r:
            body = r.read()
        return json.loads(body).get("articles", []) if body.strip().startswith(b"{") else []
    except Exception as ex:  # noqa: BLE001
        log(f"gdelt global failed: {ex}")
        return []


def detect(items, conflicts, today, llm_json, match):
    auto = read(AUTO, [])
    cands = [{"id": it["id"], "source": it["source"], "title": it.get("title_en") or it["title_orig"]}
             for it in items if not it["conflicts"] and is_fighting(it) and it["published"][:10] >= _days_ago(today, 3)][:60]
    for i, a in enumerate(gdelt_global()):
        hay = f" {a.get('title', '')} ".lower()
        if any(match(hay, c["kw"]) for c in conflicts):
            continue
        cands.append({"id": f"g{i}", "source": a.get("domain", ""), "title": a.get("title", "")})
    # daily review of auto-detected conflicts still in review
    for ac in auto:
        seen = any(ac["key"] in it["conflicts"] and it["published"][:10] >= _days_ago(today, 1) for it in items)
        if seen and today not in ac.setdefault("seen_days", []):
            ac["seen_days"].append(today)
        if ac.get("review") and today >= _days_ago_from(ac["first_seen"], -7):
            if len(ac["seen_days"]) >= 4:
                ac["review"] = False
                log(f"auto conflict confirmed: {ac['key']}")
            else:
                ac["drop"] = True
                log(f"auto conflict dropped: {ac['key']}")
    auto = [a for a in auto if not a.get("drop")]
    created = []
    if len(cands) >= 3:
        known = "\n".join(f"{c['key']}: {c['name']['en']} ({', '.join(c.get('countries', []))})" for c in conflicts)
        heads = "\n".join(f"{c['id']} | {c['source']} | {c['title']}" for c in cands)
        res = llm_json(DETECT_SYSTEM, f"TRACKED:\n{known}\n\nHEADLINES:\n{heads}", max_tokens=4000) or {}
        src = {c["id"]: c["source"] for c in cands}
        for n in res.get("new") or []:
            ev = [e for e in n.get("evidence") or [] if e in src]
            try:
                lat, lon = float(n["lat"]), float(n["lon"])
            except (KeyError, TypeError, ValueError):
                continue
            if len(ev) < 3 or len({src[e] for e in ev}) < 2:
                log(f"detect: rejected {n.get('name_en')} (too little evidence)")
                continue
            countries = {x.lower() for x in n.get("countries") or []}
            dup = next((c for c in conflicts + auto if countries & set(c.get("countries", []))
                        and km(lat, lon, c["lat"], c["lon"]) < 300), None)
            if dup:
                log(f"detect: {n.get('name_en')} belongs to {dup['key']}")
                continue
            key = "auto-" + slug(n.get("name_en", "conflict"))
            if any(c["key"] == key for c in conflicts + auto):
                continue
            kws = [k.lower() for k in n.get("keywords") or [] if isinstance(k, str) and len(k) > 2][:12]
            entry = {"key": key, "lat": lat, "lon": lon, "level": n.get("level") if n.get("level") in ("war", "conflict") else "conflict",
                     "name": {"en": n.get("name_en"), "nl": n.get("name_nl")},
                     "region": {"en": n.get("region_en") or "", "nl": n.get("region_nl") or ""},
                     "background": {"en": n.get("cause_en") or "", "nl": n.get("cause_nl") or ""},
                     "kw": kws, "countries": sorted(countries), "start": n.get("start") or today,
                     "sides": [[{"name": {"en": p.get("name_en"), "nl": p.get("name_nl")}, **({"flag": p["flag"].lower()} if p.get("flag") else {"kind": "group"})}
                                for p in side if isinstance(p, dict)] for side in (n.get("sides") or [[], []])[:2]],
                     "gdelt": "(" + " OR ".join(f'"{k}"' if " " in k else k for k in kws[:5]) + ") (attack OR fighting OR killed)" if kws else None,
                     "auto": True, "review": True, "first_seen": today, "seen_days": [today]}
            auto.append(entry)
            created.append(entry)
            log(f"detect: NEW conflict {key}")
    write(AUTO, auto)
    for e in created:
        open_issue(e)
    return auto


def _days_ago_from(day, n):
    return (datetime.fromisoformat(day) - timedelta(days=n)).date().isoformat()


def open_issue(entry):
    repo, token = os.environ.get("GITHUB_REPOSITORY"), os.environ.get("GITHUB_TOKEN")
    if not repo or not token:
        return
    body = (f"The site detected a possible new conflict: **{entry['name']['en']}** / {entry['name']['nl']}\n\n"
            f"{entry['background']['en']}\n\nCountries: {', '.join(entry['countries'])}\n\n"
            f"It is shown as *In review* for 7 days and becomes permanent if news keeps coming in. "
            f"To remove it now, delete it from `data/conflicts_auto.json`.")
    req = urllib.request.Request(f"https://api.github.com/repos/{repo}/issues", method="POST",
                                 data=json.dumps({"title": f"New conflict detected: {entry['name']['en']}", "body": body}).encode(),
                                 headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json",
                                          "User-Agent": UA})
    try:
        urllib.request.urlopen(req, timeout=30).read()
    except Exception as ex:  # noqa: BLE001
        log(f"issue failed: {ex}")


def run(items, conflicts, llm_json, match):
    today = datetime.now(timezone.utc).date().isoformat()
    update_timelines(items, conflicts, today)
    status = update_status(items, conflicts, today, llm_json)
    detect(items, conflicts, today, llm_json, match)
    return status
