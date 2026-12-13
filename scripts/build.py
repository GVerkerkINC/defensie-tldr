#!/usr/bin/env python3
"""Build the Defensie TLDR data file.

Fetches the RSS feeds in data/feeds.json, tags items with categories and
conflicts, writes bilingual (EN/NL) TLDR summaries, and writes
site/data/news.json.

Summaries use Google Gemini's free tier when the GEMINI_API_KEY secret is
set. If it is not set or the quota runs out, the script falls back to a short
extract of the feed text, so the site always builds.

State between runs is the previous news.json, kept on the repository's
`state` branch (PREVIOUS_FILE; PREVIOUS_URL is a fallback), so summaries are
not regenerated and the build can be skipped when no new articles have
appeared. The site itself is private, so it cannot be fetched anonymously.
"""
import calendar
import hashlib
import html
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

import feedparser

sys.path.insert(0, str(Path(__file__).resolve().parent))
import conflict_data  # noqa: E402
import sources  # noqa: E402
import field  # noqa: E402
import lifecycle  # noqa: E402
import losses  # noqa: E402
import briefing  # noqa: E402  (parked: see BRIEFING below)
import events  # noqa: E402
import archive  # noqa: E402
import gfields  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = ROOT / "site" / "data" / "news.json"
SYSTEMS_OUT = ROOT / "site" / "data" / "systems.json"
TERRITORY_OUT = ROOT / "site" / "data" / "ukraine_territory.geojson"
ARCHIVE_DIR = ROOT / "site" / "data" / "archive"

WINDOW_DAYS = int(os.environ.get("WINDOW_DAYS", "14"))
MAX_ITEMS = 500
MAX_NEW_SUMMARIES = int(os.environ.get("MAX_NEW_SUMMARIES", "40"))
BATCH = 10
# AI providers (OpenAI-compatible chat endpoints), tried in order. A model that answers 429
# (quota) is skipped for the rest of the run, so the free quotas of several providers add up.
# Each provider is only used when its key is set. FREE_LLM_API is a generic slot for any
# OpenAI-compatible endpoint, such as a self-hosted FreeLLMAPI router (base URL ending in /v1).
GROQ_KEY = os.environ.get("GROQ_API_KEY", "")
GEMINI_KEY = os.environ.get("GEMINI_API_KEY", "")
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
_free_base = (os.environ.get("FREE_LLM_API_URL") or "").strip().rstrip("/")
_PROVIDER_SPECS = [
    # name, key, chat-completions URL, models (env override, then default)
    ("groq", GROQ_KEY, GROQ_URL,
     os.environ.get("GROQ_MODELS") or "openai/gpt-oss-120b,qwen/qwen3.8-27b,openai/gpt-oss-20b"),
    ("gemini", GEMINI_KEY, GEMINI_URL,
     os.environ.get("GEMINI_MODELS") or "gemini-flash-lite-latest,gemini-flash-latest"),
    ("mistral", os.environ.get("MISTRAL_API_KEY", ""), "https://api.mistral.ai/v1/chat/completions",
     os.environ.get("MISTRAL_MODELS") or "mistral-small-latest,mistral-medium-latest"),
    ("freellm", os.environ.get("FREE_LLM_API_KEY", ""),
     (_free_base if _free_base.endswith("/chat/completions") else _free_base + "/chat/completions") if _free_base else "",
     os.environ.get("FREE_LLM_API_MODELS") or "auto"),
]
PROVIDERS = [(name, url, key, m.strip()) for name, key, url, models in _PROVIDER_SPECS if key and url
             for m in models.split(",") if m.strip()]
if os.environ.get("PREFER") == "gemini":  # system cards: Gemini first for quality
    PROVIDERS.sort(key=lambda p: p[0] != "gemini")
