"use strict";
/* Algemeen: the Conflict | Algemeen switch on the news map. In Algemeen the three columns show defence
   news per country instead of conflicts: left the most important news (official defence websites first,
   then the press), in the middle a bubble per country and pins on places named in articles (factories,
   bases), right an overview or the profile of the picked country (figures from the Landen tab, recent
   developments, procurements, exercises, weapon systems, comparison with another country).
   Data: data/general.json (scripts/general.py, hourly), data/world.geojson (country shapes) and
   data/countries.json (Landen tab). Uses the helpers and state from app.js and countries.js. */

Object.assign(I18N.nl, {
  mode_conflict: "Conflict", mode_general: "Algemeen",
  g_news_world: "Belangrijkste defensienieuws", g_news_country: (n) => `Defensienieuws · ${n}`,
  g_official: "Officiële bronnen", g_press: "Uit de pers", g_official_badge: "Officiële bron", g_none: "Nog geen nieuws voor dit land.",
  g_loading: "Algemeen defensienieuws laden…", g_nodata: "Het algemene defensienieuws wordt bij de volgende uurlijkse update voor het eerst opgehaald.",
  g_week: "Deze week", g_week_sub: (n, c) => `${n} berichten uit ${c} landen, laatste 7 dagen`,
  g_most: "Meeste nieuws", g_mostly: "Vooral", g_proc: "Aankopen en contracten", g_proc_all: "Alle aankopen", g_ex: "Oefeningen",
  g_ex_now: "Nu en binnenkort", g_pick: "Klik op een land op de kaart voor het landprofiel.",
  g_sources_ok: (a, b) => `${a} van ${b} officiële bronnen leverden nieuws.`,
  g_none_period: "Geen nieuws in deze periode. Kies een langere periode op de tijdbalk boven de kaart.",
  g_dev: "Recente ontwikkelingen", g_dev_ai: "AI-samenvatting van het nieuws van de laatste twee weken", g_dev_none: "Nog geen samenvatting; de belangrijkste berichten:",
  g_figures: "Kerncijfers", g_budget: "Defensie-uitgaven", g_gdp: "van het bbp", g_pers: "Militairen", g_imports: "Wapenimport (TIV, 5 jr)", g_exports: "Wapenexport (TIV, 5 jr)",
  g_news7: "Berichten (7 d)", g_sys: "Wapensystemen", g_sys_made: "Eigen productie", g_sys_used: "In gebruik", g_sys_ordered: "Besteld",
  g_conf: "Inzet en conflicten", g_view_conf: "Bekijk conflict →", g_sites: "Officiële websites", g_full: "Volledig landprofiel →",
  g_compare: "Vergelijk met", g_compare_pick: "Kies een land…", g_compare_off: "Sluiten",
  g_t_system: "Systeem", g_t_qty: "Aantal", g_t_status: "Status", g_t_date: "Datum", g_t_value: "Bedrag", g_t_buyer: "Land",
  g_st_announced: "aangekondigd", g_st_approved: "goedgekeurd", g_st_signed: "getekend", g_st_delivered: "geleverd",
  g_layers: "Lagen", g_l_bubbles: "Berichten per land", g_l_pins: "Plaatsen uit artikelen", g_l_places: "Industrie en bases", g_l_ex: "Oefeningen",
  g_leg_size: "grootte = aantal berichten in de gekozen periode", g_leg_pin: "plaats uit artikel", g_none_proc: "Geen aankopen gemeld in de laatste 30 dagen.",
  g_place_sys: "Wapensystemen van dit bedrijf", g_place_news: "In het nieuws", g_pop_sys: "Wapensystemen",
  g_kind_industry: "Industrie", g_kind_base: "Kazerne / basis", g_kind_naval: "Marinebasis", g_kind_air: "Vliegbasis", g_kind_hq: "Hoofdkwartier",
  g_articles: (n) => `${n} bericht${n === 1 ? "" : "en"}`, g_from: "Bron", g_esc: "Esc of nogmaals klikken = terug naar het overzicht",
  topic_procurement: "aankoop", topic_exercise: "oefening", topic_deployment: "inzet", topic_industry: "industrie",
  topic_policy: "beleid", topic_personnel: "personeel", topic_other: "overig",
});
Object.assign(I18N.en, {
  mode_conflict: "Conflict", mode_general: "General",
  g_news_world: "Top defence news", g_news_country: (n) => `Defence news · ${n}`,
  g_official: "Official sources", g_press: "From the press", g_official_badge: "Official source", g_none: "No news for this country yet.",
  g_loading: "Loading general defence news…", g_nodata: "General defence news is fetched for the first time at the next hourly update.",
  g_week: "This week", g_week_sub: (n, c) => `${n} articles from ${c} countries, last 7 days`,
  g_most: "Most news", g_mostly: "Mostly", g_proc: "Procurement and contracts", g_proc_all: "All procurement", g_ex: "Exercises",
  g_ex_now: "Now and coming up", g_pick: "Click a country on the map for its profile.",
  g_sources_ok: (a, b) => `${a} of ${b} official sources returned news.`,
  g_none_period: "No news in this period. Pick a longer period on the time bar above the map.",
  g_dev: "Recent developments", g_dev_ai: "AI summary of the news of the last two weeks", g_dev_none: "No summary yet; the main stories:",
  g_figures: "Key figures", g_budget: "Military expenditure", g_gdp: "of GDP", g_pers: "Armed forces", g_imports: "Arms imports (TIV, 5 yr)", g_exports: "Arms exports (TIV, 5 yr)",
  g_news7: "Articles (7 d)", g_sys: "Weapon systems", g_sys_made: "Own production", g_sys_used: "In service", g_sys_ordered: "Ordered",
  g_conf: "Operations and conflicts", g_view_conf: "View conflict →", g_sites: "Official websites", g_full: "Full country profile →",
  g_compare: "Compare with", g_compare_pick: "Pick a country…", g_compare_off: "Close",
  g_t_system: "System", g_t_qty: "Qty", g_t_status: "Status", g_t_date: "Date", g_t_value: "Value", g_t_buyer: "Country",
  g_st_announced: "announced", g_st_approved: "approved", g_st_signed: "signed", g_st_delivered: "delivered",
  g_layers: "Layers", g_l_bubbles: "Articles per country", g_l_pins: "Places in articles", g_l_places: "Industry and bases", g_l_ex: "Exercises",
  g_leg_size: "size = number of articles in the chosen period", g_leg_pin: "place in article", g_none_proc: "No procurement reported in the last 30 days.",
  g_place_sys: "Weapon systems from this company", g_place_news: "In the news", g_pop_sys: "Weapon systems",
  g_kind_industry: "Industry", g_kind_base: "Barracks / base", g_kind_naval: "Naval base", g_kind_air: "Air base", g_kind_hq: "Headquarters",
  g_articles: (n) => `${n} article${n === 1 ? "" : "s"}`, g_from: "Source", g_esc: "Esc or click again = back to the overview",
  topic_procurement: "procurement", topic_exercise: "exercise", topic_deployment: "deployment", topic_industry: "industry",
  topic_policy: "policy", topic_personnel: "personnel", topic_other: "other",
});

