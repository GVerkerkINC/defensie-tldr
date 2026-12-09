"""Tijdlijn: important events per conflict, kept for a year.

Every few hours (with the highlights) the model reads the summarised articles of the last 24 hours and
names the events that matter: a major strike, a front-line change, an escalation, a ceasefire or talks,
a big weapons delivery. Each event keeps the titles and links of its articles, because news.json drops
articles after a day or two.

Storage: site/data/events.json (deployed, and kept on the `state` branch between runs). The daily run
also commits a copy to data/state/events.json, the fallback when the state branch is missing.
Trend signals (scripts/signals.py) add their own entries ("kind": "signal") to the same file.
"""
import hashlib
import json
import re
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE_FILE = ROOT / "site" / "data" / "events.json"
ARCHIVE_FILE = ROOT / "data" / "state" / "events.json"
KEEP_DAYS = 400
MAX_EVENTS = 4000
MAX_LINES = 42      # Groq's free tier: ~8K tokens per minute, input and output together
PER_CONFLICT = 6
KINDS = ("attack", "battle", "escalation", "diplomacy", "weapons", "humanitarian", "other")

SYSTEM = (
    "You keep a timeline of important events per armed conflict for a neutral defence-news site. You get the "
    "articles of the last 24 hours per conflict (id | date | source | headline - summary) and the events already "
    "on the timeline for the last days. Return JSON: {\"events\": [{\"conflict\": str, \"date\": \"YYYY-MM-DD\", "
    "\"title_en\": str, \"title_nl\": str, \"summary_en\": str, \"summary_nl\": str, \"importance\": 1|2|3, "
    "\"kind\": \"attack\"|\"battle\"|\"escalation\"|\"diplomacy\"|\"weapons\"|\"humanitarian\"|\"other\", "
    "\"place\": str|null, \"lat\": number|null, \"lon\": number|null, \"ids\": [str]}]}. "
    "Only real events that change the picture of the conflict: a major attack or strike, a town or area taken or "
    "lost, a new front or escalation, a ceasefire, talks or an agreement, a large weapons delivery or a new weapon "
    "used, a major humanitarian event. NOT commentary, analysis, routine daily claims or minor incidents. At most 2 "
    "events per conflict and none when nothing important happened. Do not repeat an event that is already on the "
    "timeline. importance: 3 = turning point, 2 = important, 1 = notable. title: max 9 words. summary: 1 sentence "
    "with the key facts (who, what, where, numbers). date: the day the event happened. place: the town or region, "
    "with approximate coordinates, or null. ids: 1-4 ids of the articles it is based on. Use only facts in the "
    "articles; attribute one side's claims ('According to Russia' / 'Volgens Rusland'). Dutch must be natural Dutch."
)


def load():
    for path in (SITE_FILE, ARCHIVE_FILE):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(data, dict) and isinstance(data.get("events"), list):
                return data
        except Exception:  # noqa: BLE001
            continue
    return {"generated": None, "ai_run": None, "events": []}


def save(doc, now):
    cutoff = (now - timedelta(days=KEEP_DAYS)).strftime("%Y-%m-%d")
    ev = [e for e in doc["events"] if e.get("date", "") >= cutoff]
    ev.sort(key=lambda e: (e.get("date", ""), e.get("importance", 1)), reverse=True)
    doc["events"] = ev[:MAX_EVENTS]
    doc["generated"] = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    SITE_FILE.parent.mkdir(parents=True, exist_ok=True)
    SITE_FILE.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def due(doc, now, force):
    """An AI pass every 6 hours (or on a full rebuild); in between the timeline stays as it is."""
    last = doc.get("ai_run")
    if force or not last:
        return True
    try:
        return now - datetime.fromisoformat(last.replace("Z", "+00:00")) >= timedelta(hours=5, minutes=30)
    except ValueError:
        return True


def _pick(items, now, conflicts):
    keys = {c["key"] for c in conflicts}
    since = (now - timedelta(hours=24)).strftime("%Y-%m-%dT%H:%M:%SZ")
    per = {}
    for it in sorted(items, key=lambda x: x["published"], reverse=True):
        if it.get("published", "") < since or not it.get("ai"):
            continue
        for k in it.get("conflicts") or []:
            if k in keys and len(per.setdefault(k, [])) < PER_CONFLICT:
                per[k].append(it)
                break
    # fair share over conflicts within the line budget: round robin
    picked, rnd = [], 0
    while len(picked) < MAX_LINES and any(len(v) > rnd for v in per.values()):
        for k in sorted(per, key=lambda k: -len(per[k])):
            if len(per[k]) > rnd and len(picked) < MAX_LINES:
                picked.append((k, per[k][rnd]))
        rnd += 1
    return picked


