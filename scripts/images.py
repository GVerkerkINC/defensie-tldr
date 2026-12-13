#!/usr/bin/env python3
"""Featured images for articles whose feed has none (most Algemeen articles come via Google News).

For an article without an image the script opens the article page and takes its og:image /
twitter:image. Google News links (news.google.com/rss/articles/<id>) are first turned into the
publisher's URL, the same way functions/api/fulltext.js does it on click.

Each article is tried once: a failure marks it with "noimg" so it is not fetched again every hour.

Try one link: python scripts/images.py <link>
"""
import base64
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
TIMEOUT = 10
META_RX = re.compile(r"<meta\b[^>]*>", re.I)
ATTR_RX = re.compile(r"""([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')""")
KEYS = ("og:image:secure_url", "og:image", "og:image:url", "twitter:image", "twitter:image:src")
BAD_IMG = re.compile(r"(logo|favicon|placeholder|default[-_]?(image|share|og)|sprite|blank|1x1)", re.I)


def _get(url, data=None, headers=None, limit=1_500_000):
    req = urllib.request.Request(url, data=data, headers={"User-Agent": UA, "Accept-Language": "en,nl;q=0.8", **(headers or {})})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
        raw = r.read(limit)
        cs = r.headers.get_content_charset() or "utf-8"
        return r.geturl(), raw.decode(cs, errors="replace")


def resolve_google(link):
    """Publisher URL of a Google News RSS link, or None."""
    m = re.search(r"/articles/([^?/#]+)", link)
    if not m:
        return None
    gid = m.group(1)
    try:  # older ids contain the URL in base64
        b = base64.urlsafe_b64decode(gid + "=" * (-len(gid) % 4)).decode("latin-1")
        hit = re.search(r"https?://[\x21-\x7e]+", b)
        if hit and not b[4:].startswith("AU_yqL"):
            return hit.group(0)
    except ValueError:
        pass
    _, page = _get(f"https://news.google.com/rss/articles/{gid}")
    sg = re.search(r'data-n-a-sg="([^"]+)"', page)
    ts = re.search(r'data-n-a-ts="([^"]+)"', page)
    if not sg or not ts:
        return None
    inner = json.dumps(["garturlreq", [["X", "X", ["X", "X"], None, None, 1, 1, "US:en", None, 1, None, None, None, None, None, 0, 1],
                                       "X", "X", 1, [1, 1, 1], 1, 1, None, 0, 0, None, 0], gid, int(ts.group(1)), sg.group(1)],
                       separators=(",", ":"))
    body = "f.req=" + urllib.parse.quote(json.dumps([[["Fbv4je", inner, None, "generic"]]], separators=(",", ":")))
    _, txt = _get("https://news.google.com/_/DotsSplashUi/data/batchexecute", data=body.encode(),
                  headers={"Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"})
    hit = re.search(r'garturlres\\",\\"(https?:[^\\"]+)', txt)
    return hit.group(1) if hit else None


def page_image(url):
    """The featured image of an article page (absolute https URL), or None."""
    final, page = _get(url, headers={"Accept": "text/html,application/xhtml+xml"})
    head = page[: page.lower().find("</head>") + 1 or 400_000]
    found = {}
    for tag in META_RX.findall(head):
        attrs = {k.lower(): (v1 or v2) for k, v1, v2 in ATTR_RX.findall(tag)}
        key = (attrs.get("property") or attrs.get("name") or "").lower()
        if key in KEYS and attrs.get("content") and key not in found:
            found[key] = attrs["content"].strip()
    for key in KEYS:
        src = found.get(key)
        if not src:
            continue
        src = urllib.parse.urljoin(final, html.unescape(src))
        if src.startswith("http://"):
            src = "https://" + src[7:]
        if src.startswith("https://") and not BAD_IMG.search(src.rsplit("/", 1)[-1]):
            return src
    return None


def image_for(link):
    url = link
    if link.startswith("https://news.google.com/"):
        time.sleep(1)  # Google rate-limits quick successive requests
        url = resolve_google(link)
        if not url:
            return None, None
    return page_image(url), url


def enrich(items, limit=80, workers=4, log=print):
    """Add "image" to up to `limit` items without one (newest first). Returns the number found."""
    todo = sorted((it for it in items if not it.get("image") and not it.get("noimg") and it.get("link")),
                  key=lambda it: it.get("published", ""), reverse=True)[:limit]
    if not todo:
        return 0

    def one(it):
        try:
            return it, image_for(it["link"])[0], None
        except Exception as ex:  # noqa: BLE001
            return it, None, str(ex)[:60]

    found, errors = 0, {}
    with ThreadPoolExecutor(workers) as pool:
        for it, img, err in pool.map(one, todo):
            if img:
                it["image"] = img
                found += 1
            else:
                it["noimg"] = 1
                if err:
                    errors[err] = errors.get(err, 0) + 1
    log(f"images: {found}/{len(todo)} found" + (f", errors: {dict(list(errors.items())[:4])}" if errors else ""))
    return found


if __name__ == "__main__":
    for arg in sys.argv[1:]:
        try:
            print(arg, "->", image_for(arg))
        except Exception as ex:  # noqa: BLE001
            print(arg, "-> error", ex)