const TOPIC_COLORS = { procurement: "#d97706", exercise: "#059669", deployment: "#dc2626", industry: "#7c3aed", policy: "#2563eb", personnel: "#db2777", other: "#6b7280" };
const PLACE_ICON = { industry: "🏭", base: "🪖", naval: "⚓", air: "✈️", hq: "🏛️" };
const NATO_POS = [50.88, 4.42];

const GEN = {
  data: null, loading: null, world: null, worldLoading: null,
  layer: null, shapes: null, bubbles: null, pins: null, shapeOf: {}, compare: null, for: undefined,
  show: Object.assign({ bubbles: true, pins: true, places: false, ex: true }, JSON.parse(localStorage.getItem("genLayers") || "{}")),
};

async function genLoad(fresh) {
  if (!GEN.data || fresh) {
    if (!GEN.loading || fresh) GEN.loading = fetch(`data/general.json${fresh ? `?t=${Date.now()}` : ""}`, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const d = await GEN.loading;
    if (d || !GEN.data) GEN.data = d || { items: [], media: {}, counts: {}, procurements: [], exercises: [], developments: {}, sources: [], sites: {}, places: [], empty: true };
  }
  if (!GEN.world) {
    GEN.worldLoading = GEN.worldLoading || fetch("data/world.geojson").then((r) => (r.ok ? r.json() : null)).catch(() => null);
    GEN.world = (await GEN.worldLoading) || { features: [] };
  }
  if (typeof loadCountries === "function") await loadCountries();
  return GEN.data;
}

/* ------------------------------------------------------------ helpers */
const gName = (iso) => iso === "nato" ? (state.lang === "nl" ? "NAVO" : "NATO") : countryName(iso);
const gFlag = (iso) => iso === "nato" ? `<span class="g-nato" aria-hidden="true">✦</span>` : `<span class="fi fi-${esc(iso)}"></span>`;
const topicTag = (tp) => `<span class="g-topic" style="--c:${TOPIC_COLORS[tp] || TOPIC_COLORS.other}">${esc(t("topic_" + (tp || "other")))}</span>`;
const gTitle = (it) => it["title_" + state.lang] || it.title_orig;
const gTldr = (it) => it["tldr_" + state.lang] || "";
const daysAgoIso = (n) => new Date(Date.now() - n * 864e5).toISOString();

// Official articles and press articles about one country (or all), each with .topic and .official.
function genArticles(iso) {
  const D = GEN.data, out = [];
  for (const it of D.items || []) if (!iso || (it.countries || []).includes(iso)) out.push({ ...it, official: it.official !== false, g: true });
  // with a period longer than news.json covers, the time slider (reader.js) adds older days from the archive
  const news = typeof timeItems === "function" ? timeItems() : state.data?.items || [];
  for (const it of news) {
    const m = D.media?.[it.id] || (it.archived ? archMedia(it) : null);
    if (!m || (iso && !m.c.includes(iso))) continue;
    out.push({ ...it, countries: m.c, topic: m.t, place: m.p || null, official: it.stype === "official" });
  }
  // the same story from an official site and from the press: keep one, the official one
  const seen = new Set();
  return out.sort((a, b) => (b.official - a.official) || b.published.localeCompare(a.published)).filter((it) => {
    const k = (it.title_en || it.title_orig || "").toLowerCase().replace(/[\W_]/g, "").slice(0, 60);
    if (seen.has(k)) return false;
    seen.add(k); return true;
  });
}

// Countries and kind of an archived article, by the same rule as media_items() in scripts/general.py:
// war reporting stays in the Conflict view unless it is about buying, industry, exercises, policy or personnel.
function archMedia(it) {
  const c = it.countries || [], tp = it.topic || "other";
  if (!c.length || ((it.conflicts || []).length && (tp === "deployment" || tp === "other"))) return null;
  return { c, t: tp };
}

// In the period of the time slider above the map (reader.js); without the slider, everything
const genInTime = (it) => typeof inWindow !== "function" || inWindow(it.published);

// Articles per country in the period of the time slider, with the most common kind of news (like counts() in general.py)
function genCounts() {
  const out = {};
  for (const it of genArticles(null)) {
    if (!genInTime(it)) continue;
    for (const c of it.countries || []) {
      const v = (out[c] ||= { n: 0, kinds: {} });
      v.n++; v.kinds[it.topic || "other"] = (v.kinds[it.topic || "other"] || 0) + 1;
    }
  }
  for (const v of Object.values(out)) v.top = Object.entries(v.kinds).sort((a, b) => b[1] - a[1])[0][0];
  return out;
}

// Featured image; without one (or when it fails to load) a band in the colour of the kind of news,
// with the flag and name of the source, so every card in the column has the same shape.
function genMedia(it) {
  const iso = it.src_iso || (it.countries || [])[0];
  const ph = `<span class="g-ph">${iso ? gFlag(iso) : ""}<span>${esc(it.source || "")}</span></span>`;
  const img = it.image ? `<img src="${esc(safeUrl(it.image))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add('g-noimg');this.remove()">` : "";
  return `<div class="g-media${img ? "" : " g-noimg"}" style="--c:${TOPIC_COLORS[it.topic] || TOPIC_COLORS.other}">${ph}${img}</div>`;
}

function genCard(it) {
  const translated = it.lang && it.lang !== state.lang && it.ai;
  return `<article class="card g-card">
    ${genMedia(it)}
    <div class="card-body">
      <div class="meta"><span>${it.official ? `<span class="g-off">${esc(t("g_official_badge"))}</span> ` : ""}${esc(it.source)}${!it.g && typeof stypeBadge === "function" && !it.official ? stypeBadge(it) : ""}</span><span class="meta-r">${it.place && typeof locPlaceBtn === "function" ? locPlaceBtn(it.place, `data-g-pan="${it.place.lat},${it.place.lon}"`) : ""}${ago(it.published)}</span></div>
      <h3><a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${esc(gTitle(it))}</a></h3>
      ${gTldr(it) ? `<p class="tldr">${esc(gTldr(it))}</p>` : ""}
      ${translated ? `<span class="orig">${t("origTitle")}: ${esc(it.title_orig)}</span>` : ""}
      ${typeof readBtns === "function" ? readBtns(it) : ""}
      <div class="tags">
        ${topicTag(it.topic)}
        ${(it.countries || []).slice(0, 3).map((c) => `<a class="tag" href="#algemeen/${esc(c)}">${gFlag(c)} ${esc(gName(c))}</a>`).join("")}
        ${it.place ? `<span class="tag g-place-tag" data-g-pan="${it.place.lat},${it.place.lon}">📍 ${esc(it.place.name)}</span>` : ""}
        ${(it.systems || []).slice(0, 2).map((k) => `<a class="tag sys-tag" href="#systeem/${esc(k)}">${esc(sysName(k))}</a>`).join("")}
        ${(it.conflicts || []).slice(0, 1).map((k) => `<a class="tag conflict-tag" href="#c=${esc(k)}">${esc(state.data.conflicts.find((c) => c.key === k)?.name[state.lang] || k)}</a>`).join("")}
      </div>
    </div>
  </article>`;
}

/* --------------------------------------------------------- the page */
async function renderGeneralPage() {
  const iso = state.gcountry;
  if (typeof renderTimeBars === "function") { timeStop(false); renderTimeBars(); }
  $("#conf-heading").innerHTML = iso ? `${gFlag(iso)} ${esc(gName(iso))}` : esc(t("world"));
  $("#conf-reset").hidden = !iso;
  $("#news-col-title").textContent = iso ? t("g_news_country", gName(iso)) : t("g_news_world");
  ["#field-section", "#timeline", "#signals", "#briefing"].forEach((s) => { const el = $(s); if (el) el.hidden = true; });
  if (!GEN.data) { $("#conf-news").innerHTML = `<p class="muted">${t("g_loading")}</p>`; $("#panel").innerHTML = ""; }
  await genLoad();
  if (state.tab !== "news" || state.mode !== "general" || state.gcountry !== iso) return;
  genNews(); genPanel(); genMap(GEN.for !== iso); GEN.for = iso;
  // a period longer than news.json covers: older days from the archive (reader.js)
  if (typeof tLoadDays === "function") tLoadDays(() => timeApply(true));
  requestAnimationFrame(updateScrollHints);
  renderFilters(); renderNews();
}

function genNews() {
  const iso = state.gcountry, all = genArticles(iso), list = all.filter(genInTime);
  const off = list.filter((it) => it.official), press = list.filter((it) => !it.official);
  const box = $("#conf-news");
  if (typeof TIME !== "undefined") { TIME.count.news.list = list.length; TIME.count.news.map = null; renderTimeBars(); }
  if (!list.length) { box.innerHTML = `<p class="empty">${esc(GEN.data.empty ? t("g_nodata") : all.length ? t("g_none_period") : t("g_none"))}</p>`; return; }
  const lim = iso ? 40 : 25;
  box.innerHTML = (off.length ? `<h3 class="sub-h g-sub">${t("g_official")}</h3>` + off.slice(0, lim).map(genCard).join("") : "") +
    (press.length ? `<h3 class="sub-h g-sub">${t("g_press")}</h3>` + press.slice(0, lim).map(genCard).join("") : "");
  box.scrollTop = 0;
}

/* ------------------------------------------------------------ right panel */
function genPanel() {
  const iso = state.gcountry;
  $("#panel").innerHTML = iso ? genProfile(iso) : genOverview();
}

function procTable(rows, withCountry) {
  if (!rows.length) return `<p class="muted small">${t("g_none_proc")}</p>`;
  return `<table class="stats g-proc"><thead><tr>${withCountry ? `<th>${t("g_t_buyer")}</th>` : ""}<th>${t("g_t_system")}</th><th>${t("g_t_qty")}</th><th>${t("g_t_status")}</th><th>${t("g_t_date")}</th></tr></thead><tbody>
    ${rows.map((p) => `<tr>
      ${withCountry ? `<td><a href="#algemeen/${esc(p.buyer)}">${gFlag(p.buyer)}</a></td>` : ""}
      <td>${p.systems?.length ? `<a href="#systeem/${esc(p.systems[0])}">${esc(p.system)}</a>` : esc(p.system)}${p.value ? `<br><span class="muted small">${esc(p.value)}</span>` : ""}
        <br><a class="small" href="${esc(safeUrl(p.link))}" target="_blank" rel="noopener" title="${esc(p["title_" + state.lang] || "")}">${esc(p.source)} ↗</a></td>
      <td>${p.quantity ? num(p.quantity) : "–"}</td><td>${esc(t("g_st_" + p.status))}</td><td class="nowrap">${fmtDate(p.date)}</td></tr>`).join("")}
  </tbody></table>`;
}

function exList(rows) {
  return `<ul class="g-ex">${rows.map((e) => `<li><b>${esc(e.name)}</b>
    <span class="muted small">${e.start ? fmtDate(e.start) : ""}${e.end ? ` – ${fmtDate(e.end)}` : ""}${e.place ? ` · 📍 ${esc(e.place)}` : ""}</span>
    <span class="g-flags">${(e.countries || []).slice(0, 10).map((c) => `<a href="#algemeen/${esc(c)}" title="${esc(gName(c))}">${gFlag(c)}</a>`).join("")}</span>
    ${e.articles?.[0] ? `<br><a class="small" href="${esc(safeUrl(e.articles[0].link))}" target="_blank" rel="noopener">${esc(e.articles[0]["title_" + state.lang] || e.articles[0].source)}</a>` : ""}</li>`).join("")}</ul>`;
}

function currentExercises(iso) {
  const today = new Date().toISOString().slice(0, 10);
  return (GEN.data.exercises || []).filter((e) => (!iso || (e.countries || []).includes(iso)) && (e.end || e.seen || today) >= daysAgoIso(14).slice(0, 10))
    .sort((a, b) => (a.start || "9").localeCompare(b.start || "9"));
}

function genOverview() {
  const D = GEN.data, C = D.counts || {};
  const ranked = Object.entries(C).sort((a, b) => b[1].n - a[1].n);
  const total = ranked.reduce((s, [, v]) => s + v.n, 0);
  const srcs = D.sources || [], ok = srcs.filter((s) => s.ok).length;
  const ex = currentExercises(null).slice(0, 6);
  return `<div class="g-over">
    <h3>${t("g_week")}</h3>
    <p class="muted small">${t("g_week_sub", total, ranked.length)}</p>
    <h4>${t("g_most")}</h4>
    <ul class="rank">${ranked.slice(0, 10).map(([iso, v]) => `<li><a href="#algemeen/${esc(iso)}">${gFlag(iso)} ${esc(gName(iso))}</a>
      <span><span class="g-dot" style="background:${TOPIC_COLORS[v.top] || TOPIC_COLORS.other}" title="${esc(t("g_mostly"))}: ${esc(t("topic_" + v.top))}"></span>${v.n}</span></li>`).join("")}</ul>
    <h4>${t("g_proc")}</h4>
    ${procTable((D.procurements || []).slice(0, 8), true)}
    ${ex.length ? `<h4>${t("g_ex")}: ${t("g_ex_now")}</h4>${exList(ex)}` : ""}
    <p class="muted small">${t("g_pick")}</p>
    ${srcs.length ? `<p class="src">${t("g_sources_ok", ok, srcs.length)}</p>` : ""}
  </div>`;
}

const sum5 = (s) => (s || []).slice(-5).reduce((a, [, v]) => a + v, 0);
function figuresOf(iso) {
  const c = (CTY.data?.countries || []).find((x) => x.iso2 === iso) || {};
  return { c, m: last(c.milex), g: last(c.milex_gdp), p: last(c.personnel), imp: sum5(c.arms_imports), exp: sum5(c.arms_exports) };
}

function compareHtml(a, b) {
  const A = figuresOf(a), B = figuresOf(b), n = (iso) => GEN.data.counts?.[iso]?.n || 0;
  const pr = (iso) => (GEN.data.procurements || []).filter((p) => p.buyer === iso).length;
  const row = (label, fa, fb) => `<tr><td>${esc(label)}</td><td>${fa}</td><td>${fb}</td></tr>`;
  return `<table class="stats g-compare"><thead><tr><th></th><th>${gFlag(a)} ${esc(gName(a))}</th><th>${gFlag(b)} ${esc(gName(b))}</th></tr></thead><tbody>
    ${row(t("g_budget"), money(A.m?.[1]), money(B.m?.[1]))}
    ${row("% " + t("g_gdp"), A.g ? dec(A.g[1]) + "%" : "–", B.g ? dec(B.g[1]) + "%" : "–")}
    ${row(t("g_pers"), A.p ? num(A.p[1]) : "–", B.p ? num(B.p[1]) : "–")}
    ${row(t("g_imports"), A.imp ? num(Math.round(A.imp / 1e6)) + " mln" : "–", B.imp ? num(Math.round(B.imp / 1e6)) + " mln" : "–")}
    ${row(t("g_exports"), A.exp ? num(Math.round(A.exp / 1e6)) + " mln" : "–", B.exp ? num(Math.round(B.exp / 1e6)) + " mln" : "–")}
    ${row(t("g_news7"), n(a), n(b))}
    ${row(t("g_proc"), pr(a), pr(b))}
  </tbody></table>`;
}

function genProfile(iso) {
  const D = GEN.data, L = state.lang;
  const { c, m, g, p, imp, exp } = figuresOf(iso);
  const dev = D.developments?.[iso];
  const arts = genArticles(iso);
  const procs = (D.procurements || []).filter((x) => x.buyer === iso).slice(0, 10);
  const ex = currentExercises(iso).slice(0, 6);
  const sys = typeof systemsFor === "function" ? systemsFor(iso) : { made: [], used: [], ordered: [] };
  const confs = (typeof countryConflicts === "function" ? countryConflicts()[iso] : null) || [];
  const sites = D.sites?.[iso] || [];
  const others = (CTY.data?.countries || []).map((x) => x.iso2).filter((x) => x !== iso).sort((a, b) => gName(a).localeCompare(gName(b), L));
  return `<div class="g-prof">
    <div class="g-prof-head">
      ${(c.alliances || []).map((k) => `<a class="chip" href="#landen/a=${esc(k)}">${esc(allianceName(k))}</a>`).join("")}
      ${sites.map((s) => `<a class="g-site" href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">${esc(s.name)} ↗</a>`).join("")}
    </div>
    ${m || g || p ? `<div class="g-kv">
      ${m ? `<div><b>${money(m[1])}</b><small>${t("g_budget")} ${m[0]} (SIPRI)</small></div>` : ""}
      ${g ? `<div><b>${dec(g[1])}%</b><small>${t("g_gdp")} ${g[0]}</small></div>` : ""}
      ${p ? `<div><b>${num(p[1])}</b><small>${t("g_pers")} ${p[0]}</small></div>` : ""}
      ${imp ? `<div><b>${num(Math.round(imp / 1e6))} ${state.lang === "nl" ? "mln" : "m"}</b><small>${t("g_imports")}</small></div>` : ""}
    </div>
    ${c.milex?.length > 3 ? bars(c.milex.slice(-12), "#6fb37a", money) : ""}` : ""}
    <h3>${t("g_dev")}</h3>
    ${dev ? `<p>${esc(dev[L])}</p><p class="muted small">${t("g_dev_ai")} · ${fmtDate(dev.date)}</p>`
      : arts.length ? `<p class="muted small">${t("g_dev_none")}</p><ul class="art-list">${arts.slice(0, 3).map((it) => `<li><a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${esc(gTitle(it))}</a> <span class="muted small">${esc(it.source)}</span></li>`).join("")}</ul>`
      : `<p class="muted small">${t("g_none")}</p>`}
    <h3>${t("g_proc")}</h3>
    ${procTable(procs, false)}
    ${ex.length ? `<h3>${t("g_ex")}</h3>${exList(ex)}` : ""}
    ${sys.used.length || sys.made.length || sys.ordered.length ? `<h3>${t("g_sys")}</h3>
      ${sys.used.length ? `<h4 class="muted">${t("g_sys_used")}</h4>${sysChips(sys.used)}` : ""}
      ${sys.ordered.length ? `<h4 class="muted">${t("g_sys_ordered")}</h4>${sysChips(sys.ordered)}` : ""}
      ${sys.made.length ? `<h4 class="muted">${t("g_sys_made")}</h4>${sysChips(sys.made)}` : ""}` : ""}
    ${confs.length ? `<h3>${t("g_conf")}</h3><div class="chips-row">${confs.map((x) => `<a class="chip" href="#c=${esc(x.key)}"><i class="dot ${esc(x.level)}"></i>${esc(x.name[L])} · ${t("g_view_conf")}</a>`).join("")}</div>` : ""}
    ${iso !== "nato" ? `<h3>${t("g_compare")}</h3>
      <select id="g-compare" aria-label="${esc(t("g_compare"))}"><option value="">${esc(t("g_compare_pick"))}</option>
        ${others.map((x) => `<option value="${esc(x)}" ${GEN.compare === x ? "selected" : ""}>${esc(gName(x))}</option>`).join("")}</select>
      <div id="g-compare-box">${GEN.compare && GEN.compare !== iso ? compareHtml(iso, GEN.compare) : ""}</div>
      <p><a class="btn" href="#land/${esc(iso)}">${t("g_full")}</a></p>` : ""}
  </div>`;
}

/* ------------------------------------------------------------------ map */
function genClearMap() {
  if (GEN.layer) { GEN.layer.remove(); GEN.layer = null; GEN.shapes = null; GEN.pins = null; }
  if (typeof map !== "undefined" && map) map.off("zoomend", genZoomPins);
}

function genLayersBar() {
  const bar = $("#news-layers");
  const box = (k, label) => `<label><input type="checkbox" data-gen="${k}" ${GEN.show[k] ? "checked" : ""}> ${esc(label)}</label>`;
  bar.innerHTML = `<span>${t("g_layers")}:</span>${box("bubbles", t("g_l_bubbles"))}${box("pins", "📍 " + t("g_l_pins"))}${box("places", "🏭 " + t("g_l_places"))}${box("ex", "🎯 " + t("g_l_ex"))}`;
  bar.hidden = false;
  $(".col-map").classList.add("with-layers");
}

function genLegend() {
  $("#map-legend").innerHTML = Object.keys(TOPIC_COLORS).map((k) => `<span><i class="sw" style="background:${TOPIC_COLORS[k]};border-radius:50%"></i>${esc(t("topic_" + k))}</span>`).join("") +
    `<span class="muted">${esc(t("g_leg_size"))}</span><span>📍 ${esc(t("g_leg_pin"))}</span>`;
  $("#news-sit-legend").innerHTML = "";
}

function pinIcon(color, glyph, on) {
  const s = on ? 30 : 24;
  return L.divIcon({ className: "g-pin", iconSize: [s, s + 8], iconAnchor: [s / 2, s + 6],
    html: `<span class="g-pin-in ${on ? "on" : ""}" style="--c:${color};width:${s}px;height:${s}px"><i>${glyph}</i></span>` });
}

function genMap(fit) {
  if (typeof map === "undefined" || !map) return;
  const iso = state.gcountry, D = GEN.data;
  // conflict layers off
  Object.values(markers).forEach((m) => m.remove()); markers = {};
  if (overlay) { overlay.remove(); overlay = null; }
  if (typeof newsSituation === "function") { const keep = state.conflict; state.conflict = null; newsSituation(false); state.conflict = keep; }
  genClearMap();
  genLayersBar(); genLegend();
  map.invalidateSize();
  GEN.layer = L.layerGroup().addTo(map);
  GEN.shapeOf = {};
  const sel = iso;
  GEN.shapes = L.geoJSON(GEN.world, {
    style: (f) => f.properties.iso === sel
      ? { color: "#2f81f7", weight: 2.2, fillColor: "#2f81f7", fillOpacity: 0.28 }
      : { color: "#8a8f98", weight: 0.4, fillOpacity: 0, opacity: sel ? 0.25 : 0.35 },
    onEachFeature: (f, l) => {
      const c = f.properties.iso;
      GEN.shapeOf[c] = l;
      l.on("mouseover", () => { if (c !== state.gcountry) l.setStyle({ fillColor: "#2f81f7", fillOpacity: 0.12, weight: 1, opacity: 0.8 }); });
      l.on("mouseout", () => { if (c !== state.gcountry) GEN.shapes.resetStyle(l); });
      l.on("click", () => go(c === state.gcountry ? "#algemeen" : `#algemeen/${c}`));
      l.bindTooltip(() => `${esc(gName(c))}${GEN.counts?.[c] ? ` · ${t("g_articles", GEN.counts[c].n)}` : ""}`, { sticky: true });
    },
  }).addTo(GEN.layer);

  GEN.bubbles = L.layerGroup().addTo(GEN.layer);
  genDrawBubbles();
  GEN.pins = L.layerGroup().addTo(GEN.layer);
  genDrawPins();
  map.on("zoomend", genZoomPins);
  if (typeof companyMapHook === "function") companyMapHook();

  if (fit) {
    // after the layer bar has changed the map's height (an animated flight would be cut off by the resize)
    setTimeout(() => {
      if (state.mode !== "general" || state.gcountry !== sel) return;
      map.invalidateSize();
      if (sel && GEN.shapeOf[sel]) {
        const b = mainBounds(sel);
        // countries that cross the date line or have far-away islands: zoom on the label point instead
        if (b.getEast() - b.getWest() > 60) map.setView(labelPoint(sel), 3.5);
        else map.fitBounds(b, { padding: [24, 24], maxZoom: 7 });
      } else if (sel === "nato") map.setView(NATO_POS, 5);
      else map.setView([50, 12], 3.5);
      genDrawPins();
    }, 80);
  }
}

