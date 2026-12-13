#!/usr/bin/env python3
"""Generate the weapon-system cards in data/systems_detail.json.

For each system in data/systems.json without a (recent) card, this reads the English
Wikipedia article, finds its main image on Wikimedia Commons (free licences only), and asks
Gemini to turn the article into a structured bilingual card. Operators and quantities are
taken only from the article text. The result is committed to the repository so it can be
reviewed and corrected by hand; a card with "locked": true is never regenerated.
"""
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402  (reuses the Gemini helper)

ROOT = Path(__file__).resolve().parent.parent
DETAIL = ROOT / "data" / "systems_detail.json"
IMAGES = ROOT / "data" / "systems_images.json"
MAX_PER_RUN = int(os.environ.get("MAX_SYSTEMS", "40"))
REFRESH_DAYS = 60
CARD_VERSION = 2  # 2 = subsystems with details; older cards are regenerated
UA = "DefensieTLDR-bot/1.0 (static news digest; low volume)"
KEEP_SECTIONS = re.compile(r"operator|design|descript|armament|weapon|system|sensor|radar|avionic|protect|armou?r|"
                           r"propulsion|engine|mobility|specif|service|combat|operational|deploy|history|variant", re.I)


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def api(base, **params):
    url = base + "?" + urllib.parse.urlencode({**params, "format": "json", "formatversion": "2", "maxlag": "5"})
    for attempt in range(4):
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Api-User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                data = json.loads(r.read())
            time.sleep(1)  # be gentle with Wikimedia
            return data
        except urllib.error.HTTPError as ex:
            if ex.code != 429 or attempt == 3:
                raise
            wait = int(ex.headers.get("Retry-After") or 10 * (attempt + 1))
            log(f"  Wikimedia 429, waiting {wait}s")
            time.sleep(min(wait, 60))


def wiki_article(title, _retry=True):
    res = api("https://en.wikipedia.org/w/api.php", action="query", prop="extracts|pageimages|info",
              explaintext=1, redirects=1, titles=title, piprop="name", inprop="url")
    page = res["query"]["pages"][0]
    if page.get("missing"):
        if _retry:  # title changed or slightly different: take the best search hit
            hits = api("https://en.wikipedia.org/w/api.php", action="query", list="search",
                       srsearch=title.replace("_", " "), srlimit="1")["query"]["search"]
            if hits:
                log(f"  {title} not found, using '{hits[0]['title']}'")
                return wiki_article(hits[0]["title"], _retry=False)
        raise RuntimeError(f"no Wikipedia page for {title}")
    text = page.get("extract", "")
    parts = re.split(r"\n(={2,3} [^=\n]+ ={2,3})\n", text)
    intro, sections = parts[0], list(zip(parts[1::2], parts[2::2]))
    ops = [f"{h}\n{b}" for h, b in sections if "operator" in h.lower()]
    rest = [f"{h}\n{b}" for h, b in sections if KEEP_SECTIONS.search(h) and "operator" not in h.lower()]
    # design/armament/sensor/protection sections first: they hold the subsystem details
    pri = re.compile(r"design|armament|weapon|sensor|radar|avionic|protect|armou?r|fire control|propulsion|engine|specif", re.I)
    rest.sort(key=lambda sec: 0 if pri.search(sec.split("\n", 1)[0]) else 1)
    body = "\n\n".join([intro[:2500], *ops])[:5000]
    for sec in rest:
        if len(body) > 11000:  # fits the free Groq tokens-per-minute limit together with the answer
            break
        body += "\n\n" + sec[:2500]
    return {"text": body, "url": page.get("fullurl"), "image": page.get("pageimage")}


def commons_image(name):
    if not name:
        return None
    res = api("https://commons.wikimedia.org/w/api.php", action="query", titles=f"File:{name}",
              prop="imageinfo", iiprop="url|extmetadata", iiurlwidth=900)
    page = res["query"]["pages"][0]
    info = (page.get("imageinfo") or [None])[0]
    if not info:
        return None
    meta = info.get("extmetadata", {})
    lic = (meta.get("LicenseShortName") or {}).get("value", "")
    if not re.search(r"^(cc|public domain|pd|gfdl|attribution)", lic, re.I) and "CC" not in lic:
        log(f"  image {name}: licence '{lic}' not free, skipped")
        return None
    artist = re.sub(r"<[^>]+>", "", html.unescape((meta.get("Artist") or {}).get("value", ""))).strip()
    return {"thumb": info.get("thumburl") or info.get("url"), "page": info.get("descriptionurl"),
            "artist": artist[:120] or None, "license": lic,
            "license_url": (meta.get("LicenseUrl") or {}).get("value")}