def _num(v, lo, hi):
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return round(f, 3) if lo <= f <= hi else None


def update(items, conflicts, llm_json, now, force=False, log=print):
    """Add new AI-picked events to the timeline file. Never fails the build."""
    doc = load()
    if not due(doc, now, force):
        log("events: not due, keeping the timeline")
        save(doc, now)
        return doc
    picked = _pick(items, now, conflicts)
    if len(picked) < 3:
        log(f"events: only {len(picked)} recent articles, skipping")
        save(doc, now)
        return doc
    names = {c["key"]: c["name"]["en"] for c in conflicts}
    recent_from = (now - timedelta(days=4)).strftime("%Y-%m-%d")
    known = [e for e in doc["events"] if e.get("date", "") >= recent_from and e.get("kind") != "signal"]
    lines, cur = [], None
    for k, it in picked:
        if k != cur:
            lines.append(f"\n[{k}] {names.get(k, k)}")
            cur = k
        lines.append(f"{it['id']} | {it['published'][:10]} | {it['source']} | {it.get('title_en') or it['title_orig']}"
                     + (f" - {(it.get('tldr_en') or '')[:130]}" if it.get("tldr_en") else ""))
    user = ("ARTICLES (last 24 hours, per conflict):" + "\n".join(lines) +
            "\n\nALREADY ON THE TIMELINE:\n" +
            ("\n".join(f"- {e['conflict']} | {e['date']} | {e['title_en']}" for e in known[:40]) or "(none)"))
    res = llm_json(SYSTEM, user, max_tokens=3500)
    if not res:  # quota or model trouble: try again on the next hourly run
        log("events: no answer from the model")
        save(doc, now)
        return doc
    doc["ai_run"] = now.strftime("%Y-%m-%dT%H:%M:%SZ")
    by_id = {it["id"]: it for it in items}
    used = {i for e in doc["events"] for i in e.get("ids") or []}
    today = now.strftime("%Y-%m-%d")
    added = 0
    for e in res.get("events") or []:
        if not isinstance(e, dict) or e.get("conflict") not in names:
            continue
        texts = {k: str(e.get(k) or "").strip()[:300] for k in ("title_en", "title_nl", "summary_en", "summary_nl")}
        if not texts["title_en"] or not texts["title_nl"]:
            continue
        ids = [i for i in (e.get("ids") or []) if isinstance(i, str) and i in by_id][:4]
        if not ids or used & set(ids):
            continue  # every event rests on real articles; articles already used mean it is a repeat
        date = str(e.get("date") or "")
        first = min(by_id[i]["published"][:10] for i in ids)
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date) or date > today or date < (now - timedelta(days=3)).strftime("%Y-%m-%d"):
            date = first
        try:
            imp = max(1, min(3, int(e.get("importance") or 1)))
        except (TypeError, ValueError):
            imp = 1
        lat, lon = _num(e.get("lat"), -90, 90), _num(e.get("lon"), -180, 180)
        ev = {"id": hashlib.sha1((e["conflict"] + texts["title_en"] + date).encode()).hexdigest()[:10],
              "conflict": e["conflict"], "date": date, "kind": e.get("kind") if e.get("kind") in KINDS else "other",
              "importance": imp, **texts,
              "place": str(e.get("place") or "")[:60] or None,
              "lat": lat if lon is not None else None, "lon": lon if lat is not None else None,
              "ids": ids,
              "sources": [{"source": by_id[i]["source"], "link": by_id[i]["link"],
                           "title_en": by_id[i].get("title_en") or by_id[i]["title_orig"],
                           "title_nl": by_id[i].get("title_nl") or by_id[i]["title_orig"]} for i in ids]}
        doc["events"].append(ev)
        used |= set(ids)
        added += 1
    log(f"events: {added} new events from {len(picked)} articles")
    save(doc, now)
    return doc
