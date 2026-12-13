# Defensie TLDR

A free, bilingual (Dutch/English) TLDR site for defence news: weapon systems, radar and air defence, naval and air power, operations, and current conflicts on a map.

**Live site (private, members of GVerkerkINC only):** the URL is shown under Settings → Pages of https://github.com/GVerkerkINC/defensie-tldr.

## How it works

- `scripts/build.py` reads the RSS feeds in `data/feeds.json`, tags each article with categories (`data/categories.json`) and conflicts (`data/conflicts.json`), and writes `site/data/news.json`.
- Summaries, translations, the highlights and the one-line latest update per conflict (a separate, smaller request, so it fits the free per-minute limits; when it fails the previous line is kept) come from free AI tiers: **Groq** (secret `GROQ_API_KEY`, models in `GROQ_MODELS`) first, then **Google Gemini** when the repository secret `GEMINI_API_KEY` is set (create a free key at https://aistudio.google.com/apikey, then add it under Settings → Secrets and variables → Actions). Optionally set the repository variable `GEMINI_MODELS` (comma-separated, tried in order; default `gemini-flash-lite-latest,gemini-flash-latest`). When those run out, two optional extra sources are tried: **Mistral** (secret `MISTRAL_API_KEY`, free Experiment plan at https://console.mistral.ai, models in variable `MISTRAL_MODELS`, default `mistral-small-latest,mistral-medium-latest`) and **FreeLLMAPI** or any other OpenAI-compatible endpoint (variable `FREE_LLM_API_URL` with the base URL ending in `/v1`, secret `FREE_LLM_API_KEY`, models in variable `FREE_LLM_API_MODELS`, default `auto`). A source without its key is skipped. The free tier has a small daily quota, so the site makes at most about 3 requests per hourly run and generates 8 system cards per day. Without a key, or when the free quota runs out, the site still builds with the feed's own text.
- State between runs (the previous `news.json`) is kept on the `state` branch, because the private site can't be fetched without signing in. The build reads it first, so summaries aren't redone and quiet hours skip the deploy.
- `site/live.js` checks every 2 minutes (and when the tab becomes visible) for a newer `news.json` or `situation.json` and updates the open page in place, with a short notice ("3 nieuwe artikelen").
- `site/` is a static page (plain HTML/JS, Leaflet map with OpenStreetMap tiles, darkened with CSS).
- `.github/workflows/build.yml` runs every hour and redeploys only when the feeds contain new articles, plus a full rebuild every day at 05:00 UTC and on every push. Run it by hand under **Actions → Build and deploy → Run workflow**.
- **News check** (`.github/workflows/check.yml`, `scripts/check_news.py`) runs every 15 minutes (minutes 2, 32 and 47; GitHub may start scheduled runs a few minutes late). It only fetches the RSS feeds and compares them with the articles seen in earlier checks (kept in the Actions cache). When there are new articles it starts **Build and deploy** with `news_only`: that run fetches the feeds, writes summaries for the new articles only, updates article counts and weapon-system links, and redeploys. Highlights, GDELT coverage, field posts, statistics and the situation picture keep their values from the hourly run. When a build is already queued or running, the check waits for the next round.

## Hosting on Cloudflare

GitHub starts scheduled workflows on a best-effort basis, and in this repository they barely fire (2 scheduled runs between 8 and 9 December instead of ~30). So the site moves to Cloudflare:

- **Scheduler:** a Cloudflare Worker (`cloudflare/scheduler/`) with a cron trigger every 15 minutes starts the GitHub workflows through the API: the news check every 15 minutes, the hourly build at :15 (`scheduled` mode, so it only rebuilds what changed), the daily build at 05:15 UTC, the system cards at 03:30 UTC and the reference data on Mondays at 04:30 UTC. Its token is the Worker secret `GITHUB_TOKEN`. The GitHub schedules stay as a backup.
- **Site:** every build that deploys also uploads `site/` to the Cloudflare Pages project `defensie-tldr` (https://defensie-tldr.pages.dev), as long as the secret `CLOUDFLARE_API_TOKEN` is set. GitHub Pages keeps working alongside it until it is switched off.
- **Live refresh:** the open page checks for new data every 2 minutes (`site/live.js`).
- **Private:** `functions/_middleware.js` asks for a password on every request (pages, data files, previews) once the repository secret `SITE_PASSWORD` is set and **Set up Cloudflare** has run; any user name works. Cloudflare Access on the pages.dev domain did not take effect, hence this.

Setup, once:

1. Cloudflare account (free). Note the **Account ID** (Workers & Pages overview, right-hand column).
2. Cloudflare API token (My Profile → API Tokens → Create token → Custom token) with **Account → Cloudflare Pages → Edit** and **Account → Workers Scripts → Edit**.
3. GitHub fine-grained token (Settings → Developer settings → Fine-grained tokens), resource owner GVerkerkINC, only this repository, permission **Actions: Read and write**.
4. Repository secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `DISPATCH_TOKEN` (the GitHub token) and `SITE_PASSWORD` (the password for the site).
5. Run **Actions → Set up Cloudflare → Run workflow**. It creates the Pages project, deploys the scheduler and starts a full build.
6. Cloudflare dashboard → Zero Trust → Access → Applications → Add → Self-hosted, domain `defensie-tldr.pages.dev` (and `*.defensie-tldr.pages.dev`), policy Allow with the e-mail addresses that may read the site.

## Data per conflict

- **Ukraine:** occupied area from [DeepStateMap](https://deepstatemap.live/) (daily archive by cyterat/deepstate-map-data), Russian losses claimed by Ukraine's General Staff (PetroIvaniuk dataset) and visually confirmed losses (WarSpotting).
- **Gaza:** daily casualties from the Gaza Ministry of Health via Tech for Palestine.
- Code: `scripts/conflict_data.py`. Each figure on the site shows its source and date.

## Trendsignalen (trend signals)

- `scripts/signals.py` runs after every build (also the 15-minute news updates; it needs no network) and writes `site/data/signals.json`. Shown at the top of the news page (`site/signals.js`), filtered on the selected conflict.
- It compares the last 24 hours with the median of the 7 days before (at least 3 days of history needed): articles per conflict, articles per area (0.5° cell, from the places the model extracts), fires per conflict zone (from the situation picture) and military aircraft.
- **Connections:** fires on spots that normally don't burn within 60 km of a place in the news (last 48 hours), and conflicts where two kinds of signals rise at the same time.
- Zones with more than 300 fires a day (mostly farmland and bush burning) only give weak fire signals.
- Article counts per conflict per hour are kept in `signals_state.json` on the `state` branch, because news.json only holds the last ~500 articles. Strong signals (level 2 and 3) also go on the timeline.

## Tijdlijn (timeline)

- `scripts/events.py` (from `build.py`, every 6 hours and in the daily run): the model reads the summarised articles of the last 24 hours (at most 6 per conflict, 42 in total) and names the important events (major attack, front-line change, escalation, ceasefire or talks, big weapons delivery), with date, importance, place and the articles' titles and links.
- Stored in `site/data/events.json` (kept on the `state` branch, a daily copy in `data/state/events.json`), for 400 days. Status changes (ceasefire, dormant, ended) come from news.json.
- Shown on the news page under the map (`site/timeline.js`): a time axis per conflict (7 days, 30 days or everything) and the list of events; with a conflict selected, only that conflict.

## Reading articles and the time slider

- **Lees meer / Extern artikel:** every news card (news list, Algemeen, archive and the cards on the map) has two buttons under the summary. "Lees meer" opens the full article, translated into the site language, inside the same card; "Extern artikel" opens the source.
  - `functions/api/fulltext.js` (Cloudflare Pages Function, only on the Cloudflare site) looks the article up by id in the site's own data, fetches the page, takes the article text (structured data first, otherwise the paragraphs), and translates it with **Cloudflare Workers AI** (binding `AI` in `wrangler.toml`; model `mistral-small-3.1-24b-instruct`, fallback `llama-3.1-8b-instruct-fp8-fast`). Workers AI has its own free daily allowance (10,000 neurons, roughly 50 articles), separate from the Groq/Gemini keys that write the summaries, and the function stops at 50 translations a day.
  - Results are kept for 30 days in Cloudflare's cache and in the browser, so opening an article again costs nothing. Dutch articles are not translated.
  - Paywalls are not bypassed: when a page has no readable text the card says so and points to the source. Google News links are first resolved to the real article.
  - The full text is only shown on request, behind the site password, and is not stored in the archive.
- **Translated in advance (Claude Code):** most articles are translated before anyone opens them, so the 50-a-day limit above is only the fallback.
  - `.github/workflows/vertalingen.yml` (hourly, :41) fetches the full text of up to 20 new articles (map articles first, then the other conflict news, then Algemeen; Google News links and paywalls are skipped) into `todo/<id>.json` on the data branch `claude/vertalingen` (`scripts/fulltext.py queue`).
  - A **scheduled Claude Code task** (every 2 hours, in the owner's Claude account, no API key) follows `docs/vertaaltaak.md`: it translates up to 25 waiting articles with Claude Haiku 5.5 subagents and pushes `nl/<id>.json` to the same branch.
  - Every build copies the translations to `site/data/fulltext/` (`scripts/fulltext.py publish`); `/api/fulltext` serves those first. The workflow also starts a deploy when new translations arrived in the last hour. Untranslated articles are dropped after 48 hours, translations after 14 days.
- **📍 on a card** (the Android "my location" symbol): shown when the article has a dot on the news map. It opens the article's conflict, widens the time slider when the article is older than the period, zooms to the dot and opens its card. In Algemeen it goes to the article's pin.
- **Cards on the map (computer):** the popup opens in the middle of the map field and is never taller than the map; longer text scrolls inside it.
- **Time slider:** above the news map (and on the Situatiebeeld tab): 1 hour, 3, 6, 12, 24 hours, 2 or 7 days. It filters the dots on the map and the news list next to it; older dots are paler. ▶ Afspelen walks through the period hour by hour. Periods longer than news.json (about a day) are filled from the daily archive, which now also keeps each article's places and image.
- **Phone:** cards from the map open as a sheet from the bottom (close with ✕, swiping down, tapping the map, the back button or Escape) instead of a popup.

## Algemeen (defence news per country)

The news map has a **Conflict | Algemeen** switch (`#algemeen`, `#algemeen/nl`). Conflict is the default. In Algemeen the left column shows defence news (official defence websites first, then the press), the map a bubble per country (size = articles in the last 7 days, colour = most common kind of news) and pins on places named in articles, and the right column an overview or the profile of the clicked country: figures from the Landen tab, recent developments (AI), procurements, exercises, weapon systems, conflicts and a comparison with another country.

- **Sources:** `data/official_sources.json`, per country the defence ministry and armed forces websites (84 countries and NATO). A source is an own RSS/Atom feed (`feed`: UK MOD, US DoD incl. contracts, Canada, BMVg) or a Google News search on the site (`site`), or for countries without a usable site a Google News search on the forces (`q`, shown as press). Google News is asked for a third of the countries per run.
- **Script:** `scripts/general.py` runs hourly after the news build and writes `site/data/general.json`. The AI gives each new official article a Dutch/English title and summary, the countries, the kind of news (procurement, exercise, deployment, industry, policy, personnel), the place it is about, and procurement or exercise details. The news-feed articles get the same fields from the normal summary prompt (`scripts/gfields.py`); without AI, keywords decide. War reporting without such a topic stays in the Conflict view.
- **Places:** the AI's place, or a factory, base or headquarters from `data/places.json` named in the text (Thales Nederland → Hengelo). The same list is the "Industrie en bases" layer.
- **Company profiles:** a click on a factory pin shows the company in the right panel (`site/company.js`; on a phone in the bottom sheet). The profiles are kept by hand in `data/companies.json` (owner and parent company, SIPRI Top 100 figures, products with estimated numbers delivered and on order, `~` = estimate); update the SIPRI figures each December. The workflow **Update company profiles** (`companies.yml`, daily) adds employees and revenue from Wikidata and the market value from Yahoo Finance (`scripts/companies.py` → `site/data/companies.json`). Yahoo often refuses GitHub's servers; the previous values are then kept.
- **Country shapes:** `site/data/world.geojson`, Natural Earth 1:50m (public domain), made with `scripts/make_world.py`.
- **Check the sources:** the workflow **Check official defence sources** (`general-check.yml`) fetches every source once, prints which return news and does a trial run without deploying. Locally: `python scripts/general.py --check`.

## Dagbriefing (parked)

- The daily briefing is off for now: it is not shown on the site and not made in the daily run. It will come back later as an e-mail.
- The code is kept: `scripts/briefing.py`, `site/briefing.js` and `site/briefing.css`. To bring it back, set `BRIEFING: "true"` in the build step's env in `build.yml` and add the `#briefing` section, `briefing.css` and `briefing.js` to `site/index.html` again.
- Older briefings are archived in `data/state/briefings/`.

## Situatiebeeld (situation picture)

- `scripts/situation.py` runs every hour in **Build and deploy** (also in hours without new articles) and writes `site/data/situation.json`.
- Each conflict has a zone in `data/zones.json` (`[lon, lat]` rings; conflicts without a zone get a 300 km circle). Aircraft and fires inside a zone belong to that conflict; everything else is dropped.
- **Military aircraft:** [airplanes.live](https://airplanes.live/) `/v2/mil` (no key; adsb.lol and adsb.fi as fallbacks). Roles (tanker, AWACS, reconnaissance, drone, bomber, ...) come from [plane-alert-db](https://github.com/sdr-enthusiasts/plane-alert-db) (ODbL). Only aircraft with their transponder on are visible, so mostly NATO aircraft. Aircraft trails cover the last 6 hourly snapshots.
- **Fires:** [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov/) VIIRS, only when the repository secret `FIRMS_MAP_KEY` is set (free key: https://firms.modaps.eosdis.nasa.gov/api/map_key/). A fire is marked "new" when its spot (0.2° cell) burned on at most 2 of the previous 14 days, so recurring farm fires and gas flares don't drown out new ones. The first run with a key fetches 5 days to build that baseline.
- **Chokepoints:** [IMF PortWatch](https://portwatch.imf.org/) daily transit calls per vessel type (no key; ArcGIS `Daily_Chokepoints_Data`) for Hormuz, Bab el-Mandeb, Suez, Cape of Good Hope, Bosporus, Kerch, Taiwan, Luzon, Korea, Øresund and Malacca (`scripts/watch.py`). The last 7 days are compared with the same week last year; a change of 30% or more is flagged and becomes a trend signal. PortWatch publishes with a delay of a few days.
- **Airspace warnings:** the FAA page [Prohibitions, Restrictions and Notices](https://www.faa.gov/air_traffic/publications/us_restrictions/) (public domain): flight prohibitions (SFAR, KICZ NOTAMs) and advisories per country. EASA's conflict zone bulletins would be the European equivalent, but its site blocks automated requests.
- **Navigational warnings at sea:** NGA MSI broadcast warnings (missile launches, firing exercises, mines, threats) inside a conflict zone. The NGA service answered with a maintenance page when this was built; the layer fills itself once it is reachable again.
- Baselines (aircraft counts per hour, fire history per cell) and the trails are kept in `situation_state.json` on the `state` branch.
- On the site, clicking an aircraft or fire shows news with a place within 60 km (fires) or 250 km (aircraft) from the same hours, field posts and other news on the same conflict, and nearby aircraft or fires.

## Weapon systems

- Catalogue: `data/systems.json` (id, category, origin, aliases for matching news, which side uses it in which conflict).
- Cards: `data/systems_detail.json`, generated by `scripts/build_systems.py` from Wikipedia + Wikimedia Commons with Gemini (workflow **Update weapon system cards**, daily, 8 cards per run). Edit a card by hand and add `"locked": true` to stop it being regenerated. The cards for HIMARS, Patriot, S-400, SMART-L, ATACMS, Admiral Grigorovich, De Zeven Provinciën, Krasukha and UMPK were completed by hand from Wikipedia and are locked. In December 2026, 100 more systems were added with hand-written, locked cards (Wikipedia and manufacturer information): Thales radars (APAR, SMART-S, NS50/NS100, NS200, Sea Master 400, Ground Master 200/400, Squire, Sea Fire, Herakles), Goalkeeper, other radars and air defence, air-launched missiles (new category `air_launched`), and land, air, drone and naval systems from the company profiles. Their photos are fetched by the same workflow on the next run.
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