SYSTEM_PROMPT = (
    "You write fact cards about military systems for a neutral bilingual (English/Dutch) defence-news site. "
    "Use ONLY the Wikipedia text you are given. Return JSON with keys: "
    "type_en, type_nl (short type, e.g. 'Main battle tank' / 'Gevechtstank'); manufacturer; in_service (year or range); "
    "role_en, role_nl (3-4 sentences: purpose and how it is used today); "
    "specs: up to 6 {label_en, label_nl, value} with the key specifications for this kind of system; "
    "subsystems: up to 14 {group, name, desc_en, desc_nl, details: [{label_en, label_nl, value}]} where group is one "
    "of sensors, weapons, protection, communications, propulsion, other. Cover the real hardware: radars and other "
    "sensors (type, band, range, targets tracked), fire control and optics, weapons and munitions (calibre, range, "
    "ammunition), armour and protection (type, composition, add-on armour, active protection, NBC), engine and "
    "mobility (power, speed, range), communications and data links. desc = 1-2 sentences on what it does; details = "
    "up to 4 key facts with values exactly as stated in the text (omit what the text does not give). Not software or "
    "minor parts; "
    "strengths_en, strengths_nl, weaknesses_en, weaknesses_nl: 3-5 short points each, grounded in the text "
    "(combat experience, design trade-offs, cost, vulnerabilities); "
    "operators: [{iso2, country_en, country_nl, quantity, year, status}] for every country the text lists as an "
    "operator. iso2 = lowercase ISO 3166-1 alpha-2 code. quantity = the number as written in the text (e.g. '40', "
    "'about 300', 'unknown') or null when the text gives none; never estimate. year = the year that number refers "
    "to if the text says so, else null. status = 'current', 'ordered' (bought or approved, not yet delivered) or 'former'. "
    "List each country once and each subsystem once. "
    "Dutch must be natural Dutch. Do not invent facts."
)


def flat_points(items):
    """The model sometimes returns [{"point": "..."}] instead of ["..."]."""
    out = []
    for x in items or []:
        if isinstance(x, dict):
            x = next((v for v in x.values() if isinstance(v, str)), None)
        if isinstance(x, str) and x.strip():
            out.append(x.strip())
    return out


def generate(system):
    art = wiki_article(system["wiki"])
    img = None
    try:
        img = commons_image(art["image"])
    except Exception as ex:  # noqa: BLE001
        log(f"  image lookup failed: {ex}")
    res = build.llm_json(SYSTEM_PROMPT, f"System: {system['name']}\n\nWikipedia article:\n{art['text']}",
                         max_tokens=7000)
    if isinstance(res, list):  # some models wrap the card in a list
        res = next((x for x in res if isinstance(x, dict)), None)
    if not res or not res.get("role_en"):
        raise RuntimeError("model returned nothing usable")
    ops = []
    for o in res.get("operators") or []:
        if isinstance(o, dict) and re.fullmatch(r"[a-z]{2}", str(o.get("iso2", "")).lower()):
            ops.append({"iso2": o["iso2"].lower(), "country_en": o.get("country_en"), "country_nl": o.get("country_nl"),
                        "quantity": o.get("quantity"), "year": o.get("year"),
                        "status": o.get("status") if o.get("status") in ("former", "ordered") else "current"})
    res["operators"] = ops
    for k in ("strengths_en", "strengths_nl", "weaknesses_en", "weaknesses_nl"):
        res[k] = flat_points(res.get(k))
    subs, seen = [], set()
    for x in res.get("subsystems") or []:
        if not isinstance(x, dict) or not x.get("name") or x["name"].strip().lower() in seen:
            continue  # some models repeat one subsystem many times
        seen.add(x["name"].strip().lower())
        x["group"] = x.get("group") if x.get("group") in ("sensors", "weapons", "protection", "communications", "propulsion", "other") else "other"
        x["details"] = [d for d in x.get("details") or [] if isinstance(d, dict) and d.get("value") and (d.get("label_en") or d.get("label_nl"))][:4]
        subs.append(x)
    res["subsystems"] = subs[:14]
    res["operators"] = list({o["iso2"]: o for o in ops}.values())
    if not img:
        img = find_image(system, art)
    if system.get("no_photo"):
        img = None
    return {**res, "image": img, "wiki_url": art["url"], "generated": date.today().isoformat(),
            "source": "Wikipedia (CC BY-SA), summarised with AI", "v": CARD_VERSION}


SKIP_IMG = re.compile(r"flag|logo|emblem|insignia|roundel|map|icon|seal|coat|commons-logo|users|operators|locator|"
                      r"\.svg$", re.I)
# A word that must also match in a Commons search, per catalogue group, so a short name such as "NS200" or
# "Squire" does not pick up a motorcycle or a person with the same name.
GROUP_WORDS = {"land": "military vehicle", "airdef": "radar OR missile OR air defence", "air": "aircraft OR helicopter",
               "unmanned": "drone OR UAV", "naval": "ship OR submarine OR frigate OR navy", "missiles": "missile"}


def _norm(text):
    return re.sub(r"[^a-z0-9]", "", text.lower())


