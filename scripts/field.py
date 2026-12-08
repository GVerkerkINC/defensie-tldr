"""'From the field': public posts from Bluesky and Telegram channels, with an automatic verification status.

Posts are linked and their images shown blurred via the platform's own URLs; nothing is copied.
"""
import hashlib
import html
import json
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
        video = embed.get("thumbnail") if "video" in (embed.get("$type") or "") else None
        out.append({"id": pid("bsky", p.get("uri")), "platform": "Bluesky", "conflict": conflict,
                    "author": author.get("displayName") or author.get("handle"), "handle": author.get("handle"),
                    "url": f"https://bsky.app/profile/{author.get('handle')}/post/{rkey}",
                    "text": (rec.get("text") or "")[:600], "published": rec.get("createdAt") or p.get("indexedAt"),
                    "images": imgs[:4] or ([video] if video else []), "video": bool(video), "likes": p.get("likeCount", 0)})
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
        out.append({"id": pid("tg", post.group(1)), "platform": "Telegram", "conflict": conflict,
                    "author": channel, "handle": channel, "url": f"https://t.me/{post.group(1)}",
                    "text": body.strip()[:600], "published": when.group(1), "images": [i for i in imgs if "emoji" not in i][:4],
                    "video": "tgme_widget_message_video" in block, "official": official})
    return out


CLASSIFY_SYSTEM = (
    "You assess social-media posts about armed conflicts for a neutral news site. For each post you get id, platform, "
    "author, conflict, text, and recent news headlines about that conflict from established media. Return JSON "
    "{\"posts\": [{\"id\", \"relevant\": bool, \"tldr_en\", \"tldr_nl\" (1 sentence each, attribute claims: 'Account X "
    "says ...'), \"status\": \"official\"|\"verified\"|\"partial\"|\"unverified\"|\"disputed\", \"reason_en\", "
    "\"reason_nl\" (short), \"graphic\": bool, \"flags\": [\"old_footage\"|\"propaganda\"|\"duplicate\"]}]}. "
    "relevant = about military events in the conflict (not opinion, memes or fundraising). status: official = the "
    "post is from an official government/military account confirming it; verified = the same event is reported by "
    "at least two of the news headlines or geolocated by a known OSINT account; partial = place or time matches news "
    "but not the claim itself; disputed = contradicted by the headlines or by the other side; otherwise unverified. "
    "graphic = text indicates dead or wounded people are shown. Flag possible old footage, propaganda language and "
    "duplicates. Be conservative: when unsure use unverified."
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
    res = llm_json(CLASSIFY_SYSTEM, user, max_tokens=2500) or {}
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


def collect(prev_posts, items, llm_json, daily):
    cfg = json.loads((DATA / "field_sources.json").read_text(encoding="utf-8"))
    now = datetime.now(timezone.utc)
    cutoff = (now - timedelta(days=KEEP_DAYS)).isoformat()
    posts = {p["id"]: p for p in prev_posts if (p.get("published") or "") >= cutoff}
    fresh = []
    for q in cfg.get("bluesky", []):
        fresh += bluesky(q["query"], q["conflict"], q.get("min_likes", 10))
    for ch in cfg.get("telegram", []):
        fresh += telegram(ch["channel"], ch["conflict"], ch.get("official", False))
    new = [p for p in fresh if p["id"] not in posts and (p.get("published") or "") >= cutoff and p["text"]]
    new.sort(key=lambda p: p.get("likes", 0), reverse=True)
    new = new[:MAX_NEW]
    for p in new:
        p["status"] = "unverified"
        posts[p["id"]] = p
    for i in range(0, len(new), 5):  # small batches: the free AI tier has a low tokens-per-minute limit
        classify(new[i:i + 5], items, llm_json)
    if daily:  # re-check posts that are still unverified against newer news
        recheck = [p for p in posts.values() if p.get("status") == "unverified" and p.get("classified")][:10]
        for i in range(0, len(recheck), 5):
            classify(recheck[i:i + 5], items, llm_json)
    log(f"field: {len(fresh)} fetched, {len(new)} new, {len(posts)} kept")
    return sorted([p for p in posts.values() if p.get("relevant", True)],
                  key=lambda p: p.get("published") or "", reverse=True)[:150]