MODELS = [p[3] for p in PROVIDERS]
PREVIOUS_FILE = os.environ.get("PREVIOUS_FILE", "")
PREVIOUS_URL = os.environ.get("PREVIOUS_URL", "")
FORCE = os.environ.get("FORCE", "") == "true"
DAILY = os.environ.get("DAILY", "") == "true"  # once a day: lifecycle, timelines, detection
# News-only update (started by the frequent news check): only the RSS feeds, summaries for new
# articles and article-derived data. Highlights, GDELT, field posts and statistics keep their
# values from the last hourly run.
NEWS_ONLY = os.environ.get("NEWS_ONLY", "") == "true"
# The daily briefing is parked (not shown on the site; it will come back as an e-mail). Set BRIEFING=true
# to make it again; the code in scripts/briefing.py and site/briefing.js is kept for that.
BRIEFING = os.environ.get("BRIEFING", "") == "true"
UA = "Mozilla/5.0 (compatible; DefensieTLDR/1.0; +https://github.com/)"

NOW = datetime.now(timezone.utc)


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def http_get(url, timeout=25):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def clean(text, limit=600):
    text = re.sub(r"<[^>]+>", " ", text or "")
    text = html.unescape(text)
    text = re.sub(r"\s+", " ", text).strip()
    # Drop common feed boilerplate
    text = re.sub(r"The post .*? appeared first on .*?\.?$", "", text).strip()
    text = re.sub(r"\[…\]|\[\.\.\.\]|Continue reading.*$", "", text).strip()
    return text[:limit]


def first_sentences(text, n=2, limit=280):
    parts = re.split(r"(?<=[.!?])\s+", text)
    out = " ".join(parts[:n]).strip()
    return out if len(out) <= limit else out[: limit - 1].rsplit(" ", 1)[0] + "…"


def find_image(e):
    for key in ("media_content", "media_thumbnail"):
        for m in e.get(key, []) or []:
            if m.get("url"):
                return m["url"]
    for l in e.get("links", []) or []:
        if l.get("rel") == "enclosure" and str(l.get("type", "")).startswith("image"):
            return l.get("href")
    m = re.search(r'<img[^>]+src="([^"]+)"', e.get("summary", "") or "")
    return m.group(1) if m else None


_kw_cache = {}


def match_keywords(text, kws):
    """Count keywords that occur at the start of a word (so 'mali' does not match 'somalia')."""
    n = 0
    for k in kws:
        rx = _kw_cache.get(k)
        if rx is None:
            rx = _kw_cache[k] = re.compile(
                r"(?<![a-z0-9\u00e0-\u00ff])" + re.escape(k.strip())
                + (r"(?![a-z0-9\u00e0-\u00ff])" if k.endswith(" ") else ""))
        if rx.search(text):
            n += 1
    return n


LABELS = sources.load_labels()


def make_item(link, title, desc, pub, source, lang, image, categories, conflicts, filter_kw):
    hay = f" {title} {desc} ".lower()
    confl = [c["key"] for c in conflicts if match_keywords(hay, c["kw"])]
    if filter_kw is not None and not confl and match_keywords(hay, filter_kw) < 2:
        return None  # general news feed: keep only defence- or conflict-related items
    cats = [k for k, c in categories.items() if match_keywords(hay, c["kw"])]
    if confl and "operations" not in cats:
        cats.append("operations")
    domain = urllib.parse.urlparse(link).netloc.lower().removeprefix("www.")
    return {
        "id": hashlib.sha1(link.encode()).hexdigest()[:12],
        "link": link,
        "source": source,
        "stype": sources.label_for(LABELS, domain, source) or "independent",
        "lang": lang,
        "published": pub.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "title_orig": title,
        "desc": desc,
        "image": image,
        "cats": cats,
        "conflicts": confl,
    }


