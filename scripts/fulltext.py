"""Full texts for "Lees meer", translated in advance by a scheduled Claude Code task.

The articles live on the branch `claude/vertalingen` (not on main, so the hourly commits stay out of
the history of the site):

  todo/<id>.json   an article's original text, fetched here (GitHub Actions can reach the news sites)
  nl/<id>.json     its Dutch translation, written by the scheduled Claude Code task
  seen.json        articles already tried, so a failed fetch is not repeated every hour

Commands
  queue   --data DIR --store DIR   fetch new articles from DIR/news.json and DIR/general.json into todo/
  pending --store DIR [--limit N]  list todo articles without a translation, most important first
  check   --store DIR              validate the translations in nl/ (exit 1 on a bad file)
  publish --store DIR --out DIR    copy nl/*.json to the site (site/data/fulltext/)

The site's /api/fulltext (functions/api/fulltext.js) serves a file from site/data/fulltext/ first and
only translates live with Cloudflare Workers AI (50 a day) when there is none.
"""
import argparse
import html
import json
import os
import re
import sys
import time
import urllib.request
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path

MAX_NEW = int(os.environ.get("FULLTEXT_MAX_NEW", "20"))   # articles fetched per run
MAX_CHARS = 14000          # same cut-off as the live function
KEEP_TODO_H = 48           # untranslated articles older than this are dropped
KEEP_NL_D = 14             # translations are kept two weeks (the slider reaches 7 days back)
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
SKIP_RX = re.compile(r"^(advertisement|subscribe|sign up|read more|related:|share this|follow us|copyright|©|all rights reserved|click here|newsletter)", re.I)
AREA_RX = re.compile(r"\b(region|oblast|province|governorate|state|krai|district|raion|county|front)\b", re.I)
ID_RX = re.compile(r"^[\w-]{1,40}$")


def now():
    return datetime.now(timezone.utc)


def iso(d):
    return d.strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_ts(s):
    try:
        return datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except ValueError:
        return None


