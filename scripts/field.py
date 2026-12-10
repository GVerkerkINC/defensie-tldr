"""'From the field': public posts from Bluesky, Telegram channels and Reddit, with an automatic verification status.

Posts are linked and their images shown blurred via the platform's own URLs; nothing is copied.
Videos play from the platform's own video URL (Reddit/Bluesky HLS, Telegram mp4, YouTube embed).

Map: each post gets a "place" ({name, lat, lon, precision}) from the AI check, or, when the AI gives none
(quota out), from place names the news summaries already geocoded. "side" says from which side of the
Russia-Ukraine war a post comes ("ua"/"ru"/"neutral"): from the subreddit's flair when it has POV flairs,
otherwise from the AI check.
"""
import math
import base64
import hashlib
import html
import json
import os
import re
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
UA = "Mozilla/5.0 (compatible; DefensieTLDR/1.0)"
KEEP_DAYS = 3
MAX_NEW = 20
MAX_NEW_REDDIT = 14  # Reddit scores are far higher than Bluesky likes, so Reddit gets its own quota
REDDIT_UA = "linux:defensie-tldr:1.0 (news aggregator)"


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def get(url, timeout=30):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=timeout) as r:
        return r.read()


def pid(platform, ident):
    return hashlib.sha1(f"{platform}:{ident}".encode()).hexdigest()[:12]


def bluesky(query, conflict, min_likes):
    url = "https://api.bsky.app/xrpc/app.bsky.feed.searchPosts?" + urllib.parse.urlencode(
        {"q": query, "limit": "25", "sort": "top", "since": (datetime.now(timezone.utc) - timedelta(days=2)).strftime("%Y-%m-%dT%H:%M:%SZ")})
    try:
        data = json.loads(get(url))
    except Exception as ex:  # noqa: BLE001
        log(f"bluesky '{query}' failed: {ex}")
        return []
    out = []
    for p in data.get("posts", []):
        if (p.get("likeCount") or 0) < min_likes:
            continue
        rec, author = p.get("record") or {}, p.get("author") or {}
        rkey = p.get("uri", "").rsplit("/", 1)[-1]
        embed = p.get("embed") or {}
        imgs = [i.get("thumb") for i in (embed.get("images") or (embed.get("media") or {}).get("images") or []) if i.get("thumb")]
        vview = embed if "video" in (embed.get("$type") or "") else (embed.get("media") or {}) if "video" in ((embed.get("media") or {}).get("$type") or "") else {}
        video = vview.get("thumbnail")
        out.append({"id": pid("bsky", p.get("uri")), "platform": "Bluesky", "conflict": conflict,
                    "author": author.get("displayName") or author.get("handle"), "handle": author.get("handle"),
                    "url": f"https://bsky.app/profile/{author.get('handle')}/post/{rkey}",
                    "text": (rec.get("text") or "")[:600], "published": rec.get("createdAt") or p.get("indexedAt"),
                    "images": imgs[:4] or ([video] if video else []), "video": bool(video), "likes": p.get("likeCount", 0),
                    **({"media": {"hls": vview["playlist"]}} if vview.get("playlist", "").startswith("https://") else {})})
    return out


def telegram(channel, conflict, official=False):
    try:
        page = get(f"https://t.me/s/{urllib.parse.quote(channel)}").decode("utf-8", "replace")
    except Exception as ex:  # noqa: BLE001
        log(f"telegram {channel} failed: {ex}")
        return []
    out = []
    for block in page.split('class="tgme_widget_message_wrap')[1:][-10:]:
        post = re.search(r'data-post="([^"]+)"', block)
        when = re.search(r'<time[^>]+datetime="([^"]+)"', block)
        text = re.search(r'tgme_widget_message_text[^>]*>(.*?)</div>', block, re.S)
        if not post or not when:
            continue
        body = html.unescape(re.sub(r"<br\s*/?>", "\n", re.sub(r"<(?!br)[^>]+>", "", text.group(1)))) if text else ""
        imgs = re.findall(r"background-image:url\('([^']+)'\)", block)
        vsrc = re.search(r'<video[^>]+src="(https://[^"]+)"', block)
        out.append({"id": pid("tg", post.group(1)), "platform": "Telegram", "conflict": conflict,
                    "author": channel, "handle": channel, "url": f"https://t.me/{post.group(1)}",
                    "text": body.strip()[:600], "published": when.group(1), "images": [i for i in imgs if "emoji" not in i][:4],
                    "video": "tgme_widget_message_video" in block, "official": official,
                    **({"media": {"mp4": html.unescape(vsrc.group(1))}} if vsrc else {})})
    return out


