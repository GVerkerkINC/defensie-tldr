#!/usr/bin/env python3
"""Algemeen: defence news per country for the news map (site/data/general.json).

Sources: the official defence websites in data/official_sources.json (own RSS/Atom feeds, or Google
News limited to the site) plus the articles of the normal news feeds (site/data/news.json, written by
build.py just before this script runs). Every article gets the countries it is about, a kind of news
(procurement, exercise, deployment, industry, policy, personnel), and where possible a place (from the
AI or from data/places.json: factories, bases, headquarters). From those the script also keeps a
procurement list, an exercise calendar and, per country, a few lines on recent developments.

State between runs: the previous general.json (copied from the `state` branch into site/data by the
workflow), so AI work is done once per article. Google News is asked for a third of the countries
per run; direct feeds are read every run.

Check every source once (no AI, nothing written): python scripts/general.py --check
"""
import calendar
import hashlib
import json
import os
import re
import sys
import time
import urllib.parse
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

import feedparser

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402  (http_get, clean, llm_json, find_image, log, set_output)
import gfields  # noqa: E402
import images  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
OUT = ROOT / "site" / "data" / "general.json"
NEWS = ROOT / "site" / "data" / "news.json"

NOW = datetime.now(timezone.utc)
KEEP_DAYS = 30          # official articles kept for the country profile
FRESH_DAYS = 7          # only articles newer than this are taken from the feeds
PER_SOURCE = 8          # newest articles per source per run
MAX_ITEMS = 1500
MAX_NEW = int(os.environ.get("GENERAL_MAX_NEW", "40"))   # AI summaries per run
BATCH = 10
FORCE = os.environ.get("FORCE", "") == "true"
log = build.log

GENERAL_SYSTEM = (
    "You are an editor for a neutral, factual defence-news digest. The articles come from the websites of defence "
    "ministries and armed forces (or news about them). Articles can be in any language. For each article you get an "
    "id, the country of the website, source, language, title and (sometimes) text. Return JSON: {\"items\": [{\"id\": str, "
    "\"relevant\": bool, \"title_en\": str, \"title_nl\": str, \"tldr_en\": str, \"tldr_nl\": str, \"systems\": [str], "
    "\"place\": {\"name\": str, \"lat\": number, \"lon\": number}|null, " + gfields.SCHEMA + "}]}. "
    "relevant: false for pages that are not defence news (job ads, events calendars, cookie or contact pages, "
    "unrelated government news). Titles: concise English and Dutch translation of the headline (max 14 words). "
    "TLDR: 1-2 short sentences with the key facts; if there is no text, base it on the title only and do not add "
    "facts. Use only facts in the given text. This is the government's own communication: write it neutrally "
    "('Defence announces ...' / 'Defensie meldt ...'); for state media of Russia, China, Iran or North Korea "
    "attribute claims ('According to the Russian MoD, ...'). Dutch must be natural Dutch. systems: names of specific "
    "military systems mentioned, [] if none. place: the specific town, base, port or factory the article is about, "
    "with approximate coordinates; null when only a country or no place is named. " + gfields.RULES
)

DEV_SYSTEM = (
    "You are an editor for a neutral, factual defence-news digest. You get countries (ISO code and name) with their "
    "recent defence headlines (newest first, from the defence ministry and from the press). Return JSON: "
    "{\"countries\": {\"<iso>\": {\"en\": str, \"nl\": str}}}. For every country in the input: 2-3 short sentences on "
    "its most important recent defence developments (procurement, budget, deployments, exercises, policy), based only "
    "on the headlines. Attribute claims of state media. Dutch must be natural Dutch."
)

JUNK = re.compile(r"\b(vacature|vacancy|vacancies|job opening|stellenangebot|cookie|privacy|contact)\b", re.I)


def now_iso():
    return NOW.strftime("%Y-%m-%dT%H:%M:%SZ")


HL = {"pt-150": "pt-PT", "pt-419": "pt-BR", "zh-Hant": "zh-TW", "es-419": "es-419"}


def gn_url(query, edition):
    gl, lang = edition.split(":")
    hl = f"en-{gl}" if lang == "en" else HL.get(lang, lang)
    return (f"https://news.google.com/rss/search?q={urllib.parse.quote(query)}%20when:{FRESH_DAYS}d"
            f"&hl={hl}&gl={gl}&ceid={gl}:{lang}")