// A bubble per country: the number of articles in the period of the time slider, coloured by the most common kind
function genDrawBubbles() {
  if (!GEN.bubbles) return;
  GEN.bubbles.clearLayers();
  GEN.counts = genCounts();
  if (!GEN.show.bubbles) return;
  const sel = state.gcountry;
  for (const [c, v] of Object.entries(GEN.counts)) {
    if (c === sel) continue;
    const pos = c === "nato" ? NATO_POS : labelPoint(c);
    if (!pos) continue;
    const col = TOPIC_COLORS[v.top] || TOPIC_COLORS.other;
    const r = 8 + Math.min(16, Math.sqrt(v.n) * 2.6);
    L.marker(pos, { icon: L.divIcon({ className: "g-bubble", iconSize: [r * 2, r * 2], iconAnchor: [r, r],
      html: `<span style="--c:${col};width:${r * 2}px;height:${r * 2}px;opacity:${sel ? 0.55 : 0.92}">${v.n}</span>` }), zIndexOffset: 100 })
      .bindTooltip(`${esc(gName(c))} · ${t("g_articles", v.n)} · ${esc(t("g_mostly"))}: ${esc(t("topic_" + v.top))}`)
      .on("click", () => go(`#algemeen/${c}`)).addTo(GEN.bubbles);
  }
}