_reddit_token = None


def reddit_token():
    """App-only OAuth token, only when REDDIT_CLIENT_ID/REDDIT_CLIENT_SECRET are set (Reddit often blocks anonymous datacenter calls)."""
    global _reddit_token
    cid, secret = os.environ.get("REDDIT_CLIENT_ID"), os.environ.get("REDDIT_CLIENT_SECRET")
    if _reddit_token is None and cid and secret:
        _reddit_token = ""
        try:
            req = urllib.request.Request("https://www.reddit.com/api/v1/access_token", data=b"grant_type=client_credentials",
                                         headers={"User-Agent": REDDIT_UA, "Authorization": "Basic " + base64.b64encode(f"{cid}:{secret}".encode()).decode()})
            with urllib.request.urlopen(req, timeout=20) as r:
                _reddit_token = json.loads(r.read()).get("access_token") or ""
        except Exception as ex:  # noqa: BLE001
            log(f"reddit oauth failed: {ex}")
    return _reddit_token or None


def reddit_listing(sub, limit):
    """Top posts of the last day as JSON: OAuth when configured, otherwise the public .json endpoints."""
    path = f"/r/{urllib.parse.quote(sub)}/top?t=day&limit={limit}&raw_json=1"
    tok = reddit_token()
    tries = [("https://oauth.reddit.com" + path, {"Authorization": f"bearer {tok}"})] if tok else []
    tries += [(f"https://{host}{path.replace('/top?', '/top.json?')}", {}) for host in ("www.reddit.com", "old.reddit.com")]
    last = None
    for url, extra in tries:
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": REDDIT_UA, **extra}), timeout=20) as r:
                return [c.get("data") or {} for c in json.loads(r.read()).get("data", {}).get("children", [])]
        except Exception as ex:  # noqa: BLE001
            last = ex
    raise last or RuntimeError("no endpoint")


def reddit_rss(sub, limit):
    """Fallback without scores or NSFW flags: the top-of-day RSS feed, so only the first few entries are used."""
    page = get(f"https://www.reddit.com/r/{urllib.parse.quote(sub)}/top/.rss?t=day&limit={limit}").decode("utf-8", "replace")
    out = []
    for e in re.findall(r"<entry>(.*?)</entry>", page, re.S):
        link = re.search(r'<link href="([^"]+)"', e)
        title = re.search(r"<title>(.*?)</title>", e, re.S)
        when = re.search(r"<updated>([^<]+)</updated>", e) or re.search(r"<published>([^<]+)</published>", e)
        author = re.search(r"<name>/?u/([^<]+)</name>", e)
        thumb = re.search(r'<media:thumbnail url="([^"]+)"', e)
        if link and title:
            out.append({"permalink": urllib.parse.urlparse(html.unescape(link.group(1))).path, "title": html.unescape(title.group(1)),
                        "created_utc": None, "_published": when.group(1) if when else None, "author": author.group(1) if author else "",
                        "_thumb": html.unescape(thumb.group(1)) if thumb else None, "_rss": True})
    return out


def flair_side(flair):
    """'Combat footage - UA PoV' -> 'ua'; 'News | RU POV' -> 'ru'; anything else -> None."""
    f = (flair or "").lower()
    if re.search(r"\b(ua|ukr\w*)\s*-?\s*pov\b|pro[\s-]?ukr", f):
        return "ua"
    if re.search(r"\b(ru|rus\w*)\s*-?\s*pov\b|pro[\s-]?rus", f):
        return "ru"
    return None


def youtube_id(url):
    m = re.search(r"(?:youtube\.com/(?:watch\?(?:.*&)?v=|shorts/|embed/)|youtu\.be/)([A-Za-z0-9_-]{11})", url or "")
    return m.group(1) if m else None


def reddit_media(d):
    """Playable video of a Reddit post: Reddit's own HLS stream (with sound) and mp4 (no sound), or a YouTube id."""
    for src in [d] + (d.get("crosspost_parent_list") or [])[:1]:
        rv = ((src.get("secure_media") or src.get("media") or {}).get("reddit_video")
              or (src.get("preview") or {}).get("reddit_video_preview") or {})
        if rv.get("hls_url") or rv.get("fallback_url"):
            m = {"hls": rv.get("hls_url"), "mp4": rv.get("fallback_url"), "w": rv.get("width"), "h": rv.get("height")}
            return {k: v for k, v in m.items() if v}
    yt = youtube_id(d.get("url_overridden_by_dest") or "")
    return {"youtube": yt} if yt else None