def source_urls(country, src):
    """URLs to try for a source, in order (a country's own Google News edition, then the English one)."""
    urls = [src["feed"]] if src.get("feed") else []
    if not src.get("site") and not src.get("q"):
        return urls
    q = f"site:{src['site']}" if src.get("site") else src["q"]
    urls.append(gn_url(q, country["gn"]))
    if country["gn"] != "US:en":
        urls.append(gn_url(q, "US:en"))
    return urls


def fetch_source(country, src):
    """Entries of one source: (entries, url used) or ([], error)."""
    err = "no entries"
    for url in source_urls(country, src):
        if "news.google.com" in url:
            time.sleep(3)  # Google News rate-limits quick successive requests
        try:
            parsed = feedparser.parse(build.http_get(url))
            if parsed.entries:
                return parsed.entries, url
        except Exception as ex:  # noqa: BLE001
            err = str(ex)[:80]
    return [], err


def to_item(e, country, src, via_gn):
    link = e.get("link")
    title = build.clean(e.get("title", ""), 300)
    if not link or not title:
        return None
    t = e.get("published_parsed") or e.get("updated_parsed")
    pub = datetime.fromtimestamp(calendar.timegm(t), timezone.utc) if t else NOW
    pub = min(pub, NOW)
    if pub < NOW - timedelta(days=FRESH_DAYS):
        return None
    desc = build.clean(e.get("summary", "") or e.get("description", ""))
    source = src["name"]
    if via_gn:
        source = (e.get("source") or {}).get("title") or source
        suffix = f" - {source}"
        title = title[: -len(suffix)] if title.endswith(suffix) else re.sub(r"\s+-\s+[^-]+$", "", title)
        desc = ""
    if JUNK.search(title):
        return None
    return {
        "id": "g" + hashlib.sha1(link.encode()).hexdigest()[:11],
        "link": link, "source": source, "src_iso": country["iso2"],
        "official": src.get("official", True),
        "lang": country["gn"].split(":")[1][:2] if via_gn else "en",
        "published": pub.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "title_orig": title, "desc": desc, "image": build.find_image(e),
    }


def fetch_all(sources, rotate=True):
    items, status = [], []
    gn_count = 0
    for i, c in enumerate(sources):
        for src in c["sources"]:
            is_feed = bool(src.get("feed"))
            if rotate and not is_feed and i % 3 != NOW.hour % 3 and not FORCE:
                continue  # Google News: a third of the countries per run
            entries, used = fetch_source(c, src)
            via_gn = "news.google.com" in str(used)
            gn_count += via_gn
            got = [it for it in (to_item(e, c, src, via_gn) for e in entries[:60]) if it]
            got.sort(key=lambda x: x["published"], reverse=True)
            items += got[:PER_SOURCE]
            status.append({"iso2": c["iso2"], "name": src["name"], "ok": bool(entries), "count": len(got),
                           "via": "feed" if is_feed else "google", "official": src.get("official", True),
                           **({} if entries else {"error": used}), "checked": now_iso()})
    log(f"official sources: {sum(s['ok'] for s in status)}/{len(status)} ok, {len(items)} articles, {gn_count} via Google News")
    return items, status


def dedupe(items):
    seen_ids, seen_titles, out = set(), set(), []
    for it in sorted(items, key=lambda x: x["published"], reverse=True):
        norm = re.sub(r"[\W_]", "", (it.get("title_orig") or "").lower())[:80]
        if it["id"] in seen_ids or norm in seen_titles:
            continue
        seen_ids.add(it["id"])
        seen_titles.add(norm)
        out.append(it)
    return out


def fallback_fields(it):
    """Keyword-based fields for an article the AI has not done (yet)."""
    text = f"{it.get('title_orig', '')} {it.get('desc', '')}"
    if not it.get("countries"):
        found = gfields.keyword_countries(text)
        src = it.get("src_iso")
        it["countries"] = ([src] if src else []) + [c for c in found if c != src][:3]
    if not it.get("topic"):
        it["topic"] = gfields.keyword_topic(text)


