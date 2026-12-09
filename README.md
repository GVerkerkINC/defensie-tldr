# Defensie TLDR

A free, bilingual (Dutch/English) TLDR site for defence news: weapon systems, radar and air defence, naval and air power, operations, and current conflicts on a map.

**Live site (private, members of GVerkerkINC only):** the URL is shown under Settings → Pages of https://github.com/GVerkerkINC/defensie-tldr.

## How it works

- `scripts/build.py` reads the RSS feeds in `data/feeds.json`, tags each article with categories (`data/categories.json`) and conflicts (`data/conflicts.json`), and writes `site/data/news.json`.
- Summaries, translations, the highlights and the one-line latest update per conflict (a separate, smaller request, so it fits the free per-minute limits; when it fails the previous line is kept) come from free AI tiers: **Groq** (secret `GROQ_API_KEY`, models in `GROQ_MODELS`) first, then **Google Gemini** when the repository secret `GEMINI_API_KEY` is set (create a free key at https://aistudio.google.com/apikey, then add it under Settings → Secrets and variables → Actions). Optionally set the repository variable `GEMINI_MODELS` (comma-separated, tried in order; default `gemini-flash-lite-latest,gemini-flash-latest`). The free tier has a small daily quota, so the site makes at most about 3 requests per hourly run and generates 8 system cards per day. Without a key, or when the free quota runs out, the site still builds with the feed's own text.
- State between runs (the previous `news.json`) is kept on the `state` branch, because the private site can't be fetched without signing in. The build reads it first, so summaries aren't redone and quiet hours skip the deploy.
- `site/live.js` checks every 2 minutes (and when the tab becomes visible) for a newer `news.json` or `situation.json` and updates the open page in place, with a short notice ("3 nieuwe artikelen").
- `site/` is a static page (plain HTML/JS, Leaflet map with OpenStreetMap tiles, darkened with CSS).
- `.github/workflows/build.yml` runs every hour and redeploys only when the feeds contain new articles, plus a full rebuild every day at 05:00 UTC and on every push. Run it by hand under **Actions → Build and deploy → Run workflow**.
- **News check** (`.github/workflows/check.yml`, `scripts/check_news.py`) runs every 15 minutes (minutes 2, 32 and 47; GitHub may start scheduled runs a few minutes late). It only fetches the RSS feeds and compares them with the articles seen in earlier checks (kept in the Actions cache). When there are new articles it starts **Build and deploy** with `news_only`: that run fetches the feeds, writes summaries for the new articles only, updates article counts and weapon-system links, and redeploys. Highlights, GDELT coverage, field posts, statistics and the situation picture keep their values from the hourly run. When a build is already queued or running, the check waits for the next round.

## Schedules and an outside trigger

GitHub starts scheduled workflows on a best-effort basis, and in this repository the schedules barely fire (2 scheduled runs between 8 and 9 December instead of ~30). Without runs the site stays on its last deploy. To keep the site current, have an outside cron service (for example cron-job.org) start the workflows:

1. Create a fine-grained personal access token (GitHub → Settings → Developer settings → Fine-grained tokens) for resource owner GVerkerkINC, only this repository, permission **Actions: Read and write**.
2. In the cron service, add a job every 15 minutes: `POST https://api.github.com/repos/GVerkerkINC/defensie-tldr/actions/workflows/check.yml/dispatches` with headers `Authorization: Bearer <token>`, `Accept: application/vnd.github+json` and body `{"ref":"main"}`.
3. Add a second job every hour (minute 17) with the same request for `build.yml`.

## Data per conflict

- **Ukraine:** occupied area from [DeepStateMap](https://deepstatemap.live/) (daily archive by cyterat/deepstate-map-data), Russian losses claimed by Ukraine's General Staff (PetroIvaniuk dataset) and visually confirmed losses (WarSpotting).
- **Gaza:** daily casualties from the Gaza Ministry of Health via Tech for Palestine.
- Code: `scripts/conflict_data.py`. Each figure on the site shows its source and date.

## Dagbriefing (daily briefing)

- `scripts/briefing.py` writes five points on what changed in the last 24 hours and why it matters (NL/EN), each linked to its articles and conflict. It runs once a day in the daily build (06:05 Dutch winter time); if that run fails, the next hourly run makes it. Other runs keep the previous briefing.
- Input: up to 45 summarised articles of the last 24 hours (the highlights first, at most 12 per conflict) plus yesterday's briefing, so the model reports what is new.
- Shown at the top of the news page (`site/briefing.js`, `site/briefing.css`); with a conflict selected, only its points. Each day's briefing, with article titles and links, is archived in `data/state/briefings/`.

## Situatiebeeld (situation picture)

- `scripts/situation.py` runs every hour in **Build and deploy** (also in hours without new articles) and writes `site/data/situation.json`.
- Each conflict has a zone in `data/zones.json` (`[lon, lat]` rings; conflicts without a zone get a 300 km circle). Aircraft and fires inside a zone belong to that conflict; everything else is dropped.
- **Military aircraft:** [airplanes.live](https://airplanes.live/) `/v2/mil` (no key; adsb.lol and adsb.fi as fallbacks). Roles (tanker, AWACS, reconnaissance, drone, bomber, ...) come from [plane-alert-db](https://github.com/sdr-enthusiasts/plane-alert-db) (ODbL). Only aircraft with their transponder on are visible, so mostly NATO aircraft. Aircraft trails cover the last 6 hourly snapshots.
- **Fires:** [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov/) VIIRS, only when the repository secret `FIRMS_MAP_KEY` is set (free key: https://firms.modaps.eosdis.nasa.gov/api/map_key/). A fire is marked "new" when its spot (0.2° cell) burned on at most 2 of the previous 14 days, so recurring farm fires and gas flares don't drown out new ones. The first run with a key fetches 5 days to build that baseline.
- Baselines (aircraft counts per hour, fire history per cell) and the trails are kept in `situation_state.json` on the `state` branch.
- On the site, clicking an aircraft or fire shows news with a place within 60 km (fires) or 250 km (aircraft) from the same hours, field posts and other news on the same conflict, and nearby aircraft or fires.

## Weapon systems

- Catalogue: `data/systems.json` (id, category, origin, aliases for matching news, which side uses it in which conflict).
- Cards: `data/systems_detail.json`, generated by `scripts/build_systems.py` from Wikipedia + Wikimedia Commons with Gemini (workflow **Update weapon system cards**, daily, 8 cards per run). Edit a card by hand and add `"locked": true` to stop it being regenerated. The cards for HIMARS, Patriot, S-400, SMART-L, ATACMS, Admiral Grigorovich, De Zeven Provinciën, Krasukha and UMPK were completed by hand from Wikipedia and are locked.
- Wikidata facts (operators, units built, mass, service entry, ...) are added weekly from `data/systems_wikidata.json`.

## Countries (Landen tab)

- `scripts/reference.py` runs weekly in **Update reference data** (`.github/workflows/reference.yml`, Mondays, or by hand) and writes `site/data/countries.json` and `data/systems_wikidata.json`. No keys needed.
- **Defence budget and share of GDP:** SIPRI Military Expenditure Database via [Our World in Data](https://ourworldindata.org/grapher/military-spending-sipri) (constant US dollars; World Bank as fallback).
- **Armed forces personnel** and **arms imports/exports** (SIPRI trend-indicator values): World Bank API.
- **Support for Ukraine:** the [Kiel Ukraine Support Tracker](https://www.kielinstitut.de/publications/ukraine-support-tracker-data-6453) workbook (commitments per donor and aid type).
- **Alliances** and the list of countries are kept by hand in `data/countries.json`.
- **Weapon systems per country** come from the system cards (operators, origin) plus operators listed on Wikidata.
- When a source fails, the previous figures are kept.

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