def load(path, default):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def save(path, obj):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(json.dumps(obj, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


# ------------------------------------------------------------------ extract
class Extract(HTMLParser):
    """Paragraphs of an article page: JSON-LD articleBody first, else <p>/<h2>/<h3> inside <article>/<main>."""

    SKIP = {"nav", "footer", "aside", "header", "figure", "form", "script", "style", "noscript"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.lang = ""
        self.ld, self.ld_buf = [], None
        self.skip = 0
        self.inart = 0
        self.cur = None
        self.all, self.inside = [], []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.lang = a.get("lang") or ""
        if tag == "script" and (a.get("type") or "").lower() == "application/ld+json":
            self.ld_buf = ""
            return
        if tag in self.SKIP or a.get("role") == "navigation":
            self.skip += 1
            return
        if tag in ("article", "main") or a.get("itemprop") == "articleBody":
            self.inart += 1
        if tag in ("p", "h2", "h3") and not self.skip:
            self.cur = {"t": "", "h": tag != "p", "in": self.inart > 0}

    def handle_endtag(self, tag):
        if tag == "script" and self.ld_buf is not None:
            self.ld.append(self.ld_buf)
            self.ld_buf = None
            return
        if tag in self.SKIP:
            self.skip = max(0, self.skip - 1)
            return
        if tag in ("article", "main"):
            self.inart = max(0, self.inart - 1)
        if tag in ("p", "h2", "h3") and self.cur is not None:
            s = re.sub(r"\s+", " ", self.cur["t"]).strip()
            ok = (3 < len(s) < 140) if self.cur["h"] else len(s) > 30
            if s and ok and not SKIP_RX.match(s):
                self.all.append(s)
                if self.cur["in"]:
                    self.inside.append(s)
            self.cur = None

    def handle_data(self, data):
        if self.ld_buf is not None:
            self.ld_buf += data
        elif self.cur is not None:
            self.cur["t"] += data


def extract(page):
    p = Extract()
    try:
        p.feed(page)
    except Exception:  # broken HTML: keep what was read
        pass
    body, paywall = "", None

    def walk(o):
        nonlocal body, paywall
        if isinstance(o, list):
            for x in o:
                walk(x)
        elif isinstance(o, dict):
            ab = o.get("articleBody")
            if isinstance(ab, str) and len(ab) > len(body):
                body = ab
            free = o.get("isAccessibleForFree")
            if free in (False, "False", "false"):
                paywall = True
            elif free in (True, "True", "true") and paywall is None:
                paywall = False
            for v in o.values():
                if isinstance(v, (dict, list)):
                    walk(v)

    for raw in p.ld:
        try:
            walk(json.loads(raw))
        except ValueError:
            pass
    if len(body) > 600:
        paras = [re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip() for s in re.split(r"\n\s*\n|\r?\n", body)]
        paras = [s for s in paras if len(s) > 1]
    else:
        pick = p.inside if len(" ".join(p.inside)) > 500 else p.all
        paras = list(dict.fromkeys(pick))
    if paywall and len(" ".join(paras)) > 2500:
        paywall = None
    return paras, p.lang, paywall is True


def fetch(link):
    req = urllib.request.Request(link, headers={"User-Agent": UA, "Accept": "text/html,application/xhtml+xml", "Accept-Language": "en,nl;q=0.8"})
    with urllib.request.urlopen(req, timeout=15) as r:
        if "html" not in (r.headers.get("Content-Type") or ""):
            raise ValueError("not html")
        raw = r.read(3_000_000)
        cs = r.headers.get_content_charset() or "utf-8"
    return raw.decode(cs, errors="replace")


# ------------------------------------------------------------------ queue
def on_map(it):
    return any(p.get("lat") is not None and p.get("type") != "other" and not AREA_RX.search(p.get("name") or "") for p in it.get("places") or [])


def candidates(data_dir):
    news = load(Path(data_dir) / "news.json", {}).get("items", [])
    gen = load(Path(data_dir) / "general.json", {}).get("items", [])
    out = []
    for it in news:
        out.append((0 if on_map(it) else 1, it))
    for it in gen:
        out.append((2, it))
    since = iso(now() - timedelta(hours=KEEP_TODO_H))
    out = [(r, it) for r, it in out
           if ID_RX.match(str(it.get("id") or "")) and (it.get("lang") or "en")[:2] != "nl"
           and str(it.get("published") or "") >= since and str(it.get("link") or "").startswith("http")]
    # map articles first, then the other conflict news, then Algemeen; newest first within each
    out.sort(key=lambda x: x[1].get("published") or "", reverse=True)
    out.sort(key=lambda x: x[0])
    return [it for _, it in out]


def cmd_queue(a):
    store = Path(a.store)
    seen = load(store / "seen.json", {})
    done = {p.stem for p in (store / "nl").glob("*.json")}
    todo = {p.stem for p in (store / "todo").glob("*.json")}
    fetched = 0
    for it in candidates(a.data):
        if fetched >= MAX_NEW:
            break
        i = it["id"]
        if i in done or i in todo:
            continue
        if i in seen:
            sv = seen[i]   # a failed fetch is tried once more after an hour (a site can be down briefly)
            if sv.get("r") != "fetch_failed" or sv.get("n", 1) >= 2 or str(sv.get("t") or "") > iso(now() - timedelta(hours=1)):
                continue
        link = it["link"]
        if link.startswith("https://news.google.com/"):
            seen[i] = {"r": "google_link", "t": iso(now())}   # the live function resolves these on click
            continue
        fetched += 1
        try:
            paras, lang, paywall = extract(fetch(link))
        except Exception as e:  # network, HTTP error, not HTML
            seen[i] = {"r": "fetch_failed", "t": iso(now()), "n": seen.get(i, {}).get("n", 0) + 1, "d": str(e)[:100]}
            continue
        text = "\n\n".join(paras)
        if paywall or len(text) < 400:
            seen[i] = {"r": "paywall" if paywall else "no_text", "t": iso(now())}
            continue
        truncated = False
        if len(text) > MAX_CHARS:
            keep, n = [], 0
            for p in paras:
                if n + len(p) > MAX_CHARS:
                    break
                keep.append(p)
                n += len(p) + 2
            paras, truncated = keep, True
        save(store / "todo" / f"{i}.json", {
            "id": i, "title": it.get("title_orig") or it.get("title_en") or "", "source": it.get("source") or "",
            "link": link, "from": ((it.get("lang") or lang or "en")[:2]).lower(), "published": it.get("published"),
            "on_map": on_map(it), "truncated": truncated, "queued": iso(now()), "paragraphs": paras,
        })
        seen[i] = {"r": "queued", "t": iso(now())}
        print(f"queued {i} ({len(paras)} paragraphs) {link}")
        time.sleep(0.5)
    prune(store, seen)
    save(store / "seen.json", seen)
    print(f"fetched {fetched}, waiting for translation: {len(list((store / 'todo').glob('*.json')))}, translated: {len(list((store / 'nl').glob('*.json')))}")


def prune(store, seen):
    t_todo = iso(now() - timedelta(hours=KEEP_TODO_H))
    t_nl = iso(now() - timedelta(days=KEEP_NL_D))
    for p in (store / "todo").glob("*.json"):
        d = load(p, {})
        if (store / "nl" / p.name).exists() or str(d.get("queued") or "") < t_todo:
            p.unlink()
    for p in (store / "nl").glob("*.json"):
        if str(load(p, {}).get("at") or "") < t_nl:
            p.unlink()
    t_seen = iso(now() - timedelta(days=7))
    for k in [k for k, v in seen.items() if str(v.get("t") or "") < t_seen]:
        del seen[k]


# ------------------------------------------------------------------ for the Claude Code task
def cmd_pending(a):
    store = Path(a.store)
    rows = []
    for p in (store / "todo").glob("*.json"):
        if (store / "nl" / p.name).exists():
            continue
        d = load(p, {})
        rows.append((0 if d.get("on_map") else 1, str(d.get("published") or ""), p.stem, len(d.get("paragraphs") or [])))
    rows.sort(key=lambda r: r[1], reverse=True)
    rows.sort(key=lambda r: r[0])
    for r in rows[: a.limit]:
        print(f"todo/{r[2]}.json  ({r[3]} paragraphs{', on the map' if r[0] == 0 else ''})")
    print(f"# {len(rows)} waiting, showing {min(len(rows), a.limit)}")


def check_one(p, store):
    d = load(p, None)
    if not isinstance(d, dict):
        return "not valid JSON"
    if d.get("id") != p.stem:
        return "id does not match the file name"
    paras = d.get("paragraphs")
    if not isinstance(paras, list) or not paras or not all(isinstance(s, str) and s.strip() for s in paras):
        return "paragraphs must be a list of non-empty strings"
    src = load(store / "todo" / p.name, None)
    if src:
        n, m = len(src.get("paragraphs") or []), len(paras)
        if m < n * 0.6 or m > n * 1.5 + 2:
            return f"{m} paragraphs, the original has {n}"
        a, b = sum(map(len, src["paragraphs"])), sum(map(len, paras))
        if b < a * 0.5:
            return "translation is much shorter than the original (incomplete?)"
    if d.get("lang") != "nl":
        return 'lang must be "nl"'
    return None


def cmd_check(a):
    store = Path(a.store)
    bad = 0
    for p in sorted((store / "nl").glob("*.json")):
        err = check_one(p, store)
        if err:
            bad += 1
            print(f"BAD {p}: {err}")
    print("ok" if not bad else f"{bad} bad file(s)")
    sys.exit(1 if bad else 0)


def cmd_publish(a):
    store, out = Path(a.store), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    n = 0
    for p in (store / "nl").glob("*.json"):
        if check_one(p, store):
            continue
        d = load(p, {})
        save(out / p.name, {
            "ok": True, "id": d["id"], "lang": "nl", "from": d.get("from") or "en", "translated": True,
            "model": d.get("model") or "claude", "truncated": bool(d.get("truncated")), "link": d.get("link") or "",
            "paragraphs": d["paragraphs"], "at": d.get("at") or "", "pre": True,
        })
        n += 1
    print(f"published {n} translations to {out}")


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    q = sub.add_parser("queue"); q.add_argument("--data", required=True); q.add_argument("--store", required=True)
    p = sub.add_parser("pending"); p.add_argument("--store", default="."); p.add_argument("--limit", type=int, default=25)
    c = sub.add_parser("check"); c.add_argument("--store", default=".")
    u = sub.add_parser("publish"); u.add_argument("--store", required=True); u.add_argument("--out", required=True)
    a = ap.parse_args()
    {"queue": cmd_queue, "pending": cmd_pending, "check": cmd_check, "publish": cmd_publish}[a.cmd](a)


if __name__ == "__main__":
    main()