def summarize(todo):
    done = 0
    for i in range(0, len(todo), BATCH):
        chunk = todo[i:i + BATCH]
        payload = "\n\n".join(
            f"id: {it['id']}\ncountry: {it['src_iso']}\nsource: {it['source']}\nlanguage: {it['lang']}\n"
            f"title: {it['title_orig']}\ntext: {(it.get('desc') or '')[:500]}" for it in chunk)
        res = build.llm_json(GENERAL_SYSTEM, payload, max_tokens=7000)
        if not res:
            if build._llm_disabled:
                break
            continue
        rows = res if isinstance(res, list) else res.get("items", []) if isinstance(res, dict) else []
        by_id = {r.get("id"): r for r in rows if isinstance(r, dict)}
        for it in chunk:
            r = by_id.get(it["id"])
            if not r or not all(r.get(k) for k in ("title_en", "title_nl")):
                continue
            for k in ("title_en", "title_nl", "tldr_en", "tldr_nl"):
                it[k] = str(r.get(k) or "").strip()
            it["sys_names"] = [str(x)[:60] for x in (r.get("systems") or []) if isinstance(x, str)][:8]
            it["place"] = gfields.clean_place(r.get("place"))
            it.update(gfields.clean(r))
            if not it["countries"]:
                it["countries"] = [it["src_iso"]]
            it["relevant"] = r.get("relevant") is not False
            it["ai"] = True
            done += 1
    return done


def media_items():
    """Articles of the normal news feeds, with their countries and kind (AI from build.py, else keywords)."""
    try:
        news = json.loads(NEWS.read_text(encoding="utf-8"))
    except Exception as ex:  # noqa: BLE001
        log(f"no news.json ({ex})")
        return [], {}
    out = {}
    for it in news.get("items", []):
        text = f"{it.get('title_orig', '')} {it.get('title_en', '')} {it.get('tldr_en', '')}"
        countries = it.get("countries") if it.get("countries") is not None else gfields.keyword_countries(text, 3)
        if not countries:
            continue
        topic = it.get("topic") or gfields.keyword_topic(text)
        # Algemeen is about defence news beyond the fighting: war reporting stays in the Conflict view,
        # unless it is about buying, industry, exercises, policy or personnel.
        if it.get("conflicts") and topic in ("deployment", "other"):
            continue
        rec = {"c": countries, "t": topic}
        place = gfields.match_place(text)
        if place:
            rec["p"] = place
        out[it["id"]] = rec
    return news.get("items", []), out


def tag_systems(items):
    try:
        systems = json.loads((DATA / "systems.json").read_text(encoding="utf-8"))["systems"]
    except Exception:  # noqa: BLE001
        return
    rx = {s["id"]: re.compile(r"(?<![a-z0-9])(?:" + "|".join(re.escape(a) for a in s["aliases"]) + r")(?:s|es)?(?![a-z0-9])")
          for s in systems}
    for it in items:
        hay = f" {it['title_orig']} {it.get('desc', '')} {it.get('title_en', '')} {' '.join(it.get('sys_names') or [])} ".lower()
        it["systems"] = [sid for sid, r in rx.items() if r.search(hay)]


def procurements(official, news_items):
    out, seen = [], set()
    rows = [(it, True) for it in official] + [(it, False) for it in news_items]
    for it, off in sorted(rows, key=lambda x: x[0]["published"], reverse=True):
        p = it.get("procurement")
        if not p or not p.get("buyer"):
            continue
        key = (p["buyer"], re.sub(r"\W", "", p["system"].lower())[:20], p.get("status"))
        if key in seen:
            continue
        seen.add(key)
        out.append({**p, "date": it["published"][:10], "id": it["id"], "official": off,
                    "title_nl": it.get("title_nl") or it.get("title_orig"), "title_en": it.get("title_en") or it.get("title_orig"),
                    "link": it["link"], "source": it["source"], "systems": it.get("systems") or []})
    return out[:200]


def exercises(official, news_items, prev):
    """Named exercises from the articles, merged by name; previous ones are kept until 30 days after they end."""
    by = {re.sub(r"\W", "", e["name"].lower()): e for e in (prev or [])}
    for it in sorted(official + news_items, key=lambda x: x["published"]):
        e = it.get("exercise")
        if not e:
            continue
        k = re.sub(r"\W", "", e["name"].lower())
        old = by.get(k) or {"name": e["name"], "countries": [], "articles": []}
        for f in ("start", "end", "place", "lat", "lon"):
            if e.get(f):
                old[f] = e[f]
        old["countries"] = list(dict.fromkeys(old["countries"] + e.get("countries", []) + (it.get("countries") or [])[:1]))[:16]
        if it["id"] not in [a["id"] for a in old["articles"]]:
            old["articles"] = ([{"id": it["id"], "link": it["link"], "source": it["source"], "date": it["published"][:10],
                                 "title_nl": it.get("title_nl") or it.get("title_orig"), "title_en": it.get("title_en") or it.get("title_orig")}]
                               + old["articles"])[:5]
        old["seen"] = it["published"][:10]
        by[k] = old
    limit = (NOW - timedelta(days=30)).strftime("%Y-%m-%d")
    keep = [e for e in by.values() if (e.get("end") or e.get("seen") or "") >= limit]
    return sorted(keep, key=lambda e: e.get("start") or e.get("seen") or "", reverse=True)[:80]