// The time slider moved (reader.js): list, bubbles and pins follow; ▶ Afspelen only redraws the map
function genTimeApply(full) {
  if (!GEN.data || !GEN.layer) return;
  if (full) genNews();
  genDrawBubbles(); genDrawPins();
}

// Bounds of a country's largest part (without overseas territories such as the Caribbean Netherlands)
function mainBounds(iso) {
  const f = (GEN.world.features || []).find((x) => x.properties.iso === iso);
  let best = null, area = -1;
  for (const poly of f.geometry.coordinates) {
    const xs = poly[0].map((p) => p[0]), ys = poly[0].map((p) => p[1]);
    const a = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
    if (a > area) { area = a; best = L.latLngBounds([Math.min(...ys), Math.min(...xs)], [Math.max(...ys), Math.max(...xs)]); }
  }
  return best;
}

function labelPoint(iso) {
  const f = (GEN.world.features || []).find((x) => x.properties.iso === iso);
  return f && (f.properties.lx || f.properties.ly) ? [f.properties.ly, f.properties.lx] : null;
}

function genZoomPins() { if (state.mode === "general" && !state.gcountry) genDrawPins(); }

// Pins: places named in articles (in the period of the time slider), exercises, and the fixed industry/bases layer.
// On the world view only from zoom level 5, so Europe does not fill up with overlapping pins.
// Catalogue systems as chips that open the system page (used in the map's cards)
function popSysChips(ids, label) {
  const S = state.systems?.systems || [];
  const list = ids.map((id) => S.find((s) => s.id === id)).filter(Boolean);
  if (!list.length) return "";
  return `<h4>${t(label)}</h4><div class="chips-row">${list.map((s) => `<a class="chip" href="#systeem/${esc(s.id)}">${flag(s.origin)}${esc(s.name)}</a>`).join("")}</div>`;
}
// Card of a fixed place (factory, base, headquarters): its systems and the latest articles about it
function placePopup(p) {
  const near = (a) => a && Math.abs(a.lat - p.lat) < 0.02 && Math.abs(a.lon - p.lon) < 0.02;
  const arts = (GEN.data.items || []).filter((it) => it.place && (it.place.name === p.name || near(it.place)))
    .sort((a, b) => b.published.localeCompare(a.published)).slice(0, 3);
  const own = p.systems || [];
  const named = [...new Set(arts.flatMap((it) => it.systems || []))].filter((id) => !own.includes(id));
  return `<div class="g-pop"><b>${PLACE_ICON[p.kind] || "•"} ${esc(p.name)}</b><br><span class="muted small">${esc(t("g_kind_" + p.kind))}</span>
    ${popSysChips(own, "g_place_sys")}${popSysChips(named, "g_pop_sys")}
    ${arts.length ? `<h4>${t("g_place_news")}</h4>${arts.map((it) => `<p><a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${esc(gTitle(it))}</a><br><span class="muted small">${esc(it.source)} · ${ago(it.published)}</span></p>`).join("")}` : ""}</div>`;
}