def reddit(sub, conflict, min_score, conflicts=None, matcher=None, graphic_sub=False, limit=25, side=None):
    """Top posts of a subreddit. conflict None: map each post to a conflict by keywords (general subreddits)."""
    try:
        rows = reddit_listing(sub, limit)
    except Exception as ex:  # noqa: BLE001
        if graphic_sub:  # the RSS feed has no NSFW flag, so footage subreddits are skipped then
            log(f"reddit r/{sub} failed: {ex}")
            return []
        try:
            rows = reddit_rss(sub, limit)[:5]
            log(f"reddit r/{sub}: json blocked ({ex}), using rss")
        except Exception as ex2:  # noqa: BLE001
            log(f"reddit r/{sub} failed: {ex2}")
            return []
    out, why = [], {}
    for d in rows:
        rss = d.get("_rss")
        if not rss:
            skip = ("score" if (d.get("score") or 0) < min_score else "nsfw" if d.get("over_18") else
                    "other" if d.get("spoiler") or d.get("stickied") or d.get("removed_by_category") or d.get("distinguished") else None)
            if skip:
                why[skip] = why.get(skip, 0) + 1
                continue
        flair = (d.get("link_flair_text") or "").lower()
        title = d.get("title") or ""
        if any(w in flair or w in title.lower() for w in ("nsfw", "nsfl", "graphic", "gore", "megathread", "daily thread")):
            why["flair"] = why.get("flair", 0) + 1
            continue
        body = (d.get("selftext") or "").strip()
        conf = conflict
        if conf is None:
            if not conflicts or not matcher:
                continue
            hay = f" {title} {body[:500]} {flair} ".lower()
            hits = sorted(((matcher(hay, c["kw"]), c["key"]) for c in conflicts), reverse=True)
            if not hits or hits[0][0] == 0:
                continue
            conf = hits[0][1]
        imgs = []
        for im in ((d.get("preview") or {}).get("images") or [])[:1]:
            res = [r for r in im.get("resolutions") or [] if r.get("width", 0) <= 640]
            src = (res[-1] if res else im.get("source") or {}).get("url")
            if src:
                imgs.append(src)
        if not imgs:
            th = d.get("_thumb") or d.get("thumbnail")
            if th and th.startswith("https://"):
                imgs.append(th)
        published = d.get("_published") or (datetime.fromtimestamp(d["created_utc"], timezone.utc).isoformat() if d.get("created_utc") else None)
        link = d.get("url_overridden_by_dest") or ""
        media = None if rss else reddit_media(d)
        post_side = flair_side(d.get("link_flair_text")) or side
        text = title + (f"\n\n{body}" if body else "") + (f"\n\n{link}" if link and "reddit.com" not in link and "redd.it" not in link else "")
        out.append({"id": pid("reddit", d.get("permalink")), "platform": "Reddit", "conflict": conf,
                    "author": f"r/{sub}", "handle": d.get("author") or "",
                    "url": "https://www.reddit.com" + (d.get("permalink") or ""),
                    "text": text[:600], "published": published, "images": imgs,
                    "video": bool(d.get("is_video") or "v.redd.it" in link or "youtu" in link),
                    "likes": d.get("score", 0), "comments": d.get("num_comments", 0),
                    **({"media": media} if media else {}), **({"side": post_side, "side_by": "flair" if flair_side(d.get("link_flair_text")) else "source"} if post_side else {}),
                    **({"flair": d.get("link_flair_text")[:60]} if d.get("link_flair_text") else {})})
    log(f"reddit r/{sub}: {len(rows)} fetched, {len(out)} passed, skipped {why}")
    return out