def developments(official, news_items, prev):
    """2-3 sentences per country on recent developments; renewed every 6 hours for countries with news."""
    prev = prev or {}
    due = FORCE or NOW.hour % 6 == 1 or not prev
    if not due:
        return prev
    since = (NOW - timedelta(days=14)).strftime("%Y-%m-%dT%H:%M:%SZ")
    per = {}
    for it in sorted(official + news_items, key=lambda x: x["published"], reverse=True):
        if it["published"] < since:
            continue
        for c in (it.get("countries") or [])[:2]:
            lst = per.setdefault(c, [])
            if len(lst) < 8:
                lst.append(f"{it.get('title_en') or it['title_orig']} ({it['source']})"[:170])
    ranked = [c for c, lst in sorted(per.items(), key=lambda x: -len(x[1])) if len(lst) >= 2][:60]
    out = {k: v for k, v in prev.items() if v.get("date", "") >= (NOW - timedelta(days=21)).strftime("%Y-%m-%d")}
    for i in range(0, len(ranked), 12):
        part = ranked[i:i + 12]
        text = "\n\n".join(f"[{c}]\n- " + "\n- ".join(per[c]) for c in part)
        res = build.llm_json(DEV_SYSTEM, "COUNTRIES:\n" + text, max_tokens=3500)
        if not res:
            if build._llm_disabled:
                break
            continue
        for c, v in ((res.get("countries") if isinstance(res, dict) else None) or {}).items():
            c = str(c).lower()
            if c in per and isinstance(v, dict) and v.get("en") and v.get("nl"):
                out[c] = {"en": str(v["en"]).strip(), "nl": str(v["nl"]).strip(), "date": NOW.strftime("%Y-%m-%d")}
    return out


def counts(official, media):
    """Articles per country in the last 7 days, with the most common kind of news."""
    since = (NOW - timedelta(days=7)).strftime("%Y-%m-%dT%H:%M:%SZ")
    n, kinds, offn = Counter(), {}, Counter()
    for it in official:
        if it["published"] >= since:
            for c in (it.get("countries") or [])[:2]:
                n[c] += 1
                offn[c] += 1
                kinds.setdefault(c, Counter())[it.get("topic") or "other"] += 1
    for pub, rec in media:
        if pub >= since:
            for c in rec["c"][:2]:
                n[c] += 1
                kinds.setdefault(c, Counter())[rec["t"]] += 1
    return {c: {"n": v, "official": offn[c], "top": kinds[c].most_common(1)[0][0],
                "kinds": dict(kinds[c])} for c, v in n.items()}


def site_links(sources):
    """Per country the official websites (for the links in the country profile)."""
    out = {}
    for c in sources:
        for src in c["sources"]:
            if src.get("official", True) is False:
                continue
            if src.get("home"):
                url = src["home"]
            elif src.get("site"):
                url = "https://" + src["site"].split("/")[0] + ("/" + src["site"].split("/", 1)[1] if "/" in src["site"] else "")
            else:
                u = urllib.parse.urlparse(src["feed"])
                url = f"{u.scheme}://{u.netloc}"
            if url not in [x["url"] for x in out.get(c["iso2"], [])]:
                out.setdefault(c["iso2"], []).append({"name": src["name"], "url": url})
    return out


def check():
    """Fetch every source once and print a table; nothing is written."""
    sources = json.loads((DATA / "official_sources.json").read_text(encoding="utf-8"))["countries"]
    _, status = fetch_all(sources, rotate=False)
    for s in status:
        print(f"{s['iso2']:5} {'OK ' if s['ok'] else 'NO '} {s['count']:3}  {s['via']:6} {s['name']}" + (f"  ({s.get('error')})" if not s["ok"] else ""))
    ok = sum(s["ok"] for s in status)
    print(f"\n{ok}/{len(status)} sources returned articles")


