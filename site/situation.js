"use strict";
/* Situatiebeeld: military aircraft and fires per conflict zone (data/situation.json, hourly).
   Uses the helpers and state from app.js ($, t, esc, state, go, ...). */

const SIT = { data: null, watch: null, loading: null,
  show: Object.assign({ posts: true, air: true, fires: true, ships: true, warn: true, key: false }, JSON.parse(localStorage.getItem("sitLayers") || "{}")) };
/* The situation layers are drawn on two maps: the Situatiebeeld tab and the news map (after a conflict is picked).
   Each map is a "view"; V is the view being drawn. Only one tab is visible at a time. */
const SV = {
  sit: { id: "sit", map: null, zoneLayer: null, itemLayer: null, sel: null, list: [], conf: () => state.sitConflict, panel: () => $("#sit-panel"), legend: () => $("#sit-legend"), scroller: () => $("#sit-panel") },
  news: { id: "news", map: null, zoneLayer: null, itemLayer: null, sel: null, list: [], conf: () => state.conflict, panel: () => $("#news-sit-panel"), legend: () => $("#news-sit-legend"), scroller: () => $("#panel") },
};
let V = SV.sit;
const SIT_PALETTE = ["#e5534b", "#4fa3ff", "#e0a030", "#b07cff", "#2ec4b6", "#ff5fa2", "#9ccc65", "#ffd54f", "#8d6e63",
  "#26c6da", "#f06292", "#7986cb", "#aed581", "#ff8a65", "#4db6ac", "#ba68c8", "#90a4ae", "#dce775"];
const ROLE_COLORS = { tanker: "#4fa3ff", awacs: "#b07cff", isr: "#2ec4b6", drone: "#ff5fa2", bomber: "#ff3b30",
  fighter: "#e0a030", helicopter: "#9ccc65", transport: "#c9d1d9", other: "#8b98a6" };
const KEY_ROLES = ["tanker", "awacs", "isr", "drone", "bomber"];
const FIRE_NEW = "#ff3b30", FIRE_OLD = "#ffa64d";

/* Zeestraten en waarschuwingen (data/watch.json): ship transits per chokepoint (IMF PortWatch),
   airspace prohibitions and advisories (FAA) and military navigational warnings (NGA). */
const W_I18N = {
  nl: {
    ships: "Zeestraten", warn: "Waarschuwingen", chokepoints: "Scheepvaart door zeestraten", warnings: "Luchtruim- en zeewaarschuwingen",
    per_day: (n) => `${n} schepen/dag`, vs_ly: (x) => `${x} t.o.v. vorig jaar`, vs_prev: (x) => `${x} t.o.v. de 4 weken ervoor`,
    drop: "Sterke daling", rise: "Sterke stijging", normal: "Normaal",
    cp_title: "Zeestraat", cp_now: "Laatste 7 dagen", cp_ly: "Zelfde week vorig jaar", cp_prev: "4 weken ervoor", cp_tanker: "Tankers (7 dagen)",
    cp_upto: "Gegevens t/m", cp_chart: "Schepen per dag (lijn), vorig jaar (stippel), laatste 120 dagen",
    cp_note: "Telling van passages op basis van AIS (satelliet en kust). Schepen met hun AIS uit tellen niet mee. IMF PortWatch publiceert met enkele dagen vertraging.",
    cp_link: "Bekijk op IMF PortWatch ↗",
    air_prohib: "Vliegverbod (VS)", air_adv: "Waarschuwing luchtruim (VS)",
    air_note: "Verboden en waarschuwingen van de Amerikaanse luchtvaartautoriteit FAA voor Amerikaanse maatschappijen. Europese maatschappijen volgen meestal vergelijkbare EASA-adviezen.",
    air_docs: "Documenten", air_newest: (y) => `Nieuwste NOTAM uit ${y}`, faa_link: "Overzicht op faa.gov ↗",
    nav: { launch: "Raket- of lanceerwaarschuwing", firing: "Schietoefening", mines: "Mijnen", threat: "Dreiging voor scheepvaart", exercise: "Militaire activiteit op zee" },
    nav_note: "Officiële navigatiewaarschuwing (NGA). Gebied en tijden staan in de tekst.", nav_issued: "Uitgegeven", nav_by: "Afgegeven door",
    none_warn: "Geen actieve waarschuwingen in dit gebied.", none_ships: "Geen zeestraat in dit gebied.",
    fail_ships: "Scheepvaartcijfers konden niet worden bijgewerkt; je ziet de laatst bekende cijfers.",
    fail_air: "Luchtruimwaarschuwingen konden niet worden bijgewerkt.",
    fail_nav: "Navigatiewaarschuwingen van de NGA zijn op dit moment niet bereikbaar.",
    leg_drop: "zeestraat: veel minder schepen", leg_rise: "zeestraat: veel meer schepen", leg_cp: "zeestraat: normaal",
    leg_prohib: "vliegverbod", leg_adv: "luchtruimwaarschuwing", leg_nav: "waarschuwing op zee",
  },
  en: {
    ships: "Chokepoints", warn: "Warnings", chokepoints: "Shipping through chokepoints", warnings: "Airspace and sea warnings",
    per_day: (n) => `${n} ships/day`, vs_ly: (x) => `${x} vs. last year`, vs_prev: (x) => `${x} vs. the 4 weeks before`,
    drop: "Sharp drop", rise: "Sharp rise", normal: "Normal",
    cp_title: "Chokepoint", cp_now: "Last 7 days", cp_ly: "Same week last year", cp_prev: "4 weeks before", cp_tanker: "Tankers (7 days)",
    cp_upto: "Data up to", cp_chart: "Ships per day (line), last year (dotted), last 120 days",
    cp_note: "Count of transits based on AIS (satellite and coastal). Ships with their AIS off are not counted. IMF PortWatch publishes with a few days' delay.",
    cp_link: "View on IMF PortWatch ↗",
    air_prohib: "Flight prohibition (US)", air_adv: "Airspace warning (US)",
    air_note: "Prohibitions and advisories from the US Federal Aviation Administration for US operators. European airlines usually follow similar EASA advice.",
    air_docs: "Documents", air_newest: (y) => `Newest NOTAM from ${y}`, faa_link: "Overview on faa.gov ↗",
    nav: { launch: "Missile or launch warning", firing: "Firing exercise", mines: "Mines", threat: "Threat to shipping", exercise: "Military activity at sea" },
    nav_note: "Official navigational warning (NGA). Area and times are in the text.", nav_issued: "Issued", nav_by: "Issued by",
    none_warn: "No active warnings in this area.", none_ships: "No chokepoint in this area.",
    fail_ships: "Shipping figures could not be updated; showing the last known figures.",
    fail_air: "Airspace warnings could not be updated.",
    fail_nav: "NGA navigational warnings are not reachable right now.",
    leg_drop: "chokepoint: far fewer ships", leg_rise: "chokepoint: far more ships", leg_cp: "chokepoint: normal",
    leg_prohib: "flight prohibition", leg_adv: "airspace warning", leg_nav: "warning at sea",
  },
};
const wt = (k, ...a) => { const v = W_I18N[state.lang][k]; return typeof v === "function" ? v(...a) : v; };
const CP_COLORS = { drop: "#e5534b", rise: "#4fa3ff", normal: "#8b98a6" };
const pct = (x) => (x == null ? "–" : `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.round(Math.abs(x) * 100)}%`);
const wName = (o) => o.name?.[state.lang] || o.name?.en || "";
function cpChange(cp) {
  return cp.change_ly != null ? wt("vs_ly", pct(cp.change_ly)) : cp.change_prev != null ? wt("vs_prev", pct(cp.change_prev)) : "";
}
function sitChokepoints() {
  const sel = V.conf();
  return (SIT.watch?.chokepoints || []).filter((c) => (!sel || c.conflict === sel) && (!SIT.show.key || c.flag));
}
function sitAirspace() {
  const sel = V.conf();
  return (SIT.watch?.airspace || []).filter((a) => (!sel || a.conflict === sel) && (!SIT.show.key || a.level === "prohibition"));
}
function sitNav() {
  const sel = V.conf();
  return (SIT.watch?.navwarnings || []).filter((w) => !sel || w.conflict === sel);
}

