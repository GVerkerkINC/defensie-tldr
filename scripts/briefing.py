"""Daily briefing: five points on what changed in the last 24 hours and why it matters.

Made once a day (the daily run, 06:05 Dutch time) from the summarised articles of the past
24 hours. Every other run keeps the briefing from the previous news.json. A copy of each day's
briefing is kept in data/state/briefings/ (committed by the daily run) as an archive.
"""
import json
import os
from datetime import timedelta
from pathlib import Path

ARCHIVE = Path(__file__).resolve().parent.parent / "data" / "state" / "briefings"
MAX_LINES = 45   # Groq's free tier allows ~8K tokens per minute, input and output together
POINTS = 5

SYSTEM = (
    "You are the editor of a neutral, factual daily defence briefing for Dutch readers. You get the news "
    "articles of the last 24 hours (id | source (source type) | conflicts | headline - summary), the list of "
    "conflicts, and yesterday's briefing. Write the 5 most important developments of the last 24 hours. "
    "Return JSON: {\"points\": [{\"title_en\": str, \"title_nl\": str, \"what_en\": str, \"what_nl\": str, "
    "\"why_en\": str, \"why_nl\": str, \"conflict\": str|null, \"ids\": [str]}]}. "
    "title: max 10 words. what: 1-2 sentences on what happened or changed, with the key facts (who, where, "
    "numbers, systems). why: 1 sentence on why it matters (consequences for the conflict, NATO, Europe or the "
    "Netherlands). conflict: the conflict key the point is about, or null. ids: 1-4 ids of the articles the "
    "point is based on. Rules: use only facts in the given articles; do not speculate. Focus on what is new "
    "compared to yesterday's briefing; do not repeat a point from yesterday unless something changed, and then "
    "say what changed. Prefer stories confirmed by several sources. Cover different conflicts and topics "
    "(operations, weapon and radar systems, procurement, policy) when the news allows. When a claim comes from "
    "a 'state' or 'state-funded' source or from one side, attribute it ('According to TASS' / 'Volgens TASS'). "
    "Dutch must be natural Dutch. Order the points by importance."
)


def _line(it, conf_names):
    conf = ",".join(it.get("conflicts") or []) or "-"
    summary = (it.get("tldr_en") or "")[:140]
    return f"{it['id']} | {it['source']} ({it.get('stype') or 'independent'}) | {conf} | {it.get('title_en') or it['title_orig']}" \
           + (f" - {summary}" if summary else "")


def _pick(items, now, highlights=()):
    """Articles of the last 24 hours with an AI summary, most relevant first: today's highlights, then
    conflict news (at most 12 per conflict, so one war does not crowd out the rest), then the newest."""
    since = (now - timedelta(hours=24)).strftime("%Y-%m-%dT%H:%M:%SZ")
    recent = [it for it in items if it.get("published", "") >= since and it.get("ai")]
    if len(recent) < 15:  # quiet day: widen the window
        since = (now - timedelta(hours=36)).strftime("%Y-%m-%dT%H:%M:%SZ")
        recent = [it for it in items if it.get("published", "") >= since and it.get("ai")]
    hl = {h.get("id") for h in highlights or []}
    recent.sort(key=lambda it: (it["id"] in hl, bool(it.get("conflicts")), it["published"]), reverse=True)
    picked, per_conflict = [], {}
    for it in recent:
        main = (it.get("conflicts") or [None])[0]
        if main and per_conflict.get(main, 0) >= 12 and it["id"] not in hl:
            continue
        per_conflict[main] = per_conflict.get(main, 0) + 1
        picked.append(it)
        if len(picked) == MAX_LINES:
            break
    return sorted(picked, key=lambda it: it["published"], reverse=True), len(recent)


def _clean(points, ids, conflict_keys):
    out = []
    for p in points or []:
        if not isinstance(p, dict):
            continue
        texts = {k: str(p.get(k) or "").strip() for k in
                 ("title_en", "title_nl", "what_en", "what_nl", "why_en", "why_nl")}
        if not all(texts.values()):
            continue
        refs = [i for i in (p.get("ids") or []) if isinstance(i, str) and i in ids][:4]
        if not refs:
            continue  # every point must rest on at least one real article
        conflict = p.get("conflict") if p.get("conflict") in conflict_keys else None
        if not conflict:  # take it from the articles when they agree
            common = set.intersection(*(set(ids[i].get("conflicts") or []) for i in refs))
            conflict = next(iter(common)) if len(common) == 1 else None
        out.append({**{k: v[:400] for k, v in texts.items()}, "conflict": conflict, "ids": refs})
    return out[:POINTS]


def due(previous_briefing, now, daily):
    """Make a new briefing on the daily run, or when today's is missing after 05:00 UTC (daily run failed)."""
    if os.environ.get("NEWS_ONLY") == "true":
        return False
    if daily:
        return True
    have = (previous_briefing or {}).get("date")
    return have != now.strftime("%Y-%m-%d") and now.hour >= 5


def build(items, conflicts, previous_briefing, llm_json, now, daily, log=print, highlights=()):
    """Return the briefing for news.json: a new one when due, otherwise the previous one."""
    prev = previous_briefing if isinstance(previous_briefing, dict) else None
    if not due(prev, now, daily):
        return prev
    picked, n_recent = _pick(items, now, highlights)
    if len(picked) < 5:
        log(f"briefing: only {len(picked)} recent articles, keeping the previous briefing")
        return prev
    conf_names = {c["key"]: c["name"]["en"] for c in conflicts}
    yesterday = "\n".join(f"- {p['title_en']}: {p['what_en']}" for p in (prev or {}).get("points", [])) or "(none)"
    user = ("ARTICLES (last 24 hours):\n" + "\n".join(_line(it, conf_names) for it in picked) +
            "\n\nCONFLICTS:\n" + "\n".join(f"{k}: {v}" for k, v in conf_names.items()) +
            "\n\nYESTERDAY'S BRIEFING:\n" + yesterday)
    res = llm_json(SYSTEM, user, max_tokens=3000)
    by_id = {it["id"]: it for it in items}
    points = _clean((res or {}).get("points"), by_id, set(conf_names))
    if len(points) < 3:
        log(f"briefing: model gave {len(points)} usable points, keeping the previous briefing")
        return prev
    brief = {"date": now.strftime("%Y-%m-%d"), "generated": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
             "articles": n_recent, "points": points}
    try:
        ARCHIVE.mkdir(parents=True, exist_ok=True)
        # The archive copy carries the article titles and links, because news.json drops old articles.
        arch = {**brief, "points": [{**p, "sources": [{"id": i, "title": by_id[i].get("title_en") or by_id[i]["title_orig"],
                                                        "source": by_id[i]["source"], "link": by_id[i]["link"]}
                                                       for i in p["ids"]]} for p in points]}
        (ARCHIVE / f"{brief['date']}.json").write_text(json.dumps(arch, ensure_ascii=False, indent=1), encoding="utf-8")
    except Exception as ex:  # noqa: BLE001
        log(f"briefing archive failed: {ex}")
    log(f"briefing: {len(points)} points from {len(picked)} of {n_recent} recent articles")
    return brief