def main():
    if "--check" in sys.argv:
        return check()
    sources = json.loads((DATA / "official_sources.json").read_text(encoding="utf-8"))["countries"]
    try:
        prev = json.loads(OUT.read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        prev = {}
    prev_items = {it["id"]: it for it in prev.get("items", [])}

    fetched, status = fetch_all(sources)
    # sources not asked this run keep their last status
    asked = {(s["iso2"], s["name"]) for s in status}
    status += [s for s in prev.get("sources", []) if (s["iso2"], s["name"]) not in asked]

    cutoff = (NOW - timedelta(days=KEEP_DAYS)).strftime("%Y-%m-%dT%H:%M:%SZ")
    items = []
    for it in fetched:
        old = prev_items.get(it["id"])
        items.append({**it, **{k: v for k, v in (old or {}).items() if k not in ("published",)}} if old else it)
    have = {it["id"] for it in items}
    items += [{**old, "desc": ""} for old in prev_items.values() if old["id"] not in have and old.get("published", "") >= cutoff]
    items = dedupe(items)[:MAX_ITEMS]

    new_ids = [it["id"] for it in items if it["id"] not in prev_items]
    # AI quota is shared with the news build: official sources first, newest first
    todo = sorted((it for it in items if not it.get("ai")), key=lambda it: it["published"], reverse=True)
    todo = sorted(todo, key=lambda it: it.get("official") is False)[:MAX_NEW]
    n_ai = summarize(todo) if todo else 0
    log(f"{len(new_ids)} new official articles, {n_ai} summarised, {len(todo) - n_ai} left without AI")
    for it in items:
        fallback_fields(it)
        if not it.get("title_en"):
            it["title_en"] = it["title_nl"] = it["title_orig"]
            it["tldr_en"] = it["tldr_nl"] = build.first_sentences(it["desc"]) if it.get("desc") else ""
            it["ai"] = False
        if not it.get("place"):
            p = gfields.match_place(f"{it['title_orig']} {it.get('title_en', '')} {it.get('desc', '')}")
            if p:
                it["place"] = {k: p[k] for k in ("name", "lat", "lon")}
    items = [it for it in items if it.get("relevant", True)]
    tag_systems(items)
    # featured images: most articles come via Google News, whose feed has none (og:image of the page)
    n_img = images.enrich(items, limit=int(os.environ.get("GENERAL_MAX_IMAGES", "80")), log=log)

    news_items, media = media_items()
    for it in news_items:  # countries for the developments summary (AI from build.py, else keywords)
        if it["id"] in media:
            it["countries"] = media[it["id"]]["c"]
    media_pub = [(it["published"], media[it["id"]]) for it in news_items if it["id"] in media]
    news_with = [it for it in news_items if it.get("procurement") or it.get("exercise")]

    out = {
        "generated": now_iso(),
        "items": [{k: v for k, v in it.items() if k not in ("desc", "sys_names") and v not in (None, [], "")} for it in items],
        "media": media,
        "counts": counts(items, media_pub),
        "procurements": procurements(items, news_with),
        "exercises": exercises(items, news_with, prev.get("exercises")),
        "developments": developments(items, news_items, prev.get("developments")),
        "sources": sorted(status, key=lambda s: (s["iso2"], s["name"])),
        "sites": site_links(sources),
        "places": [{**{k: p[k] for k in ("name", "kind", "iso2", "lat", "lon")},
                    **({"systems": p["systems"]} if p.get("systems") else {}),
                    **({"company": p["company"]} if p.get("company") else {})}
                   for p in json.loads((DATA / "places.json").read_text(encoding="utf-8"))["places"]],
    }
    changed = FORCE or bool(new_ids) or n_ai > 0 or n_img > 0 or out["developments"] != prev.get("developments") \
        or out["media"] != prev.get("media") or out["places"] != prev.get("places") or not prev
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    log(f"wrote {OUT} ({OUT.stat().st_size // 1024} KB): {len(out['items'])} official articles, {len(media)} news articles "
        f"with a country, {len(out['procurements'])} procurements, {len(out['exercises'])} exercises, "
        f"{len(out['developments'])} country summaries")
    build.set_output("changed", "true" if changed else "false")


if __name__ == "__main__":
    main()