def fetch_items(feeds, categories, conflicts, gdelt=True):
    items, status = [], []
    all_kw = {k for c in categories.values() for k in c["kw"]}
    cutoff = NOW - timedelta(days=WINDOW_DAYS)
    for f in feeds:
        parsed, last_err = None, None
        for url in [f["url"], *f.get("fallback_urls", [])]:
            if "news.google.com" in url:
                time.sleep(3)  # Google News rate-limits quick successive requests
            try:
                parsed = feedparser.parse(http_get(url))
                if parsed.entries:
                    break
            except Exception as ex:  # noqa: BLE001
                last_err = ex
        try:
            if parsed is None:
                raise last_err or RuntimeError("no data")
            entries = parsed.entries
            log(f"{f['name']}: {len(entries)} entries")
            status.append({"name": f["name"], "ok": bool(entries), "count": len(entries)})
        except Exception as ex:  # noqa: BLE001
            log(f"feed failed: {f['name']}: {ex}")
            status.append({"name": f["name"], "ok": False, "count": 0})
            continue
        for e in entries:
            link = e.get("link")
            title = clean(e.get("title", ""), 300)
            if not link or not title:
                continue
            t = e.get("published_parsed") or e.get("updated_parsed")
            pub = datetime.fromtimestamp(calendar.timegm(t), timezone.utc) if t else NOW
            if pub > NOW + timedelta(hours=2):
                pub = NOW
            if pub < cutoff:
                continue
            source = f["name"]
            desc = clean(e.get("summary", "") or e.get("description", ""))
            if "news.google.com" in f["url"]:
                # Google News: real publisher is in <source>, and the summary only repeats the title
                source = (e.get("source") or {}).get("title") or source
                title = re.sub(r"\s+-\s+[^-]+$", "", title)
                desc = ""
            it = make_item(link, title, desc, pub, source, f["lang"], find_image(e), categories, conflicts,
                           all_kw if f.get("filter") else None)
            if it:
                items.append(it)
    # Non-English regional coverage per conflict via GDELT; a third of the conflicts per run
    gd = 0
    for i, c in enumerate(conflicts):
        if not gdelt or i % 3 != NOW.hour % 3 or not c.get("gdelt"):
            continue
        if sources.gdelt_blocked:
            break
        for a in sources.gdelt_conflict(c):
            if a["published"] < cutoff:
                continue
            it = make_item(a["link"], clean(a["title"], 300), "", a["published"], a["domain"], a["lang"], a["image"],
                           categories, conflicts, None)
            if it:
                if c["key"] not in it["conflicts"]:
                    it["conflicts"].append(c["key"])
                if "operations" not in it["cats"]:
                    it["cats"].append("operations")
                it["via"] = "gdelt"
                items.append(it)
                gd += 1
        time.sleep(5)  # GDELT asks for at most one request every 5 seconds
    if gdelt:
        status.append({"name": "GDELT", "ok": gd > 0, "count": gd})
    # de-duplicate by id and by near-identical title
    seen_ids, seen_titles, unique = set(), set(), []
    for it in sorted(items, key=lambda x: x["published"], reverse=True):
        norm = re.sub(r"[\W_]", "", it["title_orig"].lower())[:80]
        if it["id"] in seen_ids or norm in seen_titles:
            continue
        seen_ids.add(it["id"])
        seen_titles.add(norm)
        unique.append(it)
    return unique[:MAX_ITEMS], status


# ---------------------------------------------------------------- LLM helpers
_llm_disabled = False
_llm_calls = 0
_exhausted = set()