function genDrawPins() {
  if (!GEN.pins) return;
  GEN.pins.clearLayers();
  const iso = state.gcountry, D = GEN.data;
  if (!iso && map.getZoom() < 5) return;
  const box = iso && GEN.shapeOf[iso] ? mainBounds(iso).pad(0.05) : null;
  const inView = (p) => !iso || p.iso2 === iso || (box && box.contains([p.lat, p.lon]));
  if (GEN.show.places) {
    for (const p of D.places || []) {
      if (!inView(p)) continue;
      const mk = L.marker([p.lat, p.lon], { icon: pinIcon("#475569", PLACE_ICON[p.kind] || "•", false) })
        .bindTooltip(`${esc(p.name)} · ${esc(t("g_kind_" + p.kind))}`);
      // a factory with a company profile (company.js) fills the right panel; other places open a card
      (p.company && typeof companyPin === "function" ? companyPin(p, mk) : bindCard(mk, () => placePopup(p), { maxWidth: 320 })).addTo(GEN.pins);
    }
  }
  if (GEN.show.pins) {
    const byPlace = {};
    for (const it of genArticles(iso)) {
      if (!it.place || !genInTime(it)) continue;
      const k = `${it.place.lat.toFixed(2)},${it.place.lon.toFixed(2)}`;
      (byPlace[k] ||= { place: it.place, items: [] }).items.push(it);
    }
    for (const { place, items } of Object.values(byPlace)) {
      if (iso && !inView({ ...place, iso2: null })) continue;
      const col = TOPIC_COLORS[items[0].topic] || TOPIC_COLORS.other;
      const pin = bindCard(L.marker([place.lat, place.lon], { icon: pinIcon(col, items.length > 1 ? String(items.length) : "", false), zIndexOffset: 400 })
        .bindTooltip(`📍 ${esc(place.name)} · ${t("g_articles", items.length)}`), `<div class="g-pop"><b>📍 ${esc(place.name)}</b>${items.slice(0, 5).map((it) => `<p>${topicTag(it.topic)} <a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${esc(gTitle(it))}</a><br><span class="muted small">${esc(it.source)} · ${ago(it.published)}</span></p>`).join("")}${popSysChips([...new Set(items.flatMap((it) => it.systems || []))], "g_pop_sys")}${typeof companyLink === "function" ? companyLink(place) : ""}</div>`, { maxWidth: 320 })
        .addTo(GEN.pins);
      pin._gkey = `${place.lat.toFixed(2)},${place.lon.toFixed(2)}`;
    }
  }
  if (GEN.show.ex) {
    for (const e of currentExercises(iso)) {
      if (e.lat == null) continue;
      bindCard(L.marker([e.lat, e.lon], { icon: pinIcon(TOPIC_COLORS.exercise, "🎯", false), zIndexOffset: 300 })
        .bindTooltip(`🎯 ${esc(e.name)}${e.place ? ` · ${esc(e.place)}` : ""}`), `<div class="g-pop"><b>🎯 ${esc(e.name)}</b>${exList([e])}</div>`, { maxWidth: 320 }).addTo(GEN.pins);
    }
  }
}

