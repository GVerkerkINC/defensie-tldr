# Defensie TLDR

A free, bilingual (Dutch/English) TLDR site for defence news: weapon systems, radar and air defence, naval and air power, operations, and current conflicts on a map.

**Live site:** https://g-verkerk.github.io/defensie-tldr/

## How it works

- `scripts/build.py` reads the RSS feeds in `data/feeds.json`, tags each article with categories (`data/categories.json`) and conflicts (`data/conflicts.json`), and writes `site/data/news.json`.
- Summaries, translations and the daily highlights come from **GitHub Models** (free tier, using the workflow's own `GITHUB_TOKEN`, no API key or payment). If the free quota runs out, the site still builds with the feed's own text.
- `site/` is a static page (plain HTML/JS, Leaflet map with OpenStreetMap/CARTO tiles).
- `.github/workflows/build.yml` runs every hour and redeploys only when the feeds contain new articles, plus a full rebuild every day at 05:00 UTC and on every push. Run it by hand under **Actions → Build and deploy → Run workflow**.

## Editing

- Add or remove a news source: edit `data/feeds.json` (`"filter": true` keeps only defence-related items from a general news feed).
- Add a conflict to the map: add an entry to `data/conflicts.json` with coordinates, a level (`war`, `conflict`, `tension`), NL/EN text and match keywords.
- Change categories: edit the keyword lists in `data/categories.json`.

## Local run

```
pip install -r requirements.txt
python scripts/build.py          # without GITHUB_TOKEN it uses feed text instead of AI summaries
cd site && python -m http.server
```