def llm_json(system, user, max_tokens=3000):
    """Call the first available AI model and return parsed JSON, or None on any failure.

    Overload (5xx) is retried once; quota errors (429) move on to the next model.
    """
    global _llm_disabled, _llm_calls
    if _llm_disabled or not PROVIDERS:
        return None
    for name, url, key, model in [p for p in PROVIDERS if (p[0], p[3]) not in _exhausted]:
        for attempt in range(2):
            if _llm_calls:
                time.sleep(5 + attempt * 20)  # stay under per-minute limits
            _llm_calls += 1
            mt = max_tokens
            if name == "groq":  # Groq counts input + max_tokens against an ~8K tokens-per-minute limit
                mt = max(800, min(max_tokens, 7600 - (len(system) + len(user)) // 3))
            payload = {
                "model": model,
                "temperature": 0.2,
                "max_tokens": mt,
                "response_format": {"type": "json_object"},
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            }
            if "gpt-oss" in model:
                payload["reasoning_effort"] = "low"
            req = urllib.request.Request(url, data=json.dumps(payload).encode(), method="POST", headers={
                "Authorization": f"Bearer {key}",
                "Content-Type": "application/json",
                "Accept": "application/json",
                "User-Agent": UA,
            })
            raw = b""
            try:
                with urllib.request.urlopen(req, timeout=180) as r:
                    raw = r.read()
                content = json.loads(raw)["choices"][0]["message"]["content"]
                content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content.strip())
                return json.loads(content)
            except urllib.error.HTTPError as ex:
                body = ex.read()
                log(f"LLM {name}/{model} HTTP {ex.code}: {body[:200]!r}")
                if ex.code == 429 and b"Request too large" in body:
                    break  # this request is too big for the model's per-minute limit; smaller ones still fit
                retry_after = ex.headers.get("Retry-After") if ex.headers else None
                if ex.code == 429 and attempt == 0 and retry_after and float(retry_after) <= 65:
                    time.sleep(float(retry_after) + 1)  # per-minute limit: wait and retry this model
                    continue
                if ex.code in (401, 403, 404, 429):
                    _exhausted.add((name, model))  # no access, unknown model or out of quota
                    break
                if ex.code not in (500, 502, 503, 504):
                    break
            except Exception as ex:  # noqa: BLE001
                log(f"LLM {name}/{model} error: {ex}; response starts: {raw[:200]!r}")
                break
    if len(_exhausted) >= len(PROVIDERS):
        _llm_disabled = True
    return None


SUMMARY_SYSTEM = (
    "You are an editor for a neutral, factual defence-news digest. Articles can be in any language. For each "
    "article you get an id, source, source type, language, title and (sometimes) feed text. Return JSON: "
    "{\"items\": [{\"id\": str, \"title_en\": str, \"title_nl\": str, \"tldr_en\": str, \"tldr_nl\": str, "
    "\"systems\": [str], \"places\": [{\"name\": str, \"lat\": number, \"lon\": number, "
    "\"type\": \"strike\"|\"fighting\"|\"other\"}], \"loss_claims\": [{\"party\": str, \"metric\": str, "
    "\"value\": int, \"claimed_by\": str, \"scope\": \"total\"|\"incident\", \"since\": \"YYYY-MM-DD\"|null}], "
    + gfields.SCHEMA + "}]}. "
    "Titles: concise English and Dutch translation of the headline (max 14 words). TLDR: 1-2 short sentences with "
    "the key facts (who, what, where, numbers, systems); if there is no text, base it on the title only and do not "
    "add facts. Use only facts in the given text; do not speculate. When the source type is 'state' or "
    "'state-funded', or the text reports one side's claim, attribute it ('According to TASS, ...' / 'Volgens TASS "
    "...') instead of stating it as fact. Dutch must be natural Dutch. Keep names of weapon systems as-is. "
    "systems: names of specific military systems mentioned (e.g. 'Patriot', 'Shahed-136', 'Leopard 2'), [] if none. "
    "places: only specific towns/regions where a military event in the article happened, with approximate "
    "coordinates; [] if none or unclear. loss_claims: only explicit numbers of losses stated in the text "
    "(metric one of killed, wounded, killed_or_wounded, captured, tanks, armoured_vehicles, artillery, aircraft, "
    "helicopters, drones, ships, air_defence), party = whose losses, claimed_by = who states the number, scope = 'total' only for a cumulative figure for the "
    "whole conflict or a stated long period (then since = its start date if stated), otherwise 'incident' (one attack, "
    "one day or one battle); [] if none. " + gfields.RULES
)

HIGHLIGHTS_SYSTEM = (
    "You are an editor for a neutral, factual defence-news digest. You get recent headlines with ids. Return JSON: "
    "{\"highlights\": [{\"id\": str, \"en\": str, \"nl\": str, \"more_en\": str, \"more_nl\": str}]}. "
    "highlights: the 6 most significant stories (operations, major weapon or radar systems, big "
    "procurement, policy), each with a one-sentence explanation of why it matters (en/nl) and a 3-5 sentence summary "
    "with context (more_en/more_nl) based only on the given text. Prefer diversity."
)

CONFLICTS_SYSTEM = (
    "You are an editor for a neutral, factual defence-news digest. You get a list of conflicts with keys and their "
    "most recent headlines (newest first). Return JSON: {\"conflicts\": {\"<key>\": {\"en\": str, \"nl\": str}}}. "
    "For every conflict key in the input, one or two sentences on the latest developments, based only on those "
    "headlines. Attribute one side's claims. Dutch must be natural Dutch."
)


def clean_places(places):
    out = []
    for p in places or []:
        try:
            lat, lon = float(p["lat"]), float(p["lon"])
        except (KeyError, TypeError, ValueError):
            continue
        if -90 <= lat <= 90 and -180 <= lon <= 180 and p.get("name"):
            out.append({"name": str(p["name"])[:60], "lat": round(lat, 3), "lon": round(lon, 3),
                        "type": p.get("type") if p.get("type") in ("strike", "fighting") else "other"})
    return out[:5]


def clean_claims(claims):
    out = []
    for c in claims or []:
        try:
            v = int(c["value"])
        except (KeyError, TypeError, ValueError):
            continue
        if v > 0 and c.get("party") and c.get("metric"):
            since = str(c.get("since") or "")
            out.append({"party": str(c["party"])[:60], "metric": str(c["metric"])[:30], "value": v,
                        "claimed_by": str(c.get("claimed_by") or "")[:60],
                        "scope": "total" if c.get("scope") == "total" else "incident",
                        "since": since if re.fullmatch(r"\d{4}-\d{2}-\d{2}", since) else None})
    return out[:4]


def summarize(items, prev):
    for it in items:
        p = prev.get(it["id"])
        if p and p.get("ai"):
            for k in ("title_en", "title_nl", "tldr_en", "tldr_nl", "sys_names", "places", "loss_claims", *gfields.KEYS):
                if k in p:
                    it[k] = p.get(k)
            it["ai"] = True
    todo = [it for it in items if not it.get("ai")][:MAX_NEW_SUMMARIES]
    for i in range(0, len(todo), BATCH):
        chunk = todo[i:i + BATCH]
        payload = "\n\n".join(
            f"id: {it['id']}\nsource: {it['source']} ({it.get('stype', 'independent')})\nlanguage: {it['lang']}\n"
            f"title: {it['title_orig']}\ntext: {it['desc'][:500]}"
            for it in chunk)
        res = llm_json(SUMMARY_SYSTEM, payload, max_tokens=6000)
        if not res:
            if _llm_disabled:
                break
            continue
        rows = res if isinstance(res, list) else res.get("items", []) if isinstance(res, dict) else []
        by_id = {r.get("id"): r for r in rows if isinstance(r, dict)}
        for it in chunk:
            r = by_id.get(it["id"])
            if r and all(r.get(k) for k in ("title_en", "title_nl", "tldr_en", "tldr_nl")):
                for k in ("title_en", "title_nl", "tldr_en", "tldr_nl"):
                    it[k] = str(r[k]).strip()
                it["sys_names"] = [str(x)[:60] for x in (r.get("systems") or []) if isinstance(x, str)][:8]
                it["places"] = clean_places(r.get("places"))
                it["loss_claims"] = clean_claims(r.get("loss_claims"))
                it.update(gfields.clean(r))
                it["ai"] = True
    for it in items:
        if not it.get("ai"):
            fallback = first_sentences(it["desc"]) if it["desc"] else ""
            it["ai"] = False
            it["title_en"] = it["title_nl"] = it["title_orig"]
            it["tldr_en"] = it["tldr_nl"] = fallback


def conflict_updates(items, conflicts, prev_latest):
    """One or two sentences per conflict on the latest developments (the 'Laatste' line on the map and cards)."""
    conf_lines = []
    for c in conflicts:
        rel = [f"{it['title_en']} ({it['source']})" for it in items if c["key"] in it["conflicts"]][:8]
        if rel:
            conf_lines.append(f"[{c['key']}] {c['name']['en']}:\n- " + "\n- ".join(t[:160] for t in rel))
    latest = dict(prev_latest or {})
    # Two halves keep each request well within the free tiers' per-minute token limits.
    half = (len(conf_lines) + 1) // 2
    for part in (conf_lines[:half], conf_lines[half:]):
        if not part:
            continue
        res = llm_json(CONFLICTS_SYSTEM, "CONFLICTS:\n" + "\n\n".join(part), max_tokens=3000)
        for k, v in ((res or {}).get("conflicts") or {}).items():
            if isinstance(v, dict) and v.get("en") and v.get("nl"):
                latest[k] = {"en": str(v["en"]).strip(), "nl": str(v["nl"]).strip()}
    keys = {c["key"] for c in conflicts}
    return {k: v for k, v in latest.items() if k in keys}


def digest(items, conflicts, prev_digest):
    prev_digest = prev_digest or {}
    recent = items[:45]
    lines = [f"{it['id']} | {it['source']} | {it['title_en']} | {(it.get('tldr_en') or it.get('desc') or '')[:160]}"
             for it in recent]
    res = llm_json(HIGHLIGHTS_SYSTEM, "HEADLINES:\n" + "\n".join(lines), max_tokens=4000)
    latest = conflict_updates(items, conflicts, prev_digest.get("conflict_latest"))
    ids = {it["id"] for it in items}
    if res and isinstance(res.get("highlights"), list):
        hl = [h for h in res["highlights"] if isinstance(h, dict) and h.get("id") in ids and h.get("en")][:6]
        if hl:
            return {"highlights": hl, "conflict_latest": latest, "ai": True}
    # Fallback: keep previous AI digest if its stories are still on the page,
    # otherwise pick stories that touch the most categories/conflicts.
    if prev_digest and prev_digest.get("ai"):
        hl = [h for h in prev_digest.get("highlights", []) if h.get("id") in ids]
        if len(hl) >= 3:
            return {**prev_digest, "highlights": hl, "conflict_latest": latest}
    scored = sorted(items[:60], key=lambda it: (len(it["conflicts"]) * 2 + len(it["cats"])), reverse=True)
    used, hl = set(), []
    for it in scored:
        if it["source"] in used:
            continue
        used.add(it["source"])
        hl.append({"id": it["id"], "en": "", "nl": ""})
        if len(hl) == 6:
            break
    return {"highlights": hl, "conflict_latest": latest, "ai": False}


def tag_systems(items, systems):
    """Link articles to catalogue systems via aliases in the text and in the model's extracted names."""
    rx = {s["id"]: re.compile(r"(?<![a-z0-9])(?:" + "|".join(re.escape(a) for a in s["aliases"])
                              + r")(?:s|es)?(?![a-z0-9])") for s in systems}
    for it in items:
        hay = f" {it['title_orig']} {it.get('desc', '')} {' '.join(it.get('sys_names') or [])} ".lower()
        it["systems"] = [sid for sid, r in rx.items() if r.search(hay)]


def write_systems(doc, items):
    """Combine the catalogue, the generated details and news-based conflict links into site/data/systems.json."""
    detail_path = DATA / "systems_detail.json"
    details = json.loads(detail_path.read_text(encoding="utf-8")) if detail_path.exists() else {}
    images_path = DATA / "systems_images.json"
    images = json.loads(images_path.read_text(encoding="utf-8")) if images_path.exists() else {}
    wd_path = DATA / "systems_wikidata.json"  # weekly, from scripts/reference.py
    wikidata = json.loads(wd_path.read_text(encoding="utf-8")) if wd_path.exists() else {}
    out = []
    for s in doc["systems"]:
        rel = [it for it in items if s["id"] in it["systems"]]
        news_conf = {}
        for it in rel:
            for c in it["conflicts"]:
                news_conf.setdefault(c, set()).add(it["source"])
        conflicts = sorted(set(s["used_in"]) | {c for c, srcs in news_conf.items() if len(srcs) >= 2})
        out.append({**{k: s[k] for k in ("id", "name", "sub", "origin", "used_in", "wiki")},
                    "aliases": s.get("aliases", []),
                    "conflicts": conflicts,
                    "articles": [it["id"] for it in rel][:12],
                    "image": None if s.get("no_photo") else images.get(s["id"]) or (details.get(s["id"]) or {}).get("image"),
                    "detail": details.get(s["id"]),
                    "wd": wikidata.get(s["id"])})
    SYSTEMS_OUT.parent.mkdir(parents=True, exist_ok=True)
    SYSTEMS_OUT.write_text(json.dumps({"groups": doc["groups"], "systems": out}, ensure_ascii=False,
                                      separators=(",", ":")), encoding="utf-8")


def export_history(conflicts):
    """Archive data for the site: timelines per conflict (committed daily in data/timeline)."""
    out = ROOT / "site" / "data" / "timeline"
    out.mkdir(parents=True, exist_ok=True)
    for c in conflicts:
        src = lifecycle.TIMELINE / f"{c['key']}.json"
        if src.exists():
            (out / src.name).write_text(src.read_text(encoding="utf-8"), encoding="utf-8")


def load_previous():
    if PREVIOUS_FILE:
        try:
            prev = json.loads(Path(PREVIOUS_FILE).read_text(encoding="utf-8"))
            log(f"previous data from {PREVIOUS_FILE} ({prev.get('generated')})")
            return prev
        except Exception as ex:  # noqa: BLE001
            log(f"no previous data in {PREVIOUS_FILE} ({ex})")
    if not PREVIOUS_URL:
        return None
    try:
        return json.loads(http_get(PREVIOUS_URL, timeout=20))
    except Exception as ex:  # noqa: BLE001
        log(f"no previous data ({ex})")
        return None


def set_output(name, value):
    gh = os.environ.get("GITHUB_OUTPUT")
    if gh:
        with open(gh, "a", encoding="utf-8") as fh:
            fh.write(f"{name}={value}\n")
    log(f"{name}={value}")


def main():
    feeds, categories, conflicts = load("feeds.json"), load("categories.json"), load("conflicts.json")
    # auto-detected conflicts join the list (shown as "in review" for their first 7 days)
    known = {c["key"] for c in conflicts}
    conflicts += [c for c in lifecycle.read(lifecycle.AUTO, []) if c["key"] not in known]
    items, feed_status = fetch_items(feeds, categories, conflicts, gdelt=not NEWS_ONLY)
    log(f"{len(items)} items from {sum(s['ok'] for s in feed_status)}/{len(feeds)} feeds")
    if not items:
        log("no items fetched; keeping the current site")
        set_output("changed", "false")
        return

    previous = load_previous()
    if NEWS_ONLY and not previous:
        log("news-only update needs the previous data; keeping the current site")
        set_output("changed", "false")
        return
    if NEWS_ONLY:  # keep the GDELT status line from the last hourly run
        feed_status += [s for s in previous.get("sources", []) if s.get("name") == "GDELT"]
    prev_items = {it["id"]: it for it in (previous or {}).get("items", [])}
    new_ids = [it["id"] for it in items if it["id"] not in prev_items]
    pending = [it["id"] for it in items if not prev_items.get(it["id"], {}).get("ai")]
    log(f"{len(new_ids)} new items, {len(pending)} without AI summary")
    # Quiet hours still run when articles lack an AI summary, so a backlog gets filled in.
    if previous and not new_ids and not pending and not FORCE:
        set_output("changed", "false")
        return

    # Keep older articles from the live site that have dropped out of the feeds, so each
    # conflict has a history of up to WINDOW_DAYS days.
    cutoff = (NOW - timedelta(days=WINDOW_DAYS)).strftime("%Y-%m-%dT%H:%M:%SZ")
    current = {it["id"] for it in items}
    for old in prev_items.values():
        if old["id"] not in current and old.get("published", "") >= cutoff:
            items.append({**old, "desc": ""})
    items.sort(key=lambda x: x["published"], reverse=True)
    del items[MAX_ITEMS:]

    summarize(items, prev_items)
    prev_dig = (previous or {}).get("digest")
    if not NEWS_ONLY and (FORCE or NOW.hour % 3 == 0 or not (prev_dig or {}).get("ai")):
        dig = digest(items, conflicts, prev_dig)
    else:
        ids = {it["id"] for it in items}
        prev_dig = prev_dig or {"highlights": [], "conflict_latest": {}, "ai": False}
        dig = {**prev_dig, "highlights": [h for h in prev_dig.get("highlights", []) if h["id"] in ids]}

    status = lifecycle.read(lifecycle.STATUS, {})
    if DAILY:
        try:
            status = lifecycle.run(items, conflicts, llm_json, match_keywords)
        except Exception as ex:  # noqa: BLE001
            log(f"lifecycle failed: {ex}")
    if NEWS_ONLY:
        field_posts = previous.get("field") or []
    else:
        try:
            field_posts = field.collect((previous or {}).get("field") or [], items, llm_json, DAILY, conflicts, match_keywords)
        except Exception as ex:  # noqa: BLE001
            log(f"field failed: {ex}")
            field_posts = (previous or {}).get("field") or []

    systems_doc = load("systems.json")
    tag_systems(items, systems_doc["systems"])
    write_systems(systems_doc, items)

    conflict_out = []
    for c in conflicts:
        count = sum(1 for it in items if c["key"] in it["conflicts"])
        conflict_out.append({k: c[k] for k in ("key", "lat", "lon", "level", "name", "region", "background",
                                                "start", "sides", "liveuamap", "countries", "auto", "review") if k in c}
                            | {"start_label": c.get("start_label"), "count": count,
                               "latest": dig["conflict_latest"].get(c["key"]),
                               "status": {k: v for k, v in (status.get(c["key"]) or {"status": "active"}).items()}})

    prev_stats = (previous or {}).get("stats") or {}
    if NEWS_ONLY:  # figures from outside sources change at most daily; the hourly run refreshes them
        stats = prev_stats
    else:
        stats = {"ukraine": {"losses": conflict_data.ukraine_losses(),
                             "territory": conflict_data.territory(TERRITORY_OUT)},
                 "gaza": {"casualties": conflict_data.gaza()}}
        for ck, block in stats.items():  # keep yesterday's figures if a source is down today
            for k, v in block.items():
                if v is None:
                    block[k] = (prev_stats.get(ck) or {}).get(k)
        if stats["ukraine"]["territory"]:
            stats["ukraine"]["territory"]["has_layer"] = TERRITORY_OUT.exists()

        try:
            stats["losses"] = losses.build(conflicts, items, stats)
        except Exception as ex:  # noqa: BLE001
            log(f"losses failed: {ex}")
            stats["losses"] = prev_stats.get("losses")
    export_history(conflicts)
    if not NEWS_ONLY:  # Tijdlijn: important events per conflict (an AI pass every 6 hours)
        try:
            events.update(items, conflicts, llm_json, NOW, force=DAILY, log=log)
        except Exception as ex:  # noqa: BLE001
            log(f"events failed: {ex}")

    out = {
        "generated": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "model": MODELS if dig.get("ai") or any(it["ai"] for it in items) else None,
        "categories": {k: {"en": v["en"], "nl": v["nl"]} for k, v in categories.items()},
        "conflicts": conflict_out,
        "stats": stats,
        "digest": {"highlights": dig["highlights"], "conflict_latest": dig["conflict_latest"], "ai": dig["ai"]},
        "sources": feed_status,
        "field": field_posts,
        "briefing": briefing.build(items, conflicts, (previous or {}).get("briefing"), llm_json, NOW, DAILY, log,
                                   dig["highlights"]) if BRIEFING else None,
        "items": [{k: v for k, v in it.items() if k != "desc"} for it in items],
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    log("summary: field " + json.dumps(dict(__import__("collections").Counter(p.get("status") for p in field_posts))) +
        f", classified {sum(1 for p in field_posts if p.get('classified'))}; losses " +
        json.dumps({k: [len(x) for x in v["sides"]] + [len(v["total"])] for k, v in (stats.get("losses") or {}).items() if any(v["sides"]) or v["total"]}) +
        f"; items with loss claims {sum(1 for it in items if it.get('loss_claims'))}; status " +
        json.dumps({c["key"]: c["status"]["status"] for c in conflict_out if c["status"]["status"] != "active"}))
    log(f"wrote {OUT} ({OUT.stat().st_size // 1024} KB), {_llm_calls} model calls")
    try:  # Archief: keep every article beyond the newest MAX_ITEMS shown on the news page
        added, ndays = archive.update(items, ARCHIVE_DIR)
        log(f"archive: {added} new articles, {ndays} days")
    except Exception as ex:  # noqa: BLE001
        log(f"archive failed: {ex}")
    set_output("changed", "true")


if __name__ == "__main__":
    main()