def find_image(system, art=None, group=None):
    """Fallback when the article has no lead photo: a free photo used in the article, else a Commons search.

    The Commons search is strict: the search must also match a word for the kind of system (radar, ship, ...)
    and the file name must contain the system's name, so look-alike names don't match unrelated subjects."""
    names = []
    try:
        res = api("https://en.wikipedia.org/w/api.php", action="query", prop="images", titles=system["wiki"],
                  redirects=1, imlimit="50")
        names = [i["title"].split(":", 1)[1] for p in res["query"]["pages"] for i in p.get("images", [])]
    except Exception as ex:  # noqa: BLE001
        log(f"  article images failed: {ex}")
    names = [n for n in names if re.search(r"\.(jpe?g|png)$", n, re.I) and not SKIP_IMG.search(n)]
    if len(names) < 3:
        try:
            words = GROUP_WORDS.get(group or "", "military")
            res = api("https://commons.wikimedia.org/w/api.php", action="query", list="search", srnamespace="6",
                      srsearch=f'"{system["name"]}" ({words}) filetype:bitmap', srlimit="10")
            keys = [_norm(k) for k in [system["name"], *system.get("aliases", [])] if len(_norm(k)) >= 3]
            names += [r["title"].split(":", 1)[1] for r in res["query"]["search"]
                      if not SKIP_IMG.search(r["title"]) and any(k in _norm(r["title"]) for k in keys)]
        except Exception as ex:  # noqa: BLE001
            log(f"  commons search failed: {ex}")
    for n in names[:8]:
        try:
            img = commons_image(n)
        except Exception:  # noqa: BLE001
            img = None
        if img:
            log(f"  fallback image: {n}")
            return img
    return None


def update_images(systems, groups=None):
    """Fetch a freely licensed Commons photo for every system (no AI needed), in batched requests.

    A system with "no_photo": true in data/systems.json gets none (used where the lookup found a wrong photo)."""
    images = json.loads(IMAGES.read_text(encoding="utf-8")) if IMAGES.exists() else {}
    for s in systems:
        if s.get("no_photo"):
            images.pop(s["id"], None)
    group_of = {sub: g for g, v in (groups or {}).items() for sub in v.get("subs", {})}
    todo = [s for s in systems if not images.get(s["id"]) and not s.get("no_photo")]
    if not todo:
        return
    # The API takes at most 50 titles per request: look them up in batches.
    alias, pages = {}, []
    for i in range(0, len(todo), 50):
        try:
            res = api("https://en.wikipedia.org/w/api.php", action="query", prop="pageimages", redirects=1,
                      titles="|".join(s["wiki"] for s in todo[i:i + 50]), piprop="name", pilicense="any")
        except Exception as ex:  # noqa: BLE001
            log(f"image lookup failed: {ex}")
            return
        q = res.get("query")
        if not q:
            log(f"image lookup failed: {res.get('error') or res}")
            return
        for k in ("normalized", "redirects"):
            for x in q.get(k, []):
                alias[x["from"]] = x["to"]
        pages += q.get("pages", [])

    def final(title):
        seen = 0
        while title in alias and seen < 5:
            title, seen = alias[title], seen + 1
        return title
    page_img = {p["title"]: p.get("pageimage") for p in pages}
    for s in todo:
        name = page_img.get(final(s["wiki"].replace("_", " "))) or page_img.get(final(s["wiki"]))
        try:
            images[s["id"]] = commons_image(name) or find_image(s, group=group_of.get(s["sub"]))
        except Exception as ex:  # noqa: BLE001
            log(f"image {s['id']} failed: {ex}")
            continue
        log(f"image {s['id']}: {name} -> {'ok' if images[s['id']] else 'none'}")
    IMAGES.write_text(json.dumps(images, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def main():
    catalogue = json.loads((ROOT / "data" / "systems.json").read_text(encoding="utf-8"))
    systems = catalogue["systems"]
    update_images(systems, catalogue["groups"])
    if os.environ.get("IMAGES_ONLY"):
        return
    details = json.loads(DETAIL.read_text(encoding="utf-8")) if DETAIL.exists() else {}
    stale = (date.today() - timedelta(days=REFRESH_DAYS)).isoformat()
    todo = [s for s in systems if not (details.get(s["id"]) or {}).get("locked")
            and ((details.get(s["id"]) or {}).get("generated", "") < stale
                 or (details.get(s["id"]) or {}).get("v", 1) < CARD_VERSION)]
    todo.sort(key=lambda s: s["id"] in details)  # systems without any card first
    log(f"{len(todo)} systems need a card; doing up to {MAX_PER_RUN}")
    done = 0
    for s in todo[:MAX_PER_RUN]:
        log(f"- {s['id']}")
        try:
            details[s["id"]] = generate(s)
            done += 1
            DETAIL.write_text(json.dumps(details, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        except Exception as ex:  # noqa: BLE001
            log(f"  failed: {ex}")
        if build._llm_disabled:
            log("model quota reached; stopping")
            break
    DETAIL.write_text(json.dumps(details, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    log(f"generated {done} cards")


if __name__ == "__main__":
    main()
