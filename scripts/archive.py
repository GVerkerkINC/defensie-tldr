"""Article archive: every article that appears on the site is kept, one file per day (UTC).

The news page only shows the newest 500 articles (about a day and a half), so older articles would
otherwise disappear for good. Each build merges the current articles into
site/data/archive/YYYY-MM-DD.json (compact: titles, summaries, link, image, places, source, conflicts, categories)
and writes site/data/archive/index.json with the number of articles per day.

Storage: the files live on the `state` branch between runs; the daily run also commits finished
days to data/archive in the repository, so the archive survives if the state branch is lost.
"""
import json
from pathlib import Path

FIELDS = ("id", "published", "source", "stype", "lang", "link", "image", "cats", "conflicts", "countries", "topic",
          "title_nl", "title_en", "tldr_nl", "tldr_en", "systems")
PLACE_KEYS = ("name", "lat", "lon", "type")


def compact(it):
    rec = {k: it[k] for k in FIELDS if it.get(k)}
    # places with coordinates, so the news map's time slider can show older days (at most 2, as on the map)
    places = [{k: p[k] for k in PLACE_KEYS if p.get(k) is not None} for p in (it.get("places") or [])
              if isinstance(p, dict) and p.get("lat") is not None and p.get("lon") is not None][:2]
    if places:
        rec["places"] = places
    if not rec.get("title_en") and it.get("title_orig"):
        rec["title_en"] = it["title_orig"]
    return rec


def update(items, folder):
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    by_day = {}
    for it in items:
        if it.get("id") and it.get("published"):
            by_day.setdefault(it["published"][:10], []).append(compact(it))
    added = 0
    for day, recs in by_day.items():
        path = folder / f"{day}.json"
        try:
            old = {r["id"]: r for r in json.loads(path.read_text(encoding="utf-8"))}
        except Exception:  # noqa: BLE001 - missing or broken file: start the day afresh
            old = {}
        changed = False
        for r in recs:
            prev = old.get(r["id"])
            if prev is None:
                added += 1
            # a later run may have added the AI summary or more tags; never lose a summary
            merged = {**(prev or {}), **r}
            if merged != prev:
                old[r["id"]] = merged
                changed = True
        if changed:
            out = sorted(old.values(), key=lambda r: r["published"], reverse=True)
            path.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    days = {}
    for p in sorted(folder.glob("????-??-??.json")):
        try:
            days[p.stem] = len(json.loads(p.read_text(encoding="utf-8")))
        except Exception:  # noqa: BLE001
            continue
    (folder / "index.json").write_text(json.dumps({"days": days}, separators=(",", ":")), encoding="utf-8")
    return added, len(days)
