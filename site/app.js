"use strict";

/* ------------------------------------------------------------------ texts */
const I18N = {
  nl: {
    tagline: "Defensienieuws in het kort",
    tab_news: "Nieuws & conflicten",
    tab_systems: "Wapensystemen",
    world: "Wereldoverzicht",
    back_world: "← Terug naar wereldoverzicht",
    conflict_news: "Belangrijkste nieuws",
    highlights: "Hoogtepunten",
    conflicts: "Lopende conflicten",
    latest: "Alle nieuws",
    search: "Zoeken…",
    all: "Alles",
    more: "Meer laden",
    show_more: (n) => `Meer tonen (${n})`,
    show_less: "Minder tonen",
    related: "Gerelateerd (systemen in dit conflict)",
    read_more: "Lees meer",
    read_less: "Minder",
    read_at: "Lees het artikel bij",
    updated: "Bijgewerkt",
    articles: (n) => `${n} artikel${n === 1 ? "" : "en"}`,
    latestLabel: "Laatste",
    empty: "Geen artikelen gevonden.",
    pick_conflict: "Kies een conflict op de kaart of in de lijst hieronder.",
    world_summary: (w, c, t) => `${w} oorlogen, ${c} gewapende conflicten en ${t} spanningsgebieden worden gevolgd.`,
    most_news: "Meeste nieuws (14 dagen)",
    origTitle: "Originele titel",
    lvl_war: "Oorlog", lvl_conflict: "Gewapend conflict", lvl_tension: "Spanning",
    since: "Sinds",
    duration: (y, m) => y ? `${y} jaar${m ? ` en ${m} mnd` : ""}` : `${m} maanden`,
    vs: "tegen",
    liveuamap: "Bekijk op liveuamap",
    systems_in: "Wapensystemen in dit conflict →",
    territory: "Bezet gebied (Oekraïne)",
    of_ukraine: "van Oekraïne",
    h24: "24 uur", d7: "7 dagen", d30: "30 dagen",
    since_invasion: (km, base) => `+${km} km² sinds 24 feb 2022 (t.o.v. ~${base} km² bezet vóór de invasie)`,
    map_occupied: "Bezet", map_gained: "Door Rusland ingenomen (7 d)", map_lost: "Door Oekraïne heroverd (7 d)",
    map_events: "Gemelde aanvallen/gevechten (7 d)",
    losses_ru: "Russische verliezen (claim Oekraïense Generale Staf)",
    losses_note: "Claims van één partij; vermoedelijk te hoog. Oekraïense verliezen worden niet dagelijks gepubliceerd.",
    confirmed: "Visueel bevestigde Russische verliezen (WarSpotting)",
    gaza_cas: "Slachtoffers in Gaza (ministerie van Gezondheid Gaza)",
    gaza_note: "Bron valt onder het door Hamas bestuurde ministerie; geen onderscheid tussen strijders en burgers.",
    killed: "Doden", injured: "Gewonden", children: "Kinderen gedood", women: "Vrouwen gedood",
    no_stats: "Voor dit conflict zijn geen betrouwbare, dagelijks bijgewerkte verliescijfers vrij beschikbaar.",
    total: "Totaal", day: "+24 u", as_of: "Peildatum", source: "Bron",
    cat_personnel: "Manschappen", cat_tank: "Tanks", cat_apc: "Pantservoertuigen", cat_artillery: "Artillerie",
    cat_mrl: "Raketwerpers", cat_air_defence: "Luchtverdediging", cat_aircraft: "Vliegtuigen",
    cat_helicopter: "Helikopters", cat_drone: "Drones", cat_ship: "Schepen en boten", cat_submarine: "Onderzeeërs",
    cat_cruise_missile: "Kruisraketten", cat_vehicle: "Voertuigen en brandstoftanks",
    cat_ground_robot: "Onbemande grondvoertuigen", cat_special: "Speciaal materieel",
    systems_title: "Wapensystemen",
    systems_intro: "Systemen die in de gevolgde conflicten worden ingezet of vaak in het nieuws zijn. Klik op een systeem voor details.",
    all_conflicts: "Alle conflicten",
    used_by: "Ingezet door",
    no_systems: "Geen systemen gevonden.",
    back_systems: "← Alle wapensystemen",
    origin: "Herkomst", manufacturer: "Fabrikant", in_service: "In dienst",
    role: "Toepassing", specs: "Kerngegevens", subsystems: "Subsystemen",
    strengths: "Sterke punten", weaknesses: "Zwakke punten",
    operators: "Gebruikers", former: "Voormalige gebruikers",
    in_conflicts: "In conflicten", recent_news: "Recent nieuws",
    no_detail: "De uitgebreide systeemkaart wordt nog gemaakt.",
    photo: "Foto", card_source: "Bron: Wikipedia (CC BY-SA), samengevat met AI en kan fouten bevatten.",
    quantity_note: "Aantallen zijn zoals vermeld op Wikipedia, met peiljaar; vaak geschat of verouderd.",
    grp_sensors: "Sensoren", grp_weapons: "Bewapening", grp_protection: "Bescherming",
    grp_communications: "Communicatie", grp_propulsion: "Aandrijving", grp_other: "Overig",
    disclaimer: "Samenvattingen en vertalingen worden automatisch gemaakt en kunnen fouten bevatten. Lees altijd de bron. Cijfers komen van de genoemde bronnen en zijn niet onafhankelijk geverifieerd.",
    sources: "Nieuwsbronnen",
    github: "Broncode op GitHub",
    ago: (m) => m < 60 ? `${m} min geleden` : m < 1440 ? `${Math.round(m / 60)} uur geleden` : `${Math.round(m / 1440)} d geleden`,
    loadError: "Nieuws kon niet worden geladen.",
  },
  en: {
    tagline: "Defence news in brief",
    tab_news: "News & conflicts",
    tab_systems: "Weapon systems",
    world: "World overview",
    back_world: "← Back to world overview",
    conflict_news: "Top news",
    highlights: "Highlights",
    conflicts: "Ongoing conflicts",
    latest: "All news",
    search: "Search…",
    all: "All",
    more: "Load more",
    show_more: (n) => `Show more (${n})`,
    show_less: "Show less",
    related: "Related (systems in this conflict)",
    read_more: "Read more",
    read_less: "Less",
    read_at: "Read the article at",
    updated: "Updated",
    articles: (n) => `${n} article${n === 1 ? "" : "s"}`,
    latestLabel: "Latest",
    empty: "No articles found.",
    pick_conflict: "Pick a conflict on the map or in the list below.",
    world_summary: (w, c, t) => `Tracking ${w} wars, ${c} armed conflicts and ${t} areas of tension.`,
    most_news: "Most news (14 days)",
    origTitle: "Original title",
    lvl_war: "War", lvl_conflict: "Armed conflict", lvl_tension: "Tension",
    since: "Since",
    duration: (y, m) => y ? `${y} yr${m ? ` ${m} mo` : ""}` : `${m} months`,
    vs: "vs",
    liveuamap: "View on liveuamap",
    systems_in: "Weapon systems in this conflict →",
    territory: "Occupied territory (Ukraine)",
    of_ukraine: "of Ukraine",
    h24: "24 hours", d7: "7 days", d30: "30 days",
    since_invasion: (km, base) => `+${km} km² since 24 Feb 2022 (vs ~${base} km² occupied before the invasion)`,
    map_occupied: "Occupied", map_gained: "Taken by Russia (7 d)", map_lost: "Retaken by Ukraine (7 d)",
    map_events: "Reported strikes/fighting (7 d)",
    losses_ru: "Russian losses (claimed by Ukraine's General Staff)",
    losses_note: "One side's claims; likely too high. Ukrainian losses are not published daily.",
    confirmed: "Visually confirmed Russian losses (WarSpotting)",
    gaza_cas: "Casualties in Gaza (Gaza Ministry of Health)",
    gaza_note: "Source is the Hamas-run health ministry; no distinction between fighters and civilians.",
    killed: "Killed", injured: "Injured", children: "Children killed", women: "Women killed",
    no_stats: "No reliable, daily updated casualty figures are freely available for this conflict.",
    total: "Total", day: "+24 h", as_of: "As of", source: "Source",
    cat_personnel: "Personnel", cat_tank: "Tanks", cat_apc: "Armoured vehicles", cat_artillery: "Artillery",
    cat_mrl: "Rocket launchers", cat_air_defence: "Air defence", cat_aircraft: "Aircraft",
    cat_helicopter: "Helicopters", cat_drone: "Drones", cat_ship: "Ships and boats", cat_submarine: "Submarines",
    cat_cruise_missile: "Cruise missiles", cat_vehicle: "Vehicles and fuel tanks",
    cat_ground_robot: "Unmanned ground vehicles", cat_special: "Special equipment",
    systems_title: "Weapon systems",
    systems_intro: "Systems used in the tracked conflicts or often in the news. Click a system for details.",
    all_conflicts: "All conflicts",
    used_by: "Used by",
    no_systems: "No systems found.",
    back_systems: "← All weapon systems",
    origin: "Origin", manufacturer: "Manufacturer", in_service: "In service",
    role: "Role", specs: "Key data", subsystems: "Subsystems",
    strengths: "Strengths", weaknesses: "Weaknesses",
    operators: "Operators", former: "Former operators",
    in_conflicts: "In conflicts", recent_news: "Recent news",
    no_detail: "The full system card is still being prepared.",
    photo: "Photo", card_source: "Source: Wikipedia (CC BY-SA), summarised with AI and may contain errors.",
    quantity_note: "Quantities as stated on Wikipedia, with reference year; often estimated or dated.",
    grp_sensors: "Sensors", grp_weapons: "Weapons", grp_protection: "Protection",
    grp_communications: "Communications", grp_propulsion: "Propulsion", grp_other: "Other",
    disclaimer: "Summaries and translations are generated automatically and may contain errors. Always check the source. Figures come from the named sources and are not independently verified.",
    sources: "News sources",
    github: "Source code on GitHub",
    ago: (m) => m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`,
    loadError: "Could not load the news.",
  },
};

const COLORS = { war: "#e5534b", conflict: "#e0a030", tension: "#d4c43c" };
const PAGE = 24;

const state = {
  lang: localStorage.getItem("lang") || ((navigator.language || "nl").toLowerCase().startsWith("nl") ? "nl" : "en"),
  data: null, systems: null,
  tab: "news", conflict: null, system: null, sysConflict: null,
  cat: "all", q: "", sysQ: "", shown: PAGE, confMore: false,
};

let map, markers = {}, overlay = null, territoryGeo = null;

/* ---------------------------------------------------------------- helpers */
const $ = (s) => document.querySelector(s);
const t = (k, ...a) => { const v = I18N[state.lang][k]; return typeof v === "function" ? v(...a) : (v ?? k); };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u) => /^https?:\/\//i.test(u || "") ? u : "#";
const ago = (iso) => t("ago", Math.max(1, Math.round((Date.now() - new Date(iso)) / 60000)));
const L10 = () => (state.lang === "nl" ? "nl-NL" : "en-GB");
const num = (n) => n == null ? "–" : Number(n).toLocaleString(L10());
const signed = (n) => n == null ? "–" : (n > 0 ? "+" : n < 0 ? "−" : "±") + Math.abs(n).toLocaleString(L10());
const fmtDate = (iso) => new Date(iso + (iso.length === 10 ? "T12:00:00Z" : "")).toLocaleDateString(L10(), { day: "numeric", month: "short", year: "numeric" });
const title = (it) => it[`title_${state.lang}`] || it.title_orig;
const tldr = (it) => it[`tldr_${state.lang}`] || "";
const byId = () => Object.fromEntries(state.data.items.map((it) => [it.id, it]));
let regionNames = null;
const countryName = (iso) => {
  try {
    if (!regionNames || regionNames._lang !== state.lang) { regionNames = new Intl.DisplayNames([state.lang], { type: "region" }); regionNames._lang = state.lang; }
    return regionNames.of(iso.toUpperCase());
  } catch { return iso.toUpperCase(); }
};
const flag = (iso, label) => `<span class="flag" tabindex="0" data-tip="${esc(label || countryName(iso))}"><span class="fi fi-${esc(iso)}"></span></span>`;

/* ---------------------------------------------------------------- routing */
function readHash() {
  const h = decodeURIComponent(location.hash.replace(/^#/, ""));
  state.tab = "news"; state.conflict = null; state.system = null; state.sysConflict = null;
  if (h.startsWith("systeem/")) { state.tab = "systems"; state.system = h.slice(8); }
  else if (h.startsWith("systemen")) { state.tab = "systems"; const m = h.match(/c=([\w-]+)/); state.sysConflict = m ? m[1] : null; }
  else { const m = h.match(/^c=([\w-]+)/); state.conflict = m ? m[1] : null; }
}
function go(hash) { if (location.hash !== hash) location.hash = hash; else route(); }

function route() {
  readHash();
  $("#view-news").hidden = state.tab !== "news";
  $("#view-systems").hidden = state.tab !== "systems";
  document.querySelectorAll(".tabs a").forEach((a) => a.classList.toggle("on", a.dataset.tab === state.tab));
  state.confMore = false;
  if (!state.data) return;
  if (state.tab === "news") { renderNewsPage(); setTimeout(() => map && map.invalidateSize(), 50); }
  else renderSystemsPage();
  window.scrollTo({ top: 0 });
}

/* -------------------------------------------------------------- statics */
function renderStatic() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll(".lang button").forEach((b) => b.classList.toggle("on", b.dataset.lang === state.lang));
  $("#search").placeholder = t("search");
  $("#sys-search").placeholder = t("search");
  $("#more").textContent = t("more");
  $("#conf-reset").textContent = t("back_world");
  if (state.data) {
    const when = new Date(state.data.generated).toLocaleString(L10(), { dateStyle: "medium", timeStyle: "short" });
    $("#updated").textContent = `${t("updated")}: ${when}`;
    $("#sources").innerHTML = state.data.sources.map((s) => `<span class="${s.ok ? "" : "src-off"}">${esc(s.name)}</span>`).join(", ");
  }
}

/* ------------------------------------------------------------ news cards */
function card(it, opts = {}) {
  const d = state.data;
  const confName = Object.fromEntries(d.conflicts.map((c) => [c.key, c.name[state.lang]]));
  const translated = it.lang !== state.lang && it.ai;
  return `<article class="card ${opts.compact ? "compact" : ""}">
    ${it.image && !opts.noImage ? `<img src="${esc(safeUrl(it.image))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}
    <div class="card-body">
      <div class="meta"><span>${esc(it.source)}</span><span>${ago(it.published)}</span></div>
      <h3><a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${esc(title(it))}</a></h3>
      ${tldr(it) ? `<p class="tldr">${esc(tldr(it))}</p>` : ""}
      ${translated ? `<span class="orig">${t("origTitle")}: ${esc(it.title_orig)}</span>` : ""}
      <div class="tags">
        ${it.conflicts.map((k) => `<a class="tag conflict-tag" href="#c=${esc(k)}">${esc(confName[k] || k)}</a>`).join("")}
        ${(it.systems || []).slice(0, 3).map((k) => `<a class="tag sys-tag" href="#systeem/${esc(k)}">${esc(sysName(k))}</a>`).join("")}
        ${it.cats.slice(0, 3).map((k) => `<span class="tag" data-cat="${esc(k)}">${esc(d.categories[k]?.[state.lang] || k)}</span>`).join("")}
      </div>
    </div>
  </article>`;
}
function sysName(id) { return state.systems?.systems.find((s) => s.id === id)?.name || id; }

/* ------------------------------------------------------------- news page */
function renderNewsPage() {
  const c = currentConflict();
  $("#conf-heading").innerHTML = c ? `<i class="dot ${esc(c.level)}"></i>${esc(c.name[state.lang])}` : esc(t("world"));
  $("#conf-reset").hidden = !c;
  renderConflictNews(); renderPanel(); renderMap(); renderConflictList(); renderHighlights(); renderFilters(); renderNews();
}
const currentConflict = () => state.data.conflicts.find((c) => c.key === state.conflict) || null;

function rankedFor(key) {
  const hl = new Set((state.data.digest?.highlights || []).map((h) => h.id));
  return state.data.items
    .filter((it) => !key || it.conflicts.includes(key))
    .map((it) => ({ it, score: (hl.has(it.id) ? 30 : 0) + (it.ai ? 2 : 0) + (it.image ? 1 : 0) - (Date.now() - new Date(it.published)) / 3.6e6 / 6 }))
    .sort((a, b) => b.score - a.score).map((x) => x.it);
}

function renderConflictNews() {
  const key = state.conflict;
  const ranked = rankedFor(key);
  const top = ranked.slice(0, 2);
  $("#conf-news").innerHTML = top.length ? top.map((it) => card(it)).join("") : `<p class="empty">${t("empty")}</p>`;
  const rest = ranked.slice(2).sort((a, b) => b.published.localeCompare(a.published));
  let related = [];
  if (key && state.systems) {
    const sysIds = new Set(state.systems.systems.filter((s) => s.conflicts.includes(key)).map((s) => s.id));
    related = state.data.items.filter((it) => !it.conflicts.includes(key) && (it.systems || []).some((s) => sysIds.has(s))).slice(0, 8);
  }
  const n = rest.length + related.length;
  const btn = $("#conf-more");
  btn.hidden = !n;
  btn.textContent = state.confMore ? t("show_less") : t("show_more", n);
  btn.onclick = () => { state.confMore = !state.confMore; renderConflictNews(); };
  const list = $("#conf-more-list");
  list.hidden = !state.confMore;
  list.innerHTML = state.confMore ? rest.map((it) => card(it, { compact: true, noImage: true })).join("") +
    (related.length ? `<h3 class="sub-h">${t("related")}</h3>` + related.map((it) => card(it, { compact: true, noImage: true })).join("") : "") : "";
}

function renderPanel() {
  const c = currentConflict();
  const d = state.data;
  if (!c) {
    const lv = (l) => d.conflicts.filter((x) => x.level === l).length;
    const top = [...d.conflicts].sort((a, b) => b.count - a.count).slice(0, 6);
    $("#panel").innerHTML = `
      <p>${t("pick_conflict")}</p>
      <p class="muted">${t("world_summary", lv("war"), lv("conflict"), lv("tension"))}</p>
      <h3>${t("most_news")}</h3>
      <ul class="rank">${top.map((x) => `<li><a href="#c=${esc(x.key)}"><i class="dot ${esc(x.level)}"></i>${esc(x.name[state.lang])}</a><span>${x.count}</span></li>`).join("")}</ul>`;
    return;
  }
  const start = c.start ? new Date(c.start + "T12:00:00Z") : null;
  let dur = "";
  if (start) { const months = Math.max(0, Math.floor((Date.now() - start) / (30.44 * 864e5))); dur = t("duration", Math.floor(months / 12), months % 12); }
  const side = (list) => (list || []).map((p) => `<li>${p.flag ? flag(p.flag, p.name[state.lang]) : `<span class="grp-icon ${p.kind === "org" ? "org" : ""}" aria-hidden="true"></span>`}<span>${esc(p.name[state.lang])}</span></li>`).join("");
  $("#panel").innerHTML = `
    <div class="facts">
      <div><span class="k">${t("since")}</span><span class="v">${start ? fmtDate(c.start) : "–"}${dur ? ` <span class="muted">(${dur})</span>` : ""}</span></div>
      ${c.start_label ? `<div class="muted small">${esc(c.start_label[state.lang])}</div>` : ""}
    </div>
    <div class="sides">
      <ul>${side(c.sides?.[0])}</ul>
      <span class="vs">${t("vs")}</span>
      <ul>${side(c.sides?.[1])}</ul>
    </div>
    ${c.latest ? `<p class="latest"><b>${t("latestLabel")}:</b> ${esc(c.latest[state.lang])}</p>` : ""}
    <p class="muted">${esc(c.background[state.lang])}</p>
    ${statsHtml(c.key)}
    <div class="panel-links">
      ${c.liveuamap ? `<a class="btn" href="${esc(safeUrl(c.liveuamap))}" target="_blank" rel="noopener">${t("liveuamap")}</a>` : ""}
      <a class="btn" href="#systemen/c=${esc(c.key)}">${t("systems_in")}</a>
    </div>`;
}

function srcLine(block) {
  if (!block) return "";
  return `<p class="src">${t("as_of")}: ${fmtDate(block.date)} · ${t("source")}: ${(block.sources || []).map((s) => `<a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join(", ")}</p>`;
}

function sparkline(series) {
  if (!series || series.length < 2) return "";
  const W = 300, H = 60, ys = series.map((s) => s[1]);
  const lo = Math.min(...ys), hi = Math.max(...ys), span = hi - lo || 1;
  const pts = series.map((s, i) => `${(i / (series.length - 1) * W).toFixed(1)},${(H - 4 - (s[1] - lo) / span * (H - 8)).toFixed(1)}`).join(" ");
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="trend"><polyline points="${pts}" fill="none" stroke="#e5534b" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>
    <div class="spark-axis"><span>${fmtDate(series[0][0])}</span><span>${num(lo)}–${num(hi)} km²</span><span>${fmtDate(series.at(-1)[0])}</span></div>`;
}

function statsHtml(key) {
  const s = state.data.stats || {};
  if (key === "ukraine") {
    const ter = s.ukraine?.territory, los = s.ukraine?.losses;
    let h = "";
    if (ter) {
      const ch = (k) => { const c = ter.changes?.[k]; return c ? `<div class="chg ${c.km2 > 0 ? "up" : c.km2 < 0 ? "down" : ""}"><span class="k">${t(k === "d1" ? "h24" : k)}</span><span class="v">${signed(c.km2)} km²</span><span class="p">${c.pct > 0 ? "+" : ""}${c.pct.toLocaleString(L10(), { maximumFractionDigits: 2 })}%</span></div>` : ""; };
      h += `<div class="stat-block">
        <h3>${t("territory")}</h3>
        <div class="big">${num(ter.km2)} km² <span class="muted">· ${ter.pct_of_ukraine.toLocaleString(L10())}% ${t("of_ukraine")}</span></div>
        <div class="chgs">${ch("d1")}${ch("d7")}${ch("d30")}</div>
        <p class="small">${t("since_invasion", num(ter.since_invasion_km2), num(ter.pre_invasion_km2))}</p>
        ${sparkline(ter.series)}
        ${srcLine(ter)}
      </div>`;
    }
    if (los) {
      h += `<div class="stat-block">
        <h3>${t("losses_ru")}</h3>
        <table class="stats"><thead><tr><th></th><th>${t("total")}</th><th>${t("day")}</th></tr></thead><tbody>
        ${los.categories.map((c) => `<tr><td>${esc(t("cat_" + c.key))}</td><td>${num(c.total)}</td><td>${c.d24 ? "+" + num(c.d24) : "–"}</td></tr>`).join("")}
        </tbody></table>
        <p class="small muted">${t("losses_note")}</p>
        ${los.confirmed ? `<h4>${t("confirmed")}</h4><table class="stats"><tbody>${los.confirmed.map((c) => `<tr><td>${esc(c.type)}</td><td>${num(c.total)}</td><td>${c.d24 ? "+" + num(c.d24) : "–"}</td></tr>`).join("")}</tbody></table>` : ""}
        ${srcLine(los)}
      </div>`;
    }
    return h;
  }
  if (key === "gaza" && s.gaza?.casualties) {
    const g = s.gaza.casualties;
    const row = (k, v, d) => v == null ? "" : `<tr><td>${t(k)}</td><td>${num(v)}</td><td>${d ? "+" + num(d) : "–"}</td></tr>`;
    return `<div class="stat-block"><h3>${t("gaza_cas")}</h3>
      <table class="stats"><thead><tr><th></th><th>${t("total")}</th><th>${t("day")}</th></tr></thead><tbody>
      ${row("killed", g.killed, g.d24)}${row("injured", g.injured)}${row("children", g.children)}${row("women", g.women)}
      </tbody></table><p class="small muted">${t("gaza_note")}</p>${srcLine(g)}</div>`;
  }
  return `<p class="small muted">${t("no_stats")}</p>`;
}

/* ------------------------------------------------------------------- map */
function initMap() {
  if (typeof L === "undefined") { $("#map").hidden = true; return; }
  map = L.map("map", { worldCopyJump: true, zoomSnap: 0.5 }).setView([28, 25], 2);
  // OpenStreetMap's own tiles: free, no key, attribution required. Darkened with CSS (.dark-tiles).
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 10, className: "dark-tiles",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
}

async function renderMap() {
  if (!map) return;
  const d = state.data, sel = state.conflict;
  Object.values(markers).forEach((m) => m.remove());
  markers = {};
  if (overlay) { overlay.remove(); overlay = null; }
  for (const c of d.conflicts) {
    const on = c.key === sel;
    const m = L.circleMarker([c.lat, c.lon], {
      radius: 7 + Math.min(14, Math.sqrt(c.count) * 2.2),
      color: COLORS[c.level] || "#999", weight: on ? 3 : 2, fillColor: COLORS[c.level] || "#999",
      fillOpacity: sel && !on ? 0.15 : 0.45, opacity: sel && !on ? 0.4 : 1,
    }).addTo(map);
    m.bindTooltip(`${esc(c.name[state.lang])} · ${t("articles", c.count)}`);
    m.on("click", () => go(`#c=${c.key}`));
    markers[c.key] = m;
  }
  const legend = [];
  if (!sel) { map.flyTo([28, 25], 2, { duration: 0.5 }); $("#map-legend").innerHTML = ""; return; }
  const c = currentConflict();
  overlay = L.layerGroup().addTo(map);
  if (sel === "ukraine" && d.stats?.ukraine?.territory?.has_layer) {
    try {
      territoryGeo = territoryGeo || await (await fetch("data/ukraine_territory.geojson", { cache: "no-cache" })).json();
      const styles = { occupied: { color: "#e5534b", weight: 1, fillOpacity: 0.22 }, gained: { color: "#ff2d2d", weight: 1, fillOpacity: 0.8 }, lost: { color: "#4fa3ff", weight: 1, fillOpacity: 0.8 } };
      L.geoJSON(territoryGeo, { style: (f) => styles[f.properties.kind] || styles.occupied,
        onEachFeature: (f, l) => f.properties.km2 && l.bindTooltip(`${t(f.properties.kind === "gained" ? "map_gained" : "map_lost")}: ${num(f.properties.km2)} km²`) }).addTo(overlay);
      legend.push(`<span><i class="sw" style="background:rgba(229,83,75,.35)"></i>${t("map_occupied")}</span>`,
        `<span><i class="sw" style="background:#ff2d2d"></i>${t("map_gained")}</span>`,
        `<span><i class="sw" style="background:#4fa3ff"></i>${t("map_lost")}</span>`);
    } catch { /* layer is optional */ }
  }
  const weekAgo = Date.now() - 7 * 864e5;
  const ids = byId();
  let ev = 0;
  for (const it of d.items) {
    if (!it.conflicts.includes(sel) || new Date(it.published) < weekAgo) continue;
    for (const p of it.places || []) {
      if (p.type === "other") continue;
      ev++;
      L.circleMarker([p.lat, p.lon], { radius: 4, color: "#ffb347", weight: 1, fillColor: "#ffb347", fillOpacity: 0.9 })
        .bindPopup(`<b>${esc(p.name)}</b><br><a href="${esc(safeUrl(ids[it.id].link))}" target="_blank" rel="noopener">${esc(title(it))}</a>`)
        .addTo(overlay);
    }
  }
  if (ev) legend.push(`<span><i class="sw round" style="background:#ffb347"></i>${t("map_events")}</span>`);
  $("#map-legend").innerHTML = legend.join("");
  map.flyTo([c.lat, c.lon], sel === "ukraine" ? 5.5 : 5, { duration: 0.6 });
}

/* ------------------------------------------------------- conflict list */
function renderConflictList() {
  const list = [...state.data.conflicts].sort((a, b) => b.count - a.count);
  $("#conflict-list").innerHTML = list.map((c) => `
    <a class="conf ${state.conflict === c.key ? "on" : ""}" href="#c=${esc(c.key)}">
      <div class="conf-head">
        <span class="conf-name"><i class="dot ${esc(c.level)}"></i>${esc(c.name[state.lang])}</span>
        <span class="conf-count">${t("articles", c.count)}</span>
      </div>
      <div class="conf-flags">${(c.sides || []).flat().filter((p) => p.flag).map((p) => `<span class="fi fi-${esc(p.flag)}" title="${esc(p.name[state.lang])}"></span>`).join("")}</div>
      ${c.latest ? `<p class="latest">${esc(c.latest[state.lang])}</p>` : `<p>${esc(c.background[state.lang])}</p>`}
    </a>`).join("");
}

/* ----------------------------------------------------------- highlights */
function renderHighlights() {
  const ids = byId();
  const hls = (state.data.digest?.highlights || []).filter((h) => ids[h.id]);
  $("#highlights-section").hidden = !hls.length;
  $("#highlights").innerHTML = hls.map((h, i) => {
    const it = ids[h.id];
    const why = h[state.lang] || tldr(it);
    const more = h[`more_${state.lang}`];
    return `<article class="hl">
      <div class="meta"><span>${esc(it.source)}</span><span>${ago(it.published)}</span></div>
      <a class="hl-title" href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${esc(title(it))}</a>
      ${why ? `<p class="why">${esc(why)}</p>` : ""}
      <div class="hl-more" id="hl-more-${i}" hidden>
        ${more ? `<p>${esc(more)}</p>` : ""}
        <p><a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${t("read_at")} ${esc(it.source)} ↗</a></p>
      </div>
      <button class="link-btn" data-hl="${i}">${t("read_more")}</button>
    </article>`;
  }).join("");
  document.querySelectorAll("[data-hl]").forEach((b) => b.addEventListener("click", () => {
    const box = $(`#hl-more-${b.dataset.hl}`); box.hidden = !box.hidden; b.textContent = box.hidden ? t("read_more") : t("read_less");
  }));
}

/* ------------------------------------------------------------ all news */
function filtered() {
  const q = state.q.trim().toLowerCase();
  return state.data.items.filter((it) =>
    (state.cat === "all" || it.cats.includes(state.cat)) &&
    (!q || [it.title_en, it.title_nl, it.title_orig, it.tldr_en, it.tldr_nl, it.source].join(" ").toLowerCase().includes(q)));
}
function renderFilters() {
  const d = state.data;
  const count = (k) => d.items.filter((it) => it.cats.includes(k)).length;
  const chips = [["all", t("all"), d.items.length], ...Object.entries(d.categories).map(([k, v]) => [k, v[state.lang], count(k)])];
  $("#filters").innerHTML = chips.map(([k, label, n]) =>
    `<button class="chip ${state.cat === k ? "on" : ""}" data-cat="${esc(k)}">${esc(label)}<small>${n}</small></button>`).join("");
}
function renderNews() {
  const items = filtered();
  $("#news").innerHTML = items.length ? items.slice(0, state.shown).map((it) => card(it)).join("") : `<p class="empty">${t("empty")}</p>`;
  $("#more").hidden = items.length <= state.shown;
}

/* --------------------------------------------------------- systems page */
const SILHOUETTE = { land: "M6 30h52l-4-8H44l-4-6H22l-2 6H10z M14 34a4 4 0 1 0 0.1 0M30 34a4 4 0 1 0 0.1 0M46 34a4 4 0 1 0 0.1 0", airdef: "M10 36h44v-6H10z M18 30l10-16 4 2-8 14z M36 30l8-14 4 2-6 12z", air: "M4 26l24-4 6-12h4l-2 12 20 2v4l-20 2 2 12h-4l-6-12-24-4z", unmanned: "M8 24h48v4H8z M26 20h12v12H26z M4 22h8v8H4z M52 22h8v8h-8z", naval: "M4 30h56l-8 8H12z M20 30v-8h14v8 M34 30v-12h4v12", missiles: "M8 30l40-8 8 4-8 4-40 8z M10 28l-4-6 6 2z M10 36l-4 6 6-2z" };
function sysGroupOf(sub) { for (const [g, v] of Object.entries(state.systems.groups)) if (v.subs[sub]) return g; return "land"; }
function placeholder(s) {
  return `<svg class="sil" viewBox="0 0 64 48" aria-hidden="true"><path d="${SILHOUETTE[sysGroupOf(s.sub)]}" fill="currentColor"/></svg>`;
}
function sideFlags(s, key) {
  const isos = key ? (s.used_in[key] || []) : [...new Set(Object.values(s.used_in).flat())];
  return isos.map((iso) => flag(iso)).join("");
}

function renderSystemsPage() {
  if (!state.systems) return;
  if (state.system) return renderSystemDetail();
  $("#sys-list-view").hidden = false; $("#sys-detail").hidden = true;
  const d = state.data, S = state.systems;
  const confWith = d.conflicts.filter((c) => S.systems.some((s) => s.conflicts.includes(c.key)));
  $("#sys-conflicts").innerHTML = [`<a class="chip ${!state.sysConflict ? "on" : ""}" href="#systemen">${t("all_conflicts")}</a>`,
    ...confWith.map((c) => `<a class="chip ${state.sysConflict === c.key ? "on" : ""}" href="#systemen/c=${esc(c.key)}">${esc(c.name[state.lang])}<small>${S.systems.filter((s) => s.conflicts.includes(c.key)).length}</small></a>`)].join("");
  const q = state.sysQ.trim().toLowerCase();
  const list = S.systems.filter((s) => (!state.sysConflict || s.conflicts.includes(state.sysConflict)) &&
    (!q || (s.name + " " + (s.detail?.type_en || "") + " " + (s.detail?.type_nl || "")).toLowerCase().includes(q)));
  let html = "";
  for (const [g, gv] of Object.entries(S.groups)) {
    const inG = list.filter((s) => gv.subs[s.sub]);
    if (!inG.length) continue;
    html += `<section class="sys-group"><h2>${esc(gv[state.lang])}</h2>`;
    for (const [sub, sv] of Object.entries(gv.subs)) {
      const inS = inG.filter((s) => s.sub === sub);
      if (!inS.length) continue;
      html += `<h3 class="sub-h">${esc(sv[state.lang])}</h3><div class="sys-grid">` + inS.map((s) => `
        <a class="sys-tile" href="#systeem/${esc(s.id)}">
          <div class="sys-img">${s.detail?.image?.thumb ? `<img src="${esc(safeUrl(s.detail.image.thumb))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : placeholder(s)}</div>
          <div class="sys-body">
            <div class="sys-name">${flag(s.origin)}<span>${esc(s.name)}</span></div>
            ${s.detail ? `<div class="muted small">${esc(s.detail["type_" + state.lang] || "")}</div>` : ""}
            ${Object.keys(s.used_in).length ? `<div class="sys-users"><span class="muted small">${t("used_by")}</span> ${sideFlags(s, state.sysConflict)}</div>` : ""}
            ${s.articles.length ? `<div class="muted small">${t("articles", s.articles.length)}</div>` : ""}
          </div>
        </a>`).join("") + `</div>`;
    }
    html += `</section>`;
  }
  $("#sys-groups").innerHTML = html || `<p class="empty">${t("no_systems")}</p>`;
}

function renderSystemDetail() {
  const s = state.systems.systems.find((x) => x.id === state.system);
  $("#sys-list-view").hidden = true; $("#sys-detail").hidden = false;
  if (!s) { $("#sys-detail").innerHTML = `<a class="link-btn" href="#systemen">${t("back_systems")}</a><p class="empty">${t("no_systems")}</p>`; return; }
  const L = state.lang, D = s.detail;
  const confs = state.data.conflicts.filter((c) => s.conflicts.includes(c.key));
  const ids = byId();
  const arts = s.articles.map((id) => ids[id]).filter(Boolean);
  const img = D?.image;
  const ops = (D?.operators || []);
  const opHtml = (list) => `<div class="ops">${list.map((o) => `<div class="op">${flag(o.iso2, countryName(o.iso2))}<span class="op-q">${o.quantity ? esc(o.quantity) : "?"}${o.year ? ` <span class="muted">(${esc(o.year)})</span>` : ""}</span></div>`).join("")}</div>`;
  const groups = {};
  (D?.subsystems || []).forEach((x) => (groups[x.group] = groups[x.group] || []).push(x));
  $("#sys-detail").innerHTML = `
    <a class="link-btn" href="${state.sysConflict ? `#systemen/c=${esc(state.sysConflict)}` : "#systemen"}">${t("back_systems")}</a>
    <div class="sys-detail">
      <div class="sys-left">
        <div class="sys-photo">${img?.thumb ? `<img src="${esc(safeUrl(img.thumb))}" alt="${esc(s.name)}" referrerpolicy="no-referrer">` : placeholder(s)}</div>
        ${img ? `<p class="credit">${t("photo")}: ${esc(img.artist || "Wikimedia Commons")} · ${img.license_url ? `<a href="${esc(safeUrl(img.license_url))}" target="_blank" rel="noopener">${esc(img.license)}</a>` : esc(img.license)} · <a href="${esc(safeUrl(img.page))}" target="_blank" rel="noopener">Wikimedia Commons</a></p>` : ""}
        ${D?.specs?.length ? `<h3>${t("specs")}</h3><table class="stats specs"><tbody>${D.specs.map((x) => `<tr><td>${esc(x["label_" + L])}</td><td>${esc(x.value)}</td></tr>`).join("")}</tbody></table>` : ""}
      </div>
      <div class="sys-right">
        <h1>${esc(s.name)}</h1>
        <div class="facts-row">
          <span><span class="k">${t("origin")}</span> ${flag(s.origin)} ${esc(countryName(s.origin))}</span>
          ${D?.manufacturer ? `<span><span class="k">${t("manufacturer")}</span> ${esc(D.manufacturer)}</span>` : ""}
          ${D?.in_service ? `<span><span class="k">${t("in_service")}</span> ${esc(D.in_service)}</span>` : ""}
        </div>
        ${D ? `
          <p class="muted">${esc(D["type_" + L] || "")}</p>
          <h3>${t("role")}</h3><p>${esc(D["role_" + L])}</p>
          ${Object.keys(groups).length ? `<h3>${t("subsystems")}</h3><div class="subs">${Object.entries(groups).map(([g, xs]) => `<div class="sub-grp"><h4>${t("grp_" + g)}</h4><ul>${xs.map((x) => `<li><b>${esc(x.name)}</b> ${esc(x["desc_" + L] || "")}</li>`).join("")}</ul></div>`).join("")}</div>` : ""}
          <div class="sw-cols">
            <div><h3 class="good">${t("strengths")}</h3><ul>${(D["strengths_" + L] || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
            <div><h3 class="bad">${t("weaknesses")}</h3><ul>${(D["weaknesses_" + L] || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
          </div>
          ${ops.length ? `<h3>${t("operators")}</h3>${opHtml(ops.filter((o) => o.status !== "former"))}
            ${ops.some((o) => o.status === "former") ? `<h4 class="muted">${t("former")}</h4>${opHtml(ops.filter((o) => o.status === "former"))}` : ""}
            <p class="small muted">${t("quantity_note")}</p>` : ""}
          <p class="small muted">${t("card_source")} <a href="${esc(safeUrl(D.wiki_url))}" target="_blank" rel="noopener">Wikipedia ↗</a></p>
        ` : `<p class="muted">${t("no_detail")}</p>`}
        ${confs.length ? `<h3>${t("in_conflicts")}</h3><div class="chips-row">${confs.map((c) => `<a class="chip" href="#c=${esc(c.key)}"><i class="dot ${esc(c.level)}"></i>${esc(c.name[L])} ${(s.used_in[c.key] || []).map((iso) => flag(iso)).join("")}</a>`).join("")}</div>` : ""}
        ${arts.length ? `<h3>${t("recent_news")}</h3><ul class="art-list">${arts.slice(0, 6).map((it) => `<li><a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${esc(title(it))}</a> <span class="muted small">${esc(it.source)} · ${ago(it.published)}</span></li>`).join("")}</ul>` : ""}
      </div>
    </div>`;
}

/* --------------------------------------------------------------- events */
document.querySelectorAll(".lang button").forEach((b) => b.addEventListener("click", () => {
  state.lang = b.dataset.lang; localStorage.setItem("lang", state.lang); renderStatic(); route();
}));
$("#conf-reset").addEventListener("click", () => go("#"));
$("#search").addEventListener("input", (e) => { state.q = e.target.value; state.shown = PAGE; renderNews(); });
$("#sys-search").addEventListener("input", (e) => { state.sysQ = e.target.value; renderSystemsPage(); });
$("#more").addEventListener("click", () => { state.shown += PAGE; renderNews(); });
$("#filters").addEventListener("click", (e) => { const b = e.target.closest("[data-cat]"); if (b) { state.cat = b.dataset.cat; state.shown = PAGE; renderFilters(); renderNews(); } });
$("#news").addEventListener("click", (e) => { const b = e.target.closest(".tag[data-cat]"); if (b) { state.cat = b.dataset.cat; state.shown = PAGE; renderFilters(); renderNews(); } });
window.addEventListener("hashchange", route);

renderStatic();
initMap();
Promise.all([
  fetch("data/news.json", { cache: "no-cache" }).then((r) => r.json()),
  fetch("data/systems.json", { cache: "no-cache" }).then((r) => r.json()).catch(() => null),
]).then(([d, s]) => { state.data = d; state.systems = s; renderStatic(); route(); })
  .catch(() => { $("#conf-news").innerHTML = `<p class="empty">${t("loadError")}</p>`; });
