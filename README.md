# Defensie TLDR

A free, bilingual (Dutch/English) TLDR site for defence news: weapon systems, radar and air defence, naval and air power, operations, and current conflicts on a map.

**Live site:** https://g-verkerk.github.io/defensie-tldr/

## How it works

- `scripts/build.py` reads the RSS feeds in `data/feeds.json`, tags each article with categories (`data/categories.json`) and conflicts (`data/conflicts.json`), and writes `site/data/news.json`.
- Summaries, translations and the highlights come from **Google Gemini's free tier** when the repository secret `GEMINI_API_KEY` is set (create a free key at https://aistudio.google.com/apikey, then add it under Settings → Secrets and variables → Actions). Optionally set the repository variable `GEMINI_MODEL` (default `gemini-flash-latest`). Without a key, or when the free quota runs out, the site still builds with the feed's own text.
- `site/` is a static page (plain HTML/JS, Leaflet map with OpenStreetMap/CARTO tiles).
- `.github/workflows/build.yml` runs every hour and redeploys only when the feeds contain new articles, plus a full rebuild every day at 05:00 UTC and on every push. Run it by hand under **Actions → Build and deploy → Run workflow**.

## Editing

- Add or remove a news source: edit `data/feeds.json` (`"filter": true` keeps only defence-related items from a general news feed).
- Add a conflict to the map: add an entry to `data/conflicts.json` with coordinates, a level (`war`, `conflict`, `tension`), NL/EN text and match keywords.
- Change categories: edit the keyword lists in `data/categories.json`.

## Local run

```
pip install -r requirements.txt
python scripts/build.py          # without GEMINI_API_KEY it uses feed text instead of AI summaries
cd site && python -m http.server
```
