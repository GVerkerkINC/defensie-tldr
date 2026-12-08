"""Extra news sources: GDELT (worldwide, any language) and source labels."""
import json
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
UA = "Mozilla/5.0 (compatible; DefensieTLDR/1.0)"
GDELT = "https://api.gdeltproject.org/api/v2/doc/doc"
gdelt_blocked = False  # set after a 429: no more GDELT calls this run

# GDELT language names -> ISO 639-1
LANGS = {"english": "en", "french": "fr", "arabic": "ar", "russian": "ru", "ukrainian": "uk", "spanish": "es",
         "portuguese": "pt", "german": "de", "dutch": "nl", "chinese": "zh", "japanese": "ja", "korean": "ko",
         "turkish": "tr", "persian": "fa", "hebrew": "he", "urdu": "ur", "hindi": "hi", "burmese": "my",
         "swahili": "sw", "somali": "so", "amharic": "am", "indonesian": "id", "vietnamese": "vi", "thai": "th",
         "polish": "pl", "italian": "it", "bengali": "bn", "tagalog": "tl", "hausa": "ha"}


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def load_labels():
    try:
        return json.loads((DATA / "source_labels.json").read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return {"domains": {}, "names": {}}


def label_for(labels, domain, name):
    d = (domain or "").lower().removeprefix("www.")
    for key, val in labels.get("domains", {}).items():
        if d == key or d.endswith("." + key):
            return val
    return labels.get("names", {}).get(name)


def gdelt_conflict(conflict, max_records=8, timespan="1d"):
    """Recent non-English coverage of one conflict. GDELT matches English terms against translated text."""
    q = conflict.get("gdelt")
    if not q:
        return []
    params = {"query": f"{q} -sourcelang:english", "mode": "artlist", "format": "json",
              "maxrecords": str(max_records), "timespan": timespan, "sort": "hybridrel"}
    url = GDELT + "?" + urllib.parse.urlencode(params)
    global gdelt_blocked
    data = {}
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=40) as r:
            body = r.read()
        data = json.loads(body) if body.strip().startswith(b"{") else {}
        if not data:
            log(f"gdelt {conflict['key']}: non-JSON answer {body[:120]!r}")
    except Exception as ex:  # noqa: BLE001
        log(f"gdelt {conflict['key']} failed: {ex}")
        if "429" in str(ex):
            gdelt_blocked = True
    out = []
    for a in data.get("articles", []):
        try:
            pub = datetime.strptime(a["seendate"], "%Y%m%dT%H%M%SZ").replace(tzinfo=timezone.utc)
        except (KeyError, ValueError):
            continue
        out.append({"link": a.get("url"), "title": a.get("title", ""), "published": pub,
                    "domain": a.get("domain"), "lang": LANGS.get((a.get("language") or "").lower(), "xx"),
                    "country": a.get("sourcecountry"), "image": a.get("socialimage") or None})
    return [o for o in out if o["link"] and o["title"]]
