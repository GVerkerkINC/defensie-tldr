"use strict";

const I18N = {
  nl: {
    tagline: "Defensienieuws in het kort: wapensystemen, radar, operaties en conflicten",
    highlights: "Hoogtepunten",
    conflicts: "Actuele conflicten",
    latest: "Laatste nieuws",
    search: "Zoeken…",
    all: "Alles",
    more: "Meer laden",
    updated: "Bijgewerkt",
    articles: (n) => `${n} artikel${n === 1 ? "" : "en"}`,
    latestLabel: "Laatste",
    showing: "Filter",
    clear: "wissen",
    empty: "Geen artikelen gevonden.",
    readAt: "Lees bij",
    origTitle: "Originele titel",
    lvl_war: "Oorlog",
    lvl_conflict: "Gewapend conflict",
    lvl_tension: "Spanning",
    disclaimer: "Samenvattingen en vertalingen worden automatisch gemaakt en kunnen fouten bevatten. Lees altijd de bron. De conflictbeschrijvingen zijn een korte achtergrond, geen volledige analyse.",
    sources: "Bronnen",
    github: "Broncode op GitHub",
    ago: (m) => m < 60 ? `${m} min geleden` : m < 1440 ? `${Math.round(m / 60)} uur geleden` : `${Math.round(m / 1440)} d geleden`,
    loadError: "Nieuws kon niet worden geladen.",
  },
  en: {
    tagline: "Defence news in brief: weapon systems, radar, operations and conflicts",
    highlights: "Highlights",
    conflicts: "Current conflicts",
    latest: "Latest news",
    search: "Search…",
    all: "All",
    more: "Load more",
    updated: "Updated",
    articles: (n) => `${n} article${n === 1 ? "" : "s"}`,
    latestLabel: "Latest",
    showing: "Filter",
    clear: "clear",
    empty: "No articles found.",
    readAt: "Read at",
    origTitle: "Original title",
    lvl_war: "War",
    lvl_conflict: "Armed conflict",
    lvl_tension: "Tension",
    disclaimer: "Summaries and translations are generated automatically and may contain errors. Always check the source. Conflict descriptions are short background, not a full analysis.",
    sources: "Sources",
    github: "Source code on GitHub",
    ago: (m) => m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`,
    loadError: "Could not load the news.",
  },
};

const COLORS = { war: "#e5534b", conflict: "#e0a030", tension: "#d4c43c" };
const PAGE = 24;

const state = {
  lang: localStorage.getItem("lang") || ((navigator.language || "nl").toLowerCase().startsWith("nl") ? "nl" : "en"),
  data: null,
  cat: "all",
  conflict: null,
  q: "",
  shown: PAGE,
};

let map, markers = {};

const $ = (s) => document.querySelector(s);
const t = (k, ...a) => { const v = I18N[state.lang][k]; return typeof v === "function" ? v(...a) : v; };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u) => /^https?:\/\//i.test(u || "") ? u : "#";
const ago = (iso) => t("ago", Math.max(1, Math.round((Date.now() - new Date(iso)) / 60000)));

function title(it) { return it[`title_${state.lang}`] || it.title_orig; }
function tldr(it) { return it[`tldr_${state.lang}`] || ""; }

function renderStatic() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll(".lang button").forEach((b) => b.classList.toggle("on", b.dataset.lang === state.lang));
  $("#search").placeholder = t("search");
  $("#more").textContent = t("more");
}

function renderUpdated() {
  const d = state.data;
  if (!d) return;
  const when = new Date(d.generated).toLocaleString(state.lang === "nl" ? "nl-NL" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
  $("#updated").textContent = `${t("updated")}: ${when}`;
  $("#sources").innerHTML = d.sources.map((s) => `<span class="${s.ok ? "" : "src-off"}">${esc(s.name)}</span>`).join(", ");
}

function renderHighlights() {
  const d = state.data;
  const byId = Object.fromEntries(d.items.map((it) => [it.id, it]));
  const hls = (d.digest?.highlights || []).filter((h) => byId[h.id]);
  $("#highlights-section").hidden = !hls.length;
  $("#highlights").innerHTML = hls.map((h) => {
    const it = byId[h.id];
    const why = h[state.lang] || tldr(it);
    return `<article class="hl">
      <div class="meta"><span>${esc(it.source)}</span><span>${ago(it.published)}</span></div>
      <a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${esc(title(it))}</a>
      ${why ? `<p class="why">${esc(why)}</p>` : ""}
    </article>`;
  }).join("");
}

function initMap() {
  if (typeof L === "undefined") { $("#map").hidden = true; return; }
  map = L.map("map", { worldCopyJump: true, zoomSnap: 0.5 }).setView([25, 30], 2);
  L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
    maxZoom: 8,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
  }).addTo(map);
}

function renderConflicts() {
  const d = state.data;
  const list = [...d.conflicts].sort((a, b) => b.count - a.count);
  $("#conflict-list").innerHTML = list.map((c) => `
    <div class="conf ${state.conflict === c.key ? "on" : ""}" data-key="${esc(c.key)}">
      <div class="conf-head">
        <span class="conf-name"><i class="dot ${esc(c.level)}"></i>${esc(c.name[state.lang])}</span>
        <span class="conf-count">${t("articles", c.count)}</span>
      </div>
      ${c.latest ? `<p class="latest"><b>${t("latestLabel")}:</b> ${esc(c.latest[state.lang])}</p>` : ""}
      <p>${esc(c.background[state.lang])}</p>
    </div>`).join("");
  document.querySelectorAll(".conf").forEach((el) => el.addEventListener("click", () => selectConflict(el.dataset.key, true)));

  if (!map) return;
  Object.values(markers).forEach((m) => m.remove());
  markers = {};
  for (const c of d.conflicts) {
    const m = L.circleMarker([c.lat, c.lon], {
      radius: 7 + Math.min(14, Math.sqrt(c.count) * 2.2),
      color: COLORS[c.level] || "#999", weight: 2, fillColor: COLORS[c.level] || "#999", fillOpacity: 0.45,
    }).addTo(map);
    m.bindPopup(`<b>${esc(c.name[state.lang])}</b><br>${esc(c.region[state.lang])} · ${t("articles", c.count)}` +
      (c.latest ? `<br><br>${esc(c.latest[state.lang])}` : ""));
    m.on("click", () => selectConflict(c.key, false));
    markers[c.key] = m;
  }
}

function selectConflict(key, fly) {
  state.conflict = state.conflict === key ? null : key;
  state.shown = PAGE;
  if (fly && map && state.conflict) {
    const c = state.data.conflicts.find((x) => x.key === key);
    map.flyTo([c.lat, c.lon], 4, { duration: 0.6 });
    markers[key]?.openPopup();
  }
  renderConflicts();
  renderNews();
  if (state.conflict) $("#filters").scrollIntoView({ behavior: "smooth", block: "start" });
}

function filtered() {
  const q = state.q.trim().toLowerCase();
  return state.data.items.filter((it) =>
    (state.cat === "all" || it.cats.includes(state.cat)) &&
    (!state.conflict || it.conflicts.includes(state.conflict)) &&
    (!q || [it.title_en, it.title_nl, it.title_orig, it.tldr_en, it.tldr_nl, it.source].join(" ").toLowerCase().includes(q)));
}

function renderFilters() {
  const d = state.data;
  const count = (k) => d.items.filter((it) => it.cats.includes(k)).length;
  const chips = [["all", t("all"), d.items.length], ...Object.entries(d.categories).map(([k, v]) => [k, v[state.lang], count(k)])];
  $("#filters").innerHTML = chips.map(([k, label, n]) =>
    `<button class="chip ${state.cat === k ? "on" : ""}" data-cat="${esc(k)}">${esc(label)}<small>${n}</small></button>`).join("");
  document.querySelectorAll(".chip").forEach((b) => b.addEventListener("click", () => {
    state.cat = b.dataset.cat; state.shown = PAGE; renderFilters(); renderNews();
  }));
}

function renderNews() {
  const d = state.data;
  const items = filtered();
  const af = $("#active-filter");
  if (state.conflict) {
    const c = d.conflicts.find((x) => x.key === state.conflict);
    af.hidden = false;
    af.innerHTML = `${t("showing")}: <b>${esc(c.name[state.lang])}</b> <button id="clear-conf">${t("clear")}</button>`;
    $("#clear-conf").addEventListener("click", () => selectConflict(state.conflict, false));
  } else af.hidden = true;

  const confName = Object.fromEntries(d.conflicts.map((c) => [c.key, c.name[state.lang]]));
  $("#news").innerHTML = items.length ? items.slice(0, state.shown).map((it) => {
    const translated = it.lang !== state.lang && it.ai;
    return `<article class="card">
      ${it.image ? `<img src="${esc(safeUrl(it.image))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}
      <div class="card-body">
        <div class="meta"><span>${esc(it.source)}</span><span>${ago(it.published)}</span></div>
        <h3><a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${esc(title(it))}</a></h3>
        ${tldr(it) ? `<p class="tldr">${esc(tldr(it))}</p>` : ""}
        ${translated ? `<span class="orig" title="${esc(it.title_orig)}">${t("origTitle")}: ${esc(it.title_orig)}</span>` : ""}
        <div class="tags">
          ${it.conflicts.map((k) => `<span class="tag conflict-tag" data-conf="${esc(k)}">${esc(confName[k] || k)}</span>`).join("")}
          ${it.cats.map((k) => `<span class="tag" data-cat="${esc(k)}">${esc(d.categories[k]?.[state.lang] || k)}</span>`).join("")}
        </div>
      </div>
    </article>`;
  }).join("") : `<p class="empty">${t("empty")}</p>`;
  $("#more").hidden = items.length <= state.shown;
  document.querySelectorAll(".tag[data-cat]").forEach((el) => el.addEventListener("click", () => {
    state.cat = el.dataset.cat; state.shown = PAGE; renderFilters(); renderNews();
  }));
  document.querySelectorAll(".tag[data-conf]").forEach((el) => el.addEventListener("click", () => selectConflict(el.dataset.conf, true)));
}

function renderAll() {
  renderStatic();
  if (!state.data) return;
  renderUpdated(); renderHighlights(); renderConflicts(); renderFilters(); renderNews();
}

document.querySelectorAll(".lang button").forEach((b) => b.addEventListener("click", () => {
  state.lang = b.dataset.lang; localStorage.setItem("lang", state.lang); renderAll();
}));
$("#search").addEventListener("input", (e) => { state.q = e.target.value; state.shown = PAGE; renderNews(); });
$("#more").addEventListener("click", () => { state.shown += PAGE; renderNews(); });

renderStatic();
initMap();
fetch("data/news.json", { cache: "no-cache" })
  .then((r) => r.json())
  .then((d) => { state.data = d; renderAll(); })
  .catch(() => { $("#news").innerHTML = `<p class="empty">${t("loadError")}</p>`; });
