#!/usr/bin/env python3
"""Light check for new articles, run every 15 minutes by .github/workflows/check.yml.

Fetches only the RSS feeds (no AI, no GDELT, no statistics) with the same filters as the
build, and compares the article ids with the ids seen in earlier checks (SEEN_FILE, kept in
the Actions cache). Writes `new=<count>` to the step output and the updated list to
SEEN_FILE + ".next"; the workflow keeps that list only once the news update has been started,
so articles are not skipped when it could not start.
"""
import json
import os
import sys
from datetime import timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402

SEEN = Path(os.environ.get("SEEN_FILE", "seen.json"))
KEEP_DAYS = build.WINDOW_DAYS + 2


def main():
    feeds, categories, conflicts = build.load("feeds.json"), build.load("categories.json"), build.load("conflicts.json")
    known = {c["key"] for c in conflicts}
    conflicts += [c for c in build.lifecycle.read(build.lifecycle.AUTO, []) if c["key"] not in known]
    items, status = build.fetch_items(feeds, categories, conflicts, gdelt=False)
    build.log(f"{len(items)} items from {sum(s['ok'] for s in status)}/{len(feeds)} feeds")
    if not items:  # all feeds down (or no network): try again next time
        build.set_output("new", 0)
        return

    try:
        seen = json.loads(SEEN.read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        seen = None
    now = build.NOW.strftime("%Y-%m-%dT%H:%M:%SZ")
    first = seen is None
    seen = seen or {}
    new = [it for it in items if it["id"] not in seen]
    for it in new:
        seen[it["id"]] = now
    cutoff = (build.NOW - timedelta(days=KEEP_DAYS)).strftime("%Y-%m-%dT%H:%M:%SZ")
    seen = {k: v for k, v in seen.items() if v >= cutoff}
    Path(str(SEEN) + ".next").write_text(json.dumps(seen, separators=(",", ":")), encoding="utf-8")

    if first:
        build.log(f"first check: {len(new)} articles recorded as the starting point")
        count = 0
    else:
        count = len(new)
        for it in new[:20]:
            build.log(f"new: {it['source']}: {it['title_orig'][:100]}")
    build.set_output("new", count)


if __name__ == "__main__":
    main()