const sitKeys = () => Object.keys(SIT.data?.zones || {});
const sitColor = (key) => SIT_PALETTE[Math.max(0, sitKeys().indexOf(key)) % SIT_PALETTE.length];
const sitConf = (key) => state.data.conflicts.find((c) => c.key === key);
const sitName = (key) => sitConf(key)?.name?.[state.lang] || key;
const km = (lat1, lon1, lat2, lon2) => {
  const r = Math.PI / 180, a = Math.sin((lat2 - lat1) * r / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin((lon2 - lon1) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
};
const sitTime = (iso) => new Date(iso).toLocaleString(L10(), { weekday: "short", hour: "2-digit", minute: "2-digit" });
const ringLL = (ring) => ring.map(([lon, lat]) => [lat, lon]);

function sitAircraft() {
  const sel = V.conf();
  return (SIT.data.aircraft || []).filter((p) => (!sel || p.conflicts.includes(sel)) && (!SIT.show.key || p.key));
}
function sitFires() {
  const sel = V.conf();
  return (SIT.data.fires || []).filter((f) => (!sel || f.conflict === sel) && (!SIT.show.key || f.unusual));
}

// situation.json and watch.json are only fetched once a situation map is shown
function sitLoad() {
  const get = (f) => fetch(f, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return (SIT.loading = SIT.loading || Promise.all([get("data/situation.json"), get("data/watch.json")]).then(([d, w]) => {
    SIT.data = d || { empty: true, zones: {}, aircraft: [], fires: [], activity: {}, sources: {} };
    SIT.watch = w || {};
  }));
}

async function renderSituation() {
  await sitLoad();
  if (state.tab !== "situation") return;
  V = SV.sit;
  if (state.sitConflict && !SIT.data.zones[state.sitConflict]) state.sitConflict = null;
  V.sel = null;
  initSitMap();
  renderSitControls();
  renderTimeBars(); tLoadDays(() => timeApply(false));
  renderSitStatus();
  renderSitMap(true);
  renderSitPanel();
  setTimeout(() => { V.map && V.map.invalidateSize(); requestAnimationFrame(updateScrollHints); }, 60);
}

/* ------------------------------------------------------------ controls */
function renderSitControls() {
  const D = SIT.data, sel = V.conf();
  $("#sit-updated").textContent = D.generated ? `${t("sit_snapshot")}: ${new Date(D.generated).toLocaleString(L10(), { dateStyle: "medium", timeStyle: "short" })}` : "";
  const score = (k) => (D.aircraft || []).filter((p) => p.conflicts.includes(k)).length + (D.fires || []).filter((f) => f.conflict === k).length;
  const keys = sitKeys().filter((k) => sitConf(k)).sort((a, b) => score(b) - score(a));
  $("#sit-conflicts").innerHTML = `<a class="chip ${sel ? "" : "on"}" href="#situatie">${t("sit_all")}</a>` +
    keys.map((k) => `<a class="chip ${sel === k ? "on" : ""}" href="#situatie?c=${esc(k)}"><i class="sit-sw" style="background:${sitColor(k)}"></i>${esc(sitName(k))} <small>${score(k)}</small></a>`).join("");
  $("#sit-layers").innerHTML = layersHtml();
}

function layersHtml() {
  const D = SIT.data, firesOk = D.sources?.fires?.ok;
  const box = (id, on, label, disabled) => `<label class="${disabled ? "off" : ""}"><input type="checkbox" data-sit="${id}" ${on && !disabled ? "checked" : ""} ${disabled ? "disabled" : ""}> ${label}</label>`;
  return `<span>${t("sit_layers")}:</span>` + box("posts", SIT.show.posts, `📍 ${pt("layer")}`) + box("air", SIT.show.air, `✈ ${t("sit_aircraft")}`) +
    box("fires", SIT.show.fires, `🔥 ${t("sit_fires")}`, !firesOk) +
    box("ships", SIT.show.ships, `⚓ ${wt("ships")}`, !(SIT.watch?.chokepoints || []).length) +
    box("warn", SIT.show.warn, `⛔ ${wt("warn")}`, !(SIT.watch?.airspace || []).length && !(SIT.watch?.navwarnings || []).length) +
    box("key", SIT.show.key, `⚠ ${t("sit_only_key")}`);
}

function renderSitStatus() {
  const S = SIT.data.sources || {}, msgs = [];
  if (SIT.data.empty) msgs.push(t("sit_nodata"));
  else {
    if (!S.aircraft?.ok) msgs.push(t("sit_air_failed"));
    if (!S.fires?.ok) msgs.push(S.fires?.reason === "no_key" ? t("sit_fires_off") : t("sit_fires_failed"));
  }
  const W = SIT.watch?.sources || {};
  if (W.chokepoints && !W.chokepoints.ok) msgs.push(wt("fail_ships"));
  if (W.airspace && !W.airspace.ok) msgs.push(wt("fail_air"));
  if (W.navwarnings && !W.navwarnings.ok) msgs.push(wt("fail_nav"));
  $("#sit-status").innerHTML = msgs.map((m) => `<p>${esc(m)}</p>`).join("");
}

/* ----------------------------------------------------------------- map */
function initSitMap() {
  if (V.map || typeof L === "undefined") return;
  V.map = L.map("sit-map", { worldCopyJump: true, zoomSnap: 0.5 }).setView([30, 30], 2);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 12, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(V.map);
  addThemeToggle(V.map);
  applyMapTheme();
  V.zoneLayer = L.layerGroup().addTo(V.map);
  V.itemLayer = L.layerGroup().addTo(V.map);
  V.map.on("popupclose", stopVideos);
}
const stopVideos = (e) => e.popup.getElement()?.querySelectorAll("video").forEach((v) => { v.pause(); v._hls?.destroy(); });

/* ------------------------------------------- situation on the news map (after a conflict is picked) */
// Draws the layers of the picked conflict on the news map. Returns true when the map was fitted to the zone.
async function newsSituation(fit) {
  const v = SV.news, key = state.conflict;
  if (typeof map === "undefined" || !map) return false;
  if (!v.map) {
    v.map = map;
    v.zoneLayer = L.layerGroup().addTo(map);
    v.itemLayer = L.layerGroup().addTo(map);
    map.on("popupclose", stopVideos);
    // the layer bar above the map can take one or two lines: keep Leaflet's size in step
    if (window.ResizeObserver) new ResizeObserver(() => map.invalidateSize()).observe($("#map"));
  }
  const bar = $("#news-layers");
  const clear = () => { v.zoneLayer.clearLayers(); v.itemLayer.clearLayers(); v.postLayer?.clearLayers(); TIME.count.news.map = null; bar.hidden = true; $("#news-sit-legend").innerHTML = ""; $(".col-map").classList.remove("with-layers"); };
  if (!key) { clear(); v.for = null; return false; }
  await sitLoad();
  if (state.tab !== "news" || state.conflict !== key) return false;
  if (!SIT.data.zones?.[key]) { clear(); renderNewsSitPanel(); return false; }
  if (v.for !== key) { v.sel = null; v.for = key; }
  V = v;
  bar.innerHTML = layersHtml();
  bar.hidden = false;
  $(".col-map").classList.add("with-layers");
  map.invalidateSize();
  renderSitMap(fit);
  renderNewsSitPanel();
  return true;
}

// The "Situatie" tab of the news panel. Called by renderPanel (app.js) after it rebuilt the panel.
function renderNewsSitPanel() {
  const el = $("#news-sit-panel");
  if (!el) return;
  if (!SIT.data || !state.conflict) { el.innerHTML = `<p class="muted">${t("loading")}</p>`; return; }
  if (!SIT.data.zones?.[state.conflict]) { el.innerHTML = `<p class="empty">${t("sit_nozone")}</p>`; return; }
  if (SV.news.for !== state.conflict) { SV.news.sel = null; SV.news.for = state.conflict; }
  V = SV.news;
  renderSitPanel();
}

function planeIcon(p, color) {
  const s = p.key ? 22 : 15;
  const ring = p.key ? `<circle cx="12" cy="12" r="11" fill="none" stroke="${color}" stroke-width="1.2" stroke-dasharray="2 2"/>` : "";
  return L.divIcon({ className: "sit-plane", iconSize: [s, s], iconAnchor: [s / 2, s / 2],
    html: `<svg viewBox="0 0 24 24" width="${s}" height="${s}">${ring}<g transform="rotate(${p.trk || 0} 12 12)"><path d="M12 2.5l1.6 6.2 6.9 4v1.9l-6.9-2-.7 4.6 2.6 1.9v1.6L12 19.8l-3.5.9v-1.6l2.6-1.9-.7-4.6-6.9 2v-1.9l6.9-4z" fill="${color}" stroke="#111" stroke-width=".7"/></g></svg>` });
}

function warnIcon(glyph, color, on) {
  const s = on ? 30 : 24;
  return L.divIcon({ className: "sit-warn", iconSize: [s, s], iconAnchor: [s / 2, s / 2],
    html: `<span style="width:${s}px;height:${s}px;border-color:${on ? "#fff" : color};background:${color}">${glyph}</span>` });
}

function renderSitMap(fit) {
  const m = V.map; if (!m) return;
  const D = SIT.data, sel = V.conf();
  V.zoneLayer.clearLayers(); V.itemLayer.clearLayers(); V.postLayer?.clearLayers();
  for (const [k, ring] of Object.entries(D.zones || {})) {
    if (sel && k !== sel) continue;
    L.polygon(ringLL(ring), { color: sitColor(k), weight: sel ? 2 : 1.2, dashArray: "4 4", fillOpacity: sel ? 0.04 : 0.07, interactive: !sel })
      .bindTooltip(esc(sitName(k)), { sticky: true }).on("click", () => go(`#situatie?c=${k}`)).addTo(V.zoneLayer);
  }
  if (SIT.show.fires && D.sources?.fires?.ok) {
    sitFires().forEach((f) => {
      const on = V.sel?.kind === "fire" && V.sel.obj === f;
      L.circleMarker([f.lat, f.lon], { radius: Math.min(10, 3 + Math.sqrt(f.n) * 1.4) + (on ? 3 : 0), weight: on ? 3 : (sel ? 1 : 1.5),
        color: on ? "#fff" : (sel ? "#5a1a00" : sitColor(f.conflict)), fillColor: f.unusual ? FIRE_NEW : FIRE_OLD, fillOpacity: f.unusual ? 0.95 : 0.55 })
        .bindTooltip(`${f.unusual ? "⚠ " : ""}${t("sit_fire")} · ${t("sit_detections", f.n)} · ${sitTime(f.t)}`)
        .on("click", () => sitSelect("fire", f)).addTo(V.itemLayer);
    });
  }
  if (SIT.show.warn) {
    sitAirspace().forEach((a) => {
      const on = V.sel?.kind === "airspace" && V.sel.obj === a, col = a.level === "prohibition" ? "#e5534b" : "#e0a030";
      L.marker([a.lat, a.lon], { icon: warnIcon("⛔", col, on), zIndexOffset: 300 })
        .bindTooltip(`${esc(wName(a))} · ${esc(a.level === "prohibition" ? wt("air_prohib") : wt("air_adv"))}`)
        .on("click", () => sitSelect("airspace", a)).addTo(V.itemLayer);
    });
    sitNav().forEach((w) => {
      const on = V.sel?.kind === "nav" && V.sel.obj === w;
      if (w.area?.length >= 3) L.polygon(w.area, { color: "#e0a030", weight: on ? 2.5 : 1, fillOpacity: 0.08, dashArray: "2 3", interactive: false }).addTo(V.itemLayer);
      L.marker([w.lat, w.lon], { icon: warnIcon("⚠", "#e0a030", on), zIndexOffset: 300 })
        .bindTooltip(`${esc(W_I18N[state.lang].nav[w.kind] || "")} · ${esc(w.num)}`)
        .on("click", () => sitSelect("nav", w)).addTo(V.itemLayer);
    });
  }
  if (SIT.show.ships) {
    sitChokepoints().forEach((c) => {
      const on = V.sel?.kind === "ship" && V.sel.obj === c;
      L.marker([c.lat, c.lon], { icon: warnIcon("⚓", CP_COLORS[c.flag || "normal"], on), zIndexOffset: 400 })
        .bindTooltip(`${esc(wName(c))} · ${esc(wt("per_day", num(c.now7)))}${cpChange(c) ? " · " + esc(cpChange(c)) : ""}`)
        .on("click", () => sitSelect("ship", c)).addTo(V.itemLayer);
    });
  }
  if (SIT.show.air) {
    sitAircraft().forEach((p) => {
      const color = sel ? ROLE_COLORS[p.role] || ROLE_COLORS.other : sitColor(p.conflicts[0]);
      const on = V.sel?.kind === "air" && V.sel.obj === p;
      if (p.trail?.length) L.polyline([...p.trail.map((x) => [x[0], x[1]]), [p.lat, p.lon]], { color, weight: on ? 3 : 1.5, opacity: on ? 0.95 : 0.6, dashArray: "3 4", interactive: false }).addTo(V.itemLayer);
      L.marker([p.lat, p.lon], { icon: planeIcon(p, on ? "#ffffff" : color), zIndexOffset: p.key ? 500 : 0 })
        .bindTooltip(`${esc(p.call || p.reg || p.hex)} · ${esc(t("role_" + p.role))}${p.type ? " · " + esc(p.type) : ""}`)
        .on("click", () => sitSelect("air", p)).addTo(V.itemLayer);
    });
  }
  renderPostDots();
  renderSitLegend();
  renderTimeBars();
  if (fit) {
    const rings = sel ? [D.zones[sel]] : Object.values(D.zones || {});
    // chokepoints just outside the zone (Bosporus) are included; far-away ones (Cape of Good Hope) are not
    const zb = sel && rings.length ? L.latLngBounds(rings.flatMap(ringLL)).pad(0.3) : null;
    const extra = zb && SIT.show.ships ? sitChokepoints().map((c) => [c.lat, c.lon]).filter((ll) => zb.contains(ll)) : [];
    if (rings.length) m.fitBounds(L.latLngBounds(rings.flatMap(ringLL).concat(extra)), { padding: [24, 24], maxZoom: 7 });
  }
}

function renderSitLegend() {
  const sel = V.conf(), L_ = [];
  // on the news map the legend only lists what is on the map right now, so it stays short
  const only = V.id === "news";
  const has = (list, f) => !only || list.some(f);
  const posts = only && SIT.show.posts ? sitPosts() : [];
  if (SIT.show.posts) {
    L_.push(...Object.entries(SRC_COLORS).filter(([k]) => has(posts, (d) => d.src === k)).map(([k, c]) => `<span><i class="sw round" style="background:${c}"></i>${esc(k === "news" ? pt("news") : k)}</span>`));
    if (has(posts, (d) => !d.solid)) L_.push(`<span><i class="sw round" style="background:#fff;border:2px solid #8b98a6"></i>${esc(pt("open_leg"))}</span>`);
  }
  if (SIT.show.air) {
    const planes = only ? sitAircraft() : [];
    if (sel) KEY_ROLES.concat(["other"]).filter((r) => has(planes, (p) => (KEY_ROLES.includes(p.role) ? p.role : "other") === r))
      .forEach((r) => L_.push(`<span><i class="sw round" style="background:${ROLE_COLORS[r]}"></i>${t("role_" + r)}</span>`));
    else L_.push(`<span>✈ ${t("sit_leg_all")}</span>`);
  }
  if (SIT.show.fires && SIT.data.sources?.fires?.ok) {
    const fires = only ? sitFires() : [];
    if (has(fires, (f) => f.unusual)) L_.push(`<span><i class="sw round" style="background:${FIRE_NEW}"></i>${t("sit_leg_new")}</span>`);
    if (has(fires, (f) => !f.unusual)) L_.push(`<span><i class="sw round" style="background:${FIRE_OLD}"></i>${t("sit_leg_old")}</span>`);
  }
  if (SIT.show.ships && (SIT.watch?.chokepoints || []).length) {
    const cps = only ? sitChokepoints() : [];
    ["drop", "rise", "normal"].filter((f) => has(cps, (c) => (c.flag || "normal") === f))
      .forEach((f) => L_.push(`<span><i class="sw round" style="background:${CP_COLORS[f]}"></i>⚓ ${wt(f === "normal" ? "leg_cp" : "leg_" + f)}</span>`));
  }
  if (SIT.show.warn && ((SIT.watch?.airspace || []).length || (SIT.watch?.navwarnings || []).length)) {
    const air = only ? sitAirspace() : [], nav = only ? sitNav() : [];
    if (has(air, (a) => a.level === "prohibition")) L_.push(`<span><i class="sw round" style="background:#e5534b"></i>⛔ ${wt("leg_prohib")}</span>`);
    if (has(air, (a) => a.level !== "prohibition")) L_.push(`<span><i class="sw round" style="background:#e0a030"></i>⛔ ${wt("leg_adv")}</span>`);
    if (has(nav, () => true)) L_.push(`<span><i class="sw round" style="background:#e0a030"></i>⚠ ${wt("leg_nav")}</span>`);
  }
  V.legend().innerHTML = L_.join("");
}

function sitSelect(kind, obj) {
  V.sel = { kind, obj };
  renderSitMap(false);
  renderSitPanel();
  if (V.id === "news") setPanelTab("situation");
  V.scroller().scrollTop = 0;
  if (window.innerWidth <= 1000) V.scroller().scrollIntoView({ behavior: "smooth", block: "start" });
}

/* --------------------------------------------------------------- panel */
function actLines(k) {
  const A = SIT.data.activity?.[k] || {}, out = [];
  const a = A.air, f = A.fires;
  if (a) {
    const roles = KEY_ROLES.filter((r) => a.roles?.[r]).map((r) => `${a.roles[r]}× ${t("role_" + r).toLowerCase()}`).join(", ");
    out.push(`<span>✈ ${t("sit_air_now", a.now)}${a.norm != null ? ` (${t("sit_norm", Math.round(a.norm))})` : ""}${roles ? ` · ${esc(roles)}` : ""}</span>`);
    if (a.unusual || a.key_unusual) out.push(`<span class="sit-flag">${t("sit_above")}</span>`);
  }
  if (f) {
    out.push(`<span>🔥 ${t("sit_fire_now", f.now)}${f.norm != null ? ` (${t("sit_norm", Math.round(f.norm))})` : ""}</span>`);
    if (f.unusual_clusters) out.push(`<span class="sit-flag">${t("sit_new_fires", f.unusual_clusters)}</span>`);
    else if (f.unusual) out.push(`<span class="sit-flag">${t("sit_above")}</span>`);
    if (!f.baseline) out.push(`<span class="sit-flag muted">${t("sit_baseline")}</span>`);
  }
  return out.join("");
}

function notableList() {
  const sel = V.conf();
  const planes = (SIT.data.aircraft || []).filter((p) => p.key && (!sel || p.conflicts.includes(sel)));
  const fires = (SIT.data.sources?.fires?.ok ? SIT.data.fires || [] : []).filter((f) => f.unusual && (!sel || f.conflict === sel))
    .sort((a, b) => b.frp - a.frp).slice(0, 40);
  V.list = [...planes.map((p) => ["air", p]), ...fires.map((f) => ["fire", f])];
  if (!V.list.length) return `<p class="empty">${t("sit_none")}</p>`;
  return V.list.map(([kind, o], i) => kind === "air"
    ? `<div class="sit-item" data-sit-i="${i}" role="button" tabindex="0"><span class="ic" style="color:${ROLE_COLORS[o.role]}">✈</span><span><b>${esc(t("role_" + o.role))}</b> · ${esc(o.type || o.tc)}
        <small>${esc([o.op, o.call].filter(Boolean).join(" · "))}${sel ? "" : ` · ${esc(sitName(o.conflicts[0]))}`}</small></span></div>`
    : `<div class="sit-item" data-sit-i="${i}" role="button" tabindex="0"><span class="ic">🔥</span><span><b>${t("sit_fire")}</b> · ${t("sit_detections", o.n)} · ${esc(sitTime(o.t))}
        <small>${t("sit_fire_new")}${sel ? "" : ` · ${esc(sitName(o.conflict))}`}</small></span></div>`).join("");
}

function renderSitPanel() {
  const P = V.panel(), sel = V.conf();
  if (V.sel) { P.innerHTML = detailHtml(V.sel.kind, V.sel.obj); requestAnimationFrame(updateScrollHints); return; }
  let h = "";
  if (sel && V.id === "news") {
    h += `<div class="sit-act-line">${actLines(sel)}</div>`;
  } else if (sel) {
    h += `<h3 style="margin-top:0"><i class="sit-sw" style="background:${sitColor(sel)}"></i> ${esc(sitName(sel))}</h3>
      <div class="sit-act-line">${actLines(sel)}</div>`;
  } else {
    const keys = sitKeys().filter((k) => sitConf(k));
    const weight = (k) => { const A = SIT.data.activity?.[k] || {}; return (A.air?.key_now || 0) * 3 + (A.air?.now || 0) + (A.fires?.unusual_clusters || 0) * 2 + ((A.air?.unusual || A.fires?.unusual) ? 50 : 0); };
    h += `<h3 style="margin-top:0">${t("sit_overview")}</h3>` + keys.sort((a, b) => weight(b) - weight(a)).map((k) =>
      `<a class="sit-act" href="#situatie?c=${esc(k)}"><span class="sit-act-name"><i class="sit-sw" style="background:${sitColor(k)}"></i>${esc(sitName(k))}</span>
        <span class="sit-act-line">${actLines(k) || "–"}</span></a>`).join("");
  }
  h += `<h3>${t("sit_notable")}</h3>` + notableList();
  h += watchPanel();
  P.innerHTML = h;
  requestAnimationFrame(updateScrollHints);
}

function watchPanel() {
  const sel = V.conf(), W = SIT.watch || {};
  let h = "";
  const cps = (W.chokepoints || []).filter((c) => !sel || c.conflict === sel)
    .sort((a, b) => Math.abs(b.change_ly ?? b.change_prev ?? 0) - Math.abs(a.change_ly ?? a.change_prev ?? 0));
  if ((W.chokepoints || []).length && (cps.length || sel)) {
    h += `<h3>⚓ ${wt("chokepoints")}</h3>` + (cps.length ? cps.map((c) =>
      `<div class="sit-item" data-w-ship="${W.chokepoints.indexOf(c)}" role="button" tabindex="0"><span class="ic" style="color:${CP_COLORS[c.flag || "normal"]}">⚓</span><span><b>${esc(wName(c))}</b> · ${esc(wt("per_day", num(c.now7)))}
        <small>${esc(cpChange(c))}${c.flag ? ` · <span class="sit-flag">${esc(wt(c.flag))}</span>` : ""} · ${esc(wt("cp_upto"))} ${esc(fmtDate(c.latest))}</small></span></div>`).join("")
      : `<p class="empty">${wt("none_ships")}</p>`);
  }
  const air = (W.airspace || []).filter((a) => !sel || a.conflict === sel), nav = (W.navwarnings || []).filter((w) => !sel || w.conflict === sel);
  if ((W.airspace || []).length || (W.navwarnings || []).length) {
    h += `<h3>⛔ ${wt("warnings")}</h3>`;
    h += air.map((a) => `<div class="sit-item" data-w-air="${W.airspace.indexOf(a)}" role="button" tabindex="0"><span class="ic" style="color:${a.level === "prohibition" ? "#e5534b" : "#e0a030"}">⛔</span><span><b>${esc(wName(a))}</b>
        <small>${esc(a.level === "prohibition" ? wt("air_prohib") : wt("air_adv"))}${a.newest ? ` · ${esc(wt("air_newest", a.newest))}` : ""}</small></span></div>`).join("");
    h += nav.slice(0, 30).map((w) => `<div class="sit-item" data-w-nav="${W.navwarnings.indexOf(w)}" role="button" tabindex="0"><span class="ic" style="color:#e0a030">⚠</span><span><b>${esc(W_I18N[state.lang].nav[w.kind] || "")}</b>
        <small>${esc(w.num)}${sel ? "" : ` · ${esc(sitName(w.conflict))}`}</small></span></div>`).join("");
    if (!air.length && !nav.length) h += `<p class="empty">${wt("none_warn")}</p>`;
  }
  return h;
}

function shipChart(series) {
  const pts = (series || []);
  const vals = pts.flatMap((p) => [p[1], p[2]]).filter((v) => v != null);
  if (vals.length < 4) return "";
  const W = 320, H = 96, pad = 4, hi = Math.max(...vals, 1), n = pts.length;
  const x = (i) => pad + (i / (n - 1)) * (W - 2 * pad), y = (v) => H - pad - (v / hi) * (H - 2 * pad);
  const line = (k) => { let d = "", pen = false; pts.forEach((p, i) => { if (p[k] == null) { pen = false; return; } d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`; pen = true; }); return d; };
  return `<svg class="cp-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(wt("cp_chart"))}">
    <path d="${line(2)}" fill="none" stroke="#8b98a6" stroke-width="1.2" stroke-dasharray="3 3"/>
    <path d="${line(1)}" fill="none" stroke="#4fa3ff" stroke-width="1.8"/>
    <text x="${W - pad}" y="12" text-anchor="end">${num(Math.round(hi))}</text></svg>
    <div class="cp-axis small muted"><span>${esc(fmtDate(pts[0][0]))}</span><span>${esc(fmtDate(pts[n - 1][0]))}</span></div>
    <p class="small muted">${esc(wt("cp_chart"))}</p>`;
}

function watchDetail(kind, o) {
  let h = "";
  if (kind === "ship") {
    h += `<h3 style="color:${CP_COLORS[o.flag || "normal"]}">⚓ ${esc(wName(o))}${o.flag ? ` <span class="sit-flag">${esc(wt(o.flag))}</span>` : ""}</h3>
      <dl class="sit-kv"><dt>${wt("cp_now")}</dt><dd>${esc(wt("per_day", num(o.now7)))}</dd>
        <dt>${wt("cp_ly")}</dt><dd>${o.ly7 != null ? esc(wt("per_day", num(o.ly7))) + ` (${pct(o.change_ly)})` : "–"}</dd>
        <dt>${wt("cp_prev")}</dt><dd>${o.prev28 != null ? esc(wt("per_day", num(o.prev28))) + ` (${pct(o.change_prev)})` : "–"}</dd>
        <dt>${wt("cp_tanker")}</dt><dd>${o.tanker7 != null ? `${esc(wt("per_day", num(o.tanker7)))}${o.change_tanker_ly != null ? ` (${esc(wt("vs_ly", pct(o.change_tanker_ly)))})` : ""}` : "–"}</dd>
        ${o.conflict ? `<dt>${t("sit_in_conflict")}</dt><dd>${esc(sitName(o.conflict))}</dd>` : ""}
        <dt>${wt("cp_upto")}</dt><dd>${esc(fmtDate(o.latest))}</dd></dl>
      ${shipChart(o.series)}
      <p class="small">${esc(wt("cp_note"))}</p>
      <p class="small"><a href="https://portwatch.imf.org/" target="_blank" rel="noopener">${wt("cp_link")}</a></p>`;
  } else if (kind === "airspace") {
    h += `<h3 style="color:${o.level === "prohibition" ? "#e5534b" : "#e0a030"}">⛔ ${esc(wName(o))}</h3>
      <p><b>${esc(o.level === "prohibition" ? wt("air_prohib") : wt("air_adv"))}</b>${o.newest ? ` · ${esc(wt("air_newest", o.newest))}` : ""}</p>
      <p class="small muted">${esc(wt("air_note"))}</p>
      <h4>${wt("air_docs")}</h4><ul class="sit-rel">${o.docs.map((d) => `<li><a href="${esc(safeUrl(d.url))}" target="_blank" rel="noopener">${esc(d.title)}</a></li>`).join("")}</ul>
      <p class="small"><a href="https://www.faa.gov/air_traffic/publications/us_restrictions/" target="_blank" rel="noopener">${wt("faa_link")}</a></p>`;
  } else {
    h += `<h3 style="color:#e0a030">⚠ ${esc(W_I18N[state.lang].nav[o.kind] || "")}</h3>
      <dl class="sit-kv"><dt>NAVAREA</dt><dd>${esc(o.num)}</dd>
        ${o.issued ? `<dt>${wt("nav_issued")}</dt><dd>${esc(o.issued)}</dd>` : ""}
        ${o.authority ? `<dt>${wt("nav_by")}</dt><dd>${esc(o.authority)}</dd>` : ""}
        <dt>${t("sit_in_conflict")}</dt><dd>${esc(sitName(o.conflict))}</dd></dl>
      <pre class="nav-text">${esc(o.text)}</pre>
      <p class="small muted">${esc(wt("nav_note"))}</p>`;
  }
  return h;
}

/* ---------------------------------------------------- related (links) */
function related(kind, o) {
  const conf = kind === "air" ? o.conflicts[0] : o.conflict;
  const tRef = Date.parse(kind === "fire" ? o.t : SIT.data.generated || SIT.watch?.generated);
  const radius = kind === "fire" ? 60 : kind === "air" ? 250 : 300, win = (kind === "fire" ? 36 : kind === "air" ? 24 : 72) * 3600e3;
  const near = [], other = [];
  for (const it of state.data.items) {
    const dt = Date.parse(it.published) - tRef;
    if (Math.abs(dt) > win) continue;
    let best = Infinity;
    for (const p of it.places || []) if (p.lat != null) best = Math.min(best, km(o.lat, o.lon, p.lat, p.lon));
    if (best <= radius) near.push([best, it]);
    else if (it.conflicts.includes(conf) && Math.abs(dt) <= 24 * 3600e3) other.push([Math.abs(dt), it]);
  }
  near.sort((a, b) => a[0] - b[0]); other.sort((a, b) => a[0] - b[0]);
  const field = (state.data.field || []).filter((p) => p.conflict === conf && Math.abs(Date.parse(p.published) - tRef) <= 24 * 3600e3).slice(0, 5);
  const planes = kind === "fire" ? (SIT.data.aircraft || []).map((p) => [km(o.lat, o.lon, p.lat, p.lon), p]).filter((x) => x[0] <= 200).sort((a, b) => a[0] - b[0]).slice(0, 6) : [];
  const fires = kind === "air" && SIT.data.sources?.fires?.ok ? (SIT.data.fires || []).filter((f) => f.unusual).map((f) => [km(o.lat, o.lon, f.lat, f.lon), f]).filter((x) => x[0] <= 150).sort((a, b) => a[0] - b[0]).slice(0, 6) : [];
  return { near: near.slice(0, 6), other: other.slice(0, 5), field, planes, fires };
}

function newsLi(it, extra) {
  return `<li><a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${esc(title(it))}</a>
    <small>${esc(it.source || "")} · ${ago(it.published)}${extra ? " · " + extra : ""}</small></li>`;
}

function relatedHtml(kind, o) {
  const R = related(kind, o);
  let h = `<h3>${t("sit_related")}</h3><p class="small muted">${t("sit_rel_note")}</p>`;
  if (R.near.length) h += `<h4>${t("sit_rel_news_near")}</h4><ul class="sit-rel">${R.near.map(([d, it]) => newsLi(it, t("sit_km", Math.round(d)))).join("")}</ul>`;
  if (R.fires.length) h += `<h4>${t("sit_rel_fires")}</h4><ul class="sit-rel">${R.fires.map(([d, f]) => `<li><a href="#" data-sit-fire="${SIT.data.fires.indexOf(f)}">🔥 ${t("sit_detections", f.n)} · ${esc(sitTime(f.t))}</a><small>${t("sit_km", Math.round(d))}</small></li>`).join("")}</ul>`;
  if (R.planes.length) h += `<h4>${t("sit_rel_air")}</h4><ul class="sit-rel">${R.planes.map(([d, p]) => `<li><a href="#" data-sit-air="${SIT.data.aircraft.indexOf(p)}">✈ ${esc(t("role_" + p.role))} · ${esc(p.type || p.tc)}</a><small>${esc(p.op || "")} · ${t("sit_km", Math.round(d))}</small></li>`).join("")}</ul>`;
  if (R.field.length) h += `<h4>${t("sit_rel_field")}</h4><ul class="sit-rel">${R.field.map((p) => `<li><a href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener">${esc(p["tldr_" + state.lang] || (p.text || "").slice(0, 140))}</a><small>${esc(p.platform)} · ${esc(p.author || "")} · ${p.published ? ago(p.published) : ""}</small></li>`).join("")}</ul>`;
  if (R.other.length) h += `<h4>${t("sit_rel_news_conf")}</h4><ul class="sit-rel">${R.other.map(([, it]) => newsLi(it)).join("")}</ul>`;
  if (!R.near.length && !R.field.length && !R.other.length) h += `<p class="empty">${t("sit_rel_none")}</p>`;
  return h;
}

function detailHtml(kind, o) {
  let h = `<button class="link-btn" data-sit-back>${t("sit_back")}</button>`;
  if (["ship", "airspace", "nav"].includes(kind)) {
    h += watchDetail(kind, o);
  } else if (kind === "fire") {
    h += `<h3>🔥 ${t("sit_fire")}${o.unusual ? ` <span class="sit-flag">${t("sit_new")}</span>` : ""}</h3>
      <dl class="sit-kv"><dt>${t("sit_in_conflict")}</dt><dd>${esc(sitName(o.conflict))}</dd>
        <dt>${t("sit_seen")}</dt><dd>${esc(sitTime(o.t))}</dd>
        <dt>${t("sit_det_label")}</dt><dd>${o.n}</dd>
        <dt>${t("sit_frp")}</dt><dd>${o.frp} MW</dd>
        <dt>${t("sit_pos")}</dt><dd>${o.lat.toFixed(2)}, ${o.lon.toFixed(2)}</dd></dl>
      <p class="small">${o.unusual ? t("sit_fire_new") : t("sit_fire_recurring", o.past_days)}</p>
      <p class="small"><a href="https://firms.modaps.eosdis.nasa.gov/map/#d:24hrs;@${o.lon},${o.lat},10z" target="_blank" rel="noopener">NASA FIRMS ↗</a></p>`;
  } else {
    const alt = o.alt === "ground" ? t("sit_ground") : o.alt != null ? `${num(o.alt)} ft` : "–";
    h += `<h3 style="color:${ROLE_COLORS[o.role]}">✈ ${esc(t("role_" + o.role))}</h3>
      <dl class="sit-kv"><dt>${t("sit_type")}</dt><dd>${esc(o.type || o.tc || "–")}</dd>
        <dt>${t("sit_operator")}</dt><dd>${esc(o.op || "–")}</dd>
        <dt>${t("sit_callsign")}</dt><dd>${esc(o.call || "–")}${o.reg ? ` · ${esc(o.reg)}` : ""}</dd>
        <dt>${t("sit_alt")}</dt><dd>${alt}</dd>
        <dt>${t("sit_speed")}</dt><dd>${o.gs != null ? `${o.gs} kn` : "–"}</dd>
        <dt>${t("sit_in_conflict")}</dt><dd>${o.conflicts.map((k) => esc(sitName(k))).join(", ")}</dd>
        <dt>${t("sit_seen")}</dt><dd>${esc(sitTime(SIT.data.generated))}</dd></dl>
      ${o.trail?.length ? `<p class="small muted">${t("sit_trail", 6)}</p>` : ""}
      <p class="small"><a href="https://globe.airplanes.live/?icao=${esc(o.hex)}" target="_blank" rel="noopener">${t("sit_view_track")}</a>
        ${o.link ? ` · <a href="${esc(safeUrl(o.link))}" target="_blank" rel="noopener">${t("sit_details")}</a>` : ""}</p>`;
  }
  return h + relatedHtml(kind, o);
}

/* -------------------------------------------------------------- events */
function onLayers(view) {
  return (e) => {
    const k = e.target.dataset.sit; if (!k) return;
    SIT.show[k] = e.target.checked;
    localStorage.setItem("sitLayers", JSON.stringify(SIT.show));
    V = view;
    renderSitMap(false);
  };
}
$("#sit-layers").addEventListener("change", onLayers(SV.sit));
$("#news-layers").addEventListener("change", onLayers(SV.news));
function onSitPanelClick(e) {
  if (e.target.closest("[data-sit-back]")) { V.sel = null; renderSitMap(false); renderSitPanel(); return; }
  const a = e.target.closest("[data-sit-air]"), f = e.target.closest("[data-sit-fire]");
  if (a) { e.preventDefault(); sitSelect("air", SIT.data.aircraft[+a.dataset.sitAir]); return; }
  if (f) { e.preventDefault(); sitSelect("fire", SIT.data.fires[+f.dataset.sitFire]); return; }
  const ws = e.target.closest("[data-w-ship]"), wa = e.target.closest("[data-w-air]"), wn = e.target.closest("[data-w-nav]");
  const wsel = ws ? ["ship", SIT.watch.chokepoints[+ws.dataset.wShip]] : wa ? ["airspace", SIT.watch.airspace[+wa.dataset.wAir]] : wn ? ["nav", SIT.watch.navwarnings[+wn.dataset.wNav]] : null;
  if (wsel) { sitSelect(...wsel); if (V.map) V.map.panTo([wsel[1].lat, wsel[1].lon]); return; }
  const it = e.target.closest("[data-sit-i]");
  if (it) { const [kind, o] = V.list[+it.dataset.sitI]; sitSelect(kind, o); if (V.map) V.map.panTo([o.lat, o.lon]); }
}
const onSitPanelKey = (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.closest("[data-sit-i],[data-w-ship],[data-w-air],[data-w-nav]")) { e.preventDefault(); e.target.click(); } };
$("#sit-panel").addEventListener("click", (e) => { V = SV.sit; onSitPanelClick(e); });
$("#sit-panel").addEventListener("keydown", onSitPanelKey);
// the news panel is re-rendered often, so listen on the panel itself and act on clicks inside the Situatie tab
$("#panel").addEventListener("click", (e) => { if (e.target.closest("#news-sit-panel")) { V = SV.news; onSitPanelClick(e); } });
$("#panel").addEventListener("keydown", (e) => { if (e.target.closest("#news-sit-panel")) onSitPanelKey(e); });

/* ------------------------------------------------- berichten (news + posts) on the map
   Dots for news articles and field posts that name a place, in the period of the time slider (reader.js).
   Colour = source, filled = confirmed, open = unconfirmed, paler = older. The card (popup, or a sheet
   from the bottom on a phone) shows the summary, the image or video, and "Lees meer" / "Extern artikel". */
const SRC_COLORS = { news: "#2f6fdf", Reddit: "#e8338a", Telegram: "#12a5c4", Bluesky: "#8a5cf6" };
const P_I18N = {
  nl: { layer: "Berichten", news: "Nieuws", side_ua: "Oekraïense kant", side_ru: "Russische kant", side_neutral: "Neutraal",
    side_flair: "volgens de flair van de subreddit", side_source: "volgens de bron", side_ai: "ingeschat door AI",
    place_ai: "plaats volgens AI uit de tekst", place_names: "plaats herkend aan een plaatsnaam in de tekst", place_news: "plaats volgens AI uit het artikel",
    read: "Lees artikel", play: "Afspelen", full: "Volledig scherm", show: "Toon beelden", open_leg: "open = onbevestigd",
    no_sound: "Deze video speelt zonder geluid; open het origineel voor geluid." },
  en: { layer: "Reports", news: "News", side_ua: "Ukrainian side", side_ru: "Russian side", side_neutral: "Neutral",
    side_flair: "per the subreddit's flair", side_source: "per the source", side_ai: "assessed by AI",
    place_ai: "place per AI from the text", place_names: "place recognised from a place name in the text", place_news: "place per AI from the article",
    read: "Read article", play: "Play", full: "Full screen", show: "Show images", open_leg: "open = unconfirmed",
    no_sound: "This video plays without sound; open the original for sound." },
};
const pt = (k) => P_I18N[state.lang][k];
const AREA_RX = /\b(region|oblast|province|governorate|state|krai|district|raion|county|front)\b/i;

function sitPosts() {
  const sel = V.conf(), out = [];
  for (const it of timeItems()) {
    if (!inWindow(it.published) || (sel && !(it.conflicts || []).includes(sel))) continue;
    (it.places || []).filter((p) => p.lat != null && p.type !== "other" && !AREA_RX.test(p.name)).slice(0, 2)
      .forEach((p) => out.push({ src: "news", lat: p.lat, lon: p.lon, place: p, o: it, solid: true, fade: ageFade(it.published) }));
  }
  for (const p of state.data?.field || []) {
    if (!p.place || !p.published || !inWindow(p.published) || (sel && p.conflict !== sel) || p.place.precision === "region") continue;
    out.push({ src: p.platform, lat: p.place.lat, lon: p.place.lon, place: p.place, o: p, solid: ["official", "verified"].includes(p.status), fade: ageFade(p.published) });
  }
  // several reports on one spot: spread them in a small spiral so each dot stays clickable
  const seen = {};
  for (const d of out) {
    const k = `${d.lat.toFixed(2)},${d.lon.toFixed(2)}`, i = seen[k] = (seen[k] ?? -1) + 1;
    if (i) { d.lat += 0.035 * Math.sqrt(i) * Math.sin(i * 2.4); d.lon += 0.05 * Math.sqrt(i) * Math.cos(i * 2.4); }
  }
  return out;
}

function sideTile(p) {
  if (!p.side) return "";
  const how = pt("side_" + (p.side_by || "ai"));
  return `<span class="side-tile side-${esc(p.side)}" title="${esc(how)}">${p.side === "ua" ? "🇺🇦 " : p.side === "ru" ? "🇷🇺 " : ""}${esc(pt("side_" + p.side))}</span>`;
}

function popMedia(img, m, graphic) {
  let inner = "";
  if (m?.youtube) {
    inner = `<iframe src="https://www.youtube-nocookie.com/embed/${esc(m.youtube)}" title="YouTube" allow="fullscreen; picture-in-picture; encrypted-media" allowfullscreen loading="lazy"></iframe>`;
  } else if (m?.hls || m?.mp4) {
    inner = `<video playsinline preload="none" ${img ? `poster="${esc(safeUrl(img))}"` : ""} data-hls="${esc(m.hls || "")}" data-mp4="${esc(m.mp4 || "")}"></video>
      <button class="pp-play" data-pp-play aria-label="${esc(pt("play"))}">▶</button>`;
  } else if (img) {
    inner = `<img src="${esc(safeUrl(img))}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()">`;
  } else return "";
  return `<div class="pp-media${graphic ? " blurred" : ""}">${inner}
    ${graphic ? `<button class="pp-reveal" data-pp-reveal>${esc(t("graphic_warn"))}<br><b>${esc(pt("show"))}</b></button>` : ""}
    <button class="pp-full" data-pp-full title="${esc(pt("full"))}" aria-label="${esc(pt("full"))}">⛶</button></div>`;
}

function postPopup(d) {
  const o = d.o, col = SRC_COLORS[d.src] || "#8b98a6";
  const placeNote = d.src === "news" ? pt("place_news") : pt(d.place.by === "names" ? "place_names" : "place_ai");
  if (d.src === "news") {
    return `<div class="pp"><div class="pp-tiles"><span class="src-tile" style="background:${col}">${esc(pt("news"))} · ${esc(o.source || "")}</span></div>
      <b class="pp-title">${esc(title(o))}</b>
      ${o["tldr_" + state.lang] ? `<p>${esc(o["tldr_" + state.lang])}</p>` : ""}
      ${popMedia(o.image, null, false)}
      <p class="pp-meta">📍 ${esc(d.place.name)} <span title="${esc(placeNote)}">ⓘ</span> · ${ago(o.published)}</p>
      ${readBtns(o)}</div>`;
  }
  const st = o.status || "unverified";
  const media = o.media || null;
  return `<div class="pp"><div class="pp-tiles"><span class="src-tile" style="background:${col}">${esc(o.platform)} · ${esc(o.author || "")}</span>
      ${sideTile(o)}<span class="ver ver-${esc(st)}">${t("v_" + st)}</span></div>
    ${o["tldr_" + state.lang] ? `<p>${esc(o["tldr_" + state.lang])}</p>` : `<p>${esc((o.text || "").slice(0, 220))}</p>`}
    ${popMedia((o.images || [])[0], media, o.graphic)}
    ${media?.mp4 && !media.hls && o.platform === "Reddit" ? `<p class="pp-meta">${esc(pt("no_sound"))}</p>` : ""}
    <p class="pp-meta">📍 ${esc(d.place.name)} <span title="${esc(placeNote)}">ⓘ</span> · ${o.published ? ago(o.published) : ""}</p>
    <a href="${esc(safeUrl(o.url))}" target="_blank" rel="noopener">${t("view_original")} ${esc(o.platform)} ↗</a></div>`;
}

function renderPostDots() {
  if (!V.postLayer) V.postLayer = L.layerGroup().addTo(V.map);
  V.postLayer.clearLayers();
  if (!SIT.show.posts) { TIME.count[V.id].map = null; return; }
  if (!V.map.getPane("posts")) V.map.createPane("posts").style.zIndex = 620;
  const posts = sitPosts();
  TIME.count[V.id].map = posts.length;
  posts.forEach((d) => {
    const col = SRC_COLORS[d.src] || "#8b98a6", f = d.fade ?? 1;
    const m = L.circleMarker([d.lat, d.lon], { pane: "posts", radius: 6.5, weight: 2.5, color: col, opacity: Math.max(0.35, f), fillColor: d.solid ? col : "#ffffff", fillOpacity: 0.95 * f })
      .bindTooltip(`${esc(d.src === "news" ? `${pt("news")} · ${d.o.source || ""}` : d.src)} · ${esc(d.place.name)} · ${esc(ago(d.o.published))}`);
    bindCard(m, () => postPopup(d), { maxWidth: 380, minWidth: 280, className: "post-pop" });
    m._oid = d.o.id;
    m.addTo(V.postLayer);
  });
  if (V.id === "news" && typeof locTry === "function") locTry();
}
// only the report dots (time slider, ▶ Afspelen); the other layers stay as they are
function redrawPosts() {
  if (!V.map) return;
  renderPostDots();
  renderSitLegend();
}

let hlsLoading = null;
const loadHls = () => (hlsLoading = hlsLoading || new Promise((ok, fail) => {
  const s = document.createElement("script");
  s.src = "https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js"; s.onload = () => ok(window.Hls); s.onerror = fail;
  document.head.appendChild(s);
}));

async function startVideo(v) {
  v.controls = true;
  const hls = v.dataset.hls, mp4 = v.dataset.mp4;
  const useMp4 = () => { if (mp4) { v.src = mp4; v.play().catch(() => {}); } };
  if (hls && v.canPlayType("application/vnd.apple.mpegurl")) {
    v.addEventListener("error", () => { if (mp4 && v.src !== mp4) useMp4(); }, { once: true });
    v.src = hls; v.play().catch(() => {}); return;
  }
  if (hls) {
    try {
      const Hls = await loadHls();
      if (Hls?.isSupported()) {
        const h = new Hls();
        h.on(Hls.Events.ERROR, (_, e) => { if (e.fatal) { h.destroy(); useMp4(); } });
        h.loadSource(hls); h.attachMedia(v);
        h.on(Hls.Events.MANIFEST_PARSED, () => v.play().catch(() => {}));
        v._hls = h;
        return;
      }
    } catch { /* hls.js could not load: fall back to mp4 */ }
  }
  useMp4();
}

function goFull(el) {
  if (!el) return;
  const f = el.requestFullscreen || el.webkitRequestFullscreen || el.webkitEnterFullscreen;
  if (f) f.call(el);
}

document.addEventListener("click", (e) => {
  const box = e.target.closest(".pp-media"); if (!box) return;
  if (e.target.closest("[data-pp-reveal]")) { box.classList.remove("blurred"); e.target.closest("[data-pp-reveal]").remove(); return; }
  const v = box.querySelector("video");
  if (e.target.closest("[data-pp-play]")) { e.target.closest("[data-pp-play]").remove(); startVideo(v); return; }
  if (e.target.closest("[data-pp-full]")) {
    if (v && !v.src && !v._hls) { box.querySelector("[data-pp-play]")?.remove(); startVideo(v); }
    goFull(v || box.querySelector("iframe") || box.querySelector("img"));
  }
});

// the page may already be on #situatie when this script loads
if (state.data && state.tab === "situation") renderSituation();