CLASSIFY_SYSTEM = (
    "You assess social-media posts about armed conflicts for a neutral news site. For each post you get id, platform, "
    "author, conflict, text, and recent news headlines about that conflict from established media. Return JSON "
    "{\"posts\": [{\"id\", \"relevant\": bool, \"tldr_en\", \"tldr_nl\" (1 sentence each, attribute claims: 'Account X "
    "says ...'), \"status\": \"official\"|\"verified\"|\"partial\"|\"unverified\"|\"disputed\", \"reason_en\", "
    "\"reason_nl\" (short), \"graphic\": bool, \"flags\": [\"old_footage\"|\"propaganda\"|\"duplicate\"], "
    "\"place\": {\"name\", \"lat\", \"lon\", \"precision\": \"exact\"|\"town\"|\"region\"} or null, \"side\": \"ua\"|\"ru\"|\"neutral\"|null}]}. "
    "relevant = about military events in the conflict (not opinion, memes or fundraising; for Reddit posts, substantive analysis of the conflict also counts). status: official = the "
    "post is from an official government/military account confirming it; verified = the same event is reported by "
    "at least two of the news headlines or geolocated by a known OSINT account; partial = place or time matches news "
    "but not the claim itself; disputed = contradicted by the headlines or by the other side; otherwise unverified. "
    "graphic = text indicates dead or wounded people are shown. Flag possible old footage, propaganda language and "
    "duplicates. Be conservative: when unsure use unverified. place = where the event in the post happened, only when the "
    "post names it (a town, village or named site; approximate coordinates), otherwise null; never guess a place from the "
    "conflict alone. side = only for the Russia-Ukraine war: which side the post comes from (ua = Ukrainian forces, officials, "
    "media or clearly pro-Ukrainian accounts; ru = the Russian equivalent; neutral = independent analysts or press), else null."
)


def classify(posts, items, llm_json):
    if not posts:
        return
    heads = {}
    for it in items[:200]:
        for c in it["conflicts"]:
            heads.setdefault(c, []).append(f"- {it['source']}: {it.get('title_en') or it['title_orig']}")
    user = "\n\n".join(
        f"id: {p['id']}\nplatform: {p['platform']}\nauthor: {p['author']}{' (official)' if p.get('official') else ''}\n"
        f"conflict: {p['conflict']}\ntext: {p['text'][:400]}\nnews:\n" + "\n".join(heads.get(p["conflict"], [])[:8])
        for p in posts)
    res = llm_json(CLASSIFY_SYSTEM, user, max_tokens=1000) or {}
    by = {r.get("id"): r for r in res.get("posts", []) if isinstance(r, dict)}
    for p in posts:
        r = by.get(p["id"])
        if not r:
            continue
        p["classified"] = True
        p["relevant"] = bool(r.get("relevant", True))
        p["status"] = r.get("status") if r.get("status") in ("official", "verified", "partial", "unverified", "disputed") else "unverified"
        for k in ("tldr_en", "tldr_nl", "reason_en", "reason_nl"):
            p[k] = str(r.get(k) or "")[:300]
        p["graphic"] = bool(r.get("graphic"))
        p["flags"] = [f for f in r.get("flags") or [] if f in ("old_footage", "propaganda", "duplicate")]
        pl = clean_place(r.get("place"))
        p["place_ai"] = True  # the AI looked for a place; no name-based guess after that
        p.pop("place", None)
        if pl:
            p["place"] = {**pl, "by": "ai"}
        if r.get("side") in ("ua", "ru", "neutral") and p.get("side_by") != "flair":
            p["side"], p["side_by"] = r["side"], "ai"


def clean_place(pl):
    if not isinstance(pl, dict) or not pl.get("name"):
        return None
    try:
        lat, lon = float(pl["lat"]), float(pl["lon"])
    except (KeyError, TypeError, ValueError):
        return None
    if not (-90 <= lat <= 90 and -180 <= lon <= 180) or (lat == 0 and lon == 0):
        return None
    prec = pl.get("precision") if pl.get("precision") in ("exact", "town", "region") else "town"
    return {"name": str(pl["name"])[:60], "lat": round(lat, 3), "lon": round(lon, 3), "precision": prec}


REGION_WORDS = re.compile(r"\b(region|oblast|province|governorate|state|krai|district|raion|county|front)\b", re.I)


def gazetteer(items, conflicts=None):
    """Place name -> coordinates, from the places the news summaries geocoded (towns only, not regions, and not
    the broad names a conflict is known by, such as 'Gaza' or 'Yemen')."""
    broad = {k.strip().lower() for c in conflicts or [] for k in c.get("kw") or []}
    broad |= {str(n).lower() for c in conflicts or [] for n in (c.get("name") or {}).values()}
    gaz = {}
    for it in items:
        for pl in it.get("places") or []:
            name = (pl.get("name") or "").strip()
            if len(name) >= 4 and not REGION_WORDS.search(name) and name.lower() not in broad and pl.get("lat") is not None:
                gaz.setdefault(name.lower(), (name, pl["lat"], pl["lon"]))
    return gaz