/* -------------------------------------------------------------- hooks */
function genModeToggle() {
  document.querySelectorAll("#mode-toggle [data-mode]").forEach((a) => {
    a.classList.toggle("on", a.dataset.mode === state.mode);
    a.setAttribute("aria-pressed", String(a.dataset.mode === state.mode));
  });
}

{
  const base = renderNewsPage;
  renderNewsPage = function () {
    genModeToggle();
    if (state.mode === "general") { renderGeneralPage(); return; }
    if (GEN.layer) { genClearMap(); GEN.for = undefined; $("#news-layers").hidden = true; $(".col-map").classList.remove("with-layers"); }
    $("#news-col-title").textContent = t("conflict_news");
    ["#timeline", "#signals"].forEach((s) => { const el = $(s); if (el) el.hidden = false; });
    base();
    // the conflict view of the map flies back to the world when nothing is picked
  };
}

$("#news-layers").addEventListener("change", (e) => {
  const k = e.target.dataset.gen; if (!k) return;
  GEN.show[k] = e.target.checked;
  localStorage.setItem("genLayers", JSON.stringify(GEN.show));
  genMap(false);
});
$("#panel").addEventListener("change", (e) => {
  if (e.target.id !== "g-compare") return;
  GEN.compare = e.target.value || null;
  $("#g-compare-box").innerHTML = GEN.compare ? compareHtml(state.gcountry, GEN.compare) : "";
});
$("#conf-news").addEventListener("click", (e) => {
  const p = e.target.closest("[data-g-pan]"); if (!p || !map) return;
  const [lat, lon] = p.dataset.gPan.split(",").map(Number);
  e.preventDefault();
  if (!GEN.show.pins) { GEN.show.pins = true; genLayersBar(); }
  if (typeof closeSheet === "function") closeSheet();
  // on a phone the map is above the list: bring it into view under the header
  const mapEl = $("#map"), head = document.querySelector(".top")?.getBoundingClientRect().bottom || 0;
  const r = mapEl?.getBoundingClientRect();
  if (r && (r.top < head || r.bottom > window.innerHeight)) window.scrollTo({ top: Math.max(0, r.top + window.scrollY - head - 8), behavior: "smooth" });
  map.flyTo([lat, lon], Math.max(map.getZoom(), 7), { duration: 0.5 });
  // then open the card of the pin on that spot
  setTimeout(() => {
    genDrawPins();
    const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
    let hit = null;
    GEN.pins?.eachLayer((l) => { if (!hit && l._gkey === key) hit = l; });
    if (hit) hit.fire("click");
  }, 650);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.tab === "news" && state.mode === "general" && state.gcountry && !e.target.closest("input, select, textarea")) go("#algemeen");
});
// new general.json every 10 minutes while the Algemeen view is open
setInterval(async () => {
  if (document.hidden || state.tab !== "news" || state.mode !== "general" || !GEN.data) return;
  const before = GEN.data.generated;
  await genLoad(true);
  if (GEN.data.generated !== before) { genNews(); genPanel(); genMap(false); }
}, 600000);

// route() ran before this file was loaded: draw the switch (and the Algemeen view) now
if (state.data && state.tab === "news") renderNewsPage(); else genModeToggle();