def gazetteer_place(text, gaz):
    hay = (text or "").lower()
    best = None
    for key, (name, lat, lon) in gaz.items():
        if (best is None or len(key) > len(best[0])) and re.search(r"(?<![\w])" + re.escape(key) + r"(?![\w])", hay):
            best = (key, name, lat, lon)
    return {"name": best[1], "lat": best[2], "lon": best[3], "precision": "town", "by": "names"} if best else None


def km(a, b, c, d):
    r = math.pi / 180
    h = math.sin((c - a) * r / 2) ** 2 + math.cos(a * r) * math.cos(c * r) * math.sin((d - b) * r / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def place_posts(posts, items, conflicts):
    """Give posts a map place: the AI's place, else a known place name in the text. Places far from the
    post's conflict (wrong geocode) are dropped."""
    gaz = gazetteer(items, conflicts)
    centre = {c["key"]: (c.get("lat"), c.get("lon")) for c in conflicts or [] if c.get("lat") is not None}
    for p in posts:
        if not p.get("place") and not p.get("place_ai") and not p.get("place_checked"):
            pl = gazetteer_place(p.get("text"), gaz)
            if pl:
                p["place"] = pl
        pl, c = p.get("place"), centre.get(p.get("conflict"))
        if pl and c and km(pl["lat"], pl["lon"], *c) > 2000:
            log(f"field: dropped place {pl['name']} for {p['conflict']} post {p['id']} (too far)")
            p.pop("place")
            p["place_checked"] = True


def collect(prev_posts, items, llm_json, daily, conflicts=None, matcher=None):
    cfg = json.loads((DATA / "field_sources.json").read_text(encoding="utf-8"))
    now = datetime.now(timezone.utc)
    cutoff = (now - timedelta(days=KEEP_DAYS)).isoformat()
    posts = {p["id"]: p for p in prev_posts if (p.get("published") or "") >= cutoff}
    fresh = []
    for q in cfg.get("bluesky", []):
        fresh += bluesky(q["query"], q["conflict"], q.get("min_likes", 10))
    for ch in cfg.get("telegram", []):
        fresh += telegram(ch["channel"], ch["conflict"], ch.get("official", False))
    rd = []
    for r in cfg.get("reddit", []):
        rd += reddit(r["sub"], r.get("conflict"), r.get("min_score", 100), conflicts, matcher, r.get("graphic", False), side=r.get("side"))
    log(f"field: reddit {len(rd)} posts passed the filters")

    def fresh_new(lst, cap, ranked=False):
        seen, out = set(posts), []
        for p in (lst if ranked else sorted(lst, key=lambda p: p.get("likes", 0), reverse=True)):
            if p["id"] not in seen and (p.get("published") or "") >= cutoff and p["text"]:
                seen.add(p["id"])
                out.append(p)
        return out[:cap]
    # Reddit: take the best post of every subreddit first, then the second best, ... so small subreddits get a turn
    rank = {}
    for p in sorted(rd, key=lambda p: p.get("likes", 0), reverse=True):
        p["_rank"] = rank[p["author"]] = rank.get(p["author"], -1) + 1
    rd.sort(key=lambda p: (p.pop("_rank"), -p.get("likes", 0)))
    new = fresh_new(fresh, MAX_NEW) + fresh_new(rd, MAX_NEW_REDDIT, ranked=True)
    fresh += rd
    for p in new:
        p["status"] = "unverified"
        posts[p["id"]] = p
    # batches of 3 with at most 1000 output tokens: the fallback model on Groq's free tier allows 1000 output tokens per minute
    for i in range(0, len(new), 3):
        classify(new[i:i + 3], items, llm_json)
    if daily:  # re-check posts that are still unverified against newer news
        recheck = [p for p in posts.values() if p.get("status") == "unverified" and p.get("classified")][:10]
        for i in range(0, len(recheck), 3):
            classify(recheck[i:i + 3], items, llm_json)
    place_posts(posts.values(), items, conflicts)
    log(f"field: {len(fresh)} fetched, {len(new)} new, {len(posts)} kept, {sum(1 for p in posts.values() if p.get('place'))} on the map")
    return sorted([p for p in posts.values() if p.get("relevant", True)],
                  key=lambda p: p.get("published") or "", reverse=True)[:150]
