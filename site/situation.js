"use strict";
/* Situatiebeeld: military aircraft and fires per conflict zone (data/situation.json, hourly).
   Uses the helpers and state from app.js ($, t, esc, state, go, ...). */

const SIT = { data: null, loading: null, map: null, zoneLayer: null, itemLayer: null, show: { air: true, fires: true, key: false }, sel: null };
const SIT_PALETTE = ["#e5534b", "#4fa3ff", "#e0a030", "#b07cff", "#2ec4b6", "#ff5fa2", "#9ccc65", "#ffd54f", "#8d6e63",
  "#26c6da", "#f06292", "#7986cb", "#aed581", "#ff8a65", "#4db6ac", "#ba68c8", "#90a4ae", "#dce775"];
const ROLE_COLORS = { tanker: "#4fa3ff", awacs: "#b07cff", isr: "#2ec4b6", drone: "#ff5fa2", bomber: "#ff3b30",
  fighter: "#e0a030", helicopter: "#9ccc65", transport: "#c9d1d9", other: "#8b98a6" };
const KEY_ROLES = ["tanker", "awacs", "isr", "drone", "bomber"];
const FIRE_NEW = "#ff3b30", FIRE_OLD = "#ffa64d";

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
  const sel = state.sitConflict;
  return (SIT.data.aircraft || []).filter((p) => (!sel || p.conflicts.includes(sel)) && (!SIT.show.key || p.key));
}
function sitFires() {
  const sel = state.sitConflict;
  return (SIT.data.fires || []).filter((f) => (!sel || f.conflict === sel) && (!SIT.show.key || f.unusual));
}

async function renderSituation() {
  if (!SIT.data) {
    SIT.loading = SIT.loading || fetch("data/situation.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    SIT.data = (await SIT.loading) || { empty: true, zones: {}, aircraft: [], fires: [], activity: {}, sources: {} };
  }
  if (state.tab !== "situation") return;
  if (state.sitConflict && !SIT.data.zones[state.sitConflict]) state.sitConflict = null;
  SIT.sel = null;
  initSitMap();
  renderSitControls();
  renderSitStatus();
  renderSitMap(true);
  renderSitPanel();
  setTimeout(() => { SIT.map && SIT.map.invalidateSize(); requestAnimationFrame(updateScrollHints); }, 60);
}

/* ------------------------------------------------------------ controls */
function renderSitControls() {
  const D = SIT.data, sel = state.sitConflict;
  $("#sit-updated").textContent = D.generated ? `${t("sit_snapshot")}: ${new Date(D.generated).toLocaleString(L10(), { dateStyle: "medium", timeStyle: "short" })}` : "";
  const score = (k) => (D.aircraft || []).filter((p) => p.conflicts.includes(k)).length + (D.fires || []).filter((f) => f.conflict === k).length;
  const keys = sitKeys().filter((k) => sitConf(k)).sort((a, b) => score(b) - score(a));
  $("#sit-conflicts").innerHTML = `<a class="chip ${sel ? "" : "on"}" href="#situatie">${t("sit_all")}</a>` +
    keys.map((k) => `<a class="chip ${sel === k ? "on" : ""}" href="#situatie?c=${esc(k)}"><i class="sit-sw" style="background:${sitColor(k)}"></i>${esc(sitName(k))} <small>${score(k)}</small></a>`).join("");
  const firesOk = D.sources?.fires?.ok;
  const box = (id, on, label, disabled) => `<label class="${disabled ? "off" : ""}"><input type="checkbox" data-sit="${id}" ${on && !disabled ? "checked" : ""} ${disabled ? "disabled" : ""}> ${label}</label>`;
  $("#sit-layers").innerHTML = `<span>${t("sit_layers")}:</span>` + box("air", SIT.show.air, `✈ ${t("sit_aircraft")}`) +
    box("fires", SIT.show.fires, `🔥 ${t("sit_fires")}`, !firesOk) + box("key", SIT.show.key, `⚠ ${t("sit_only_key")}`);
}

function renderSitStatus() {
  const S = SIT.data.sources || {}, msgs = [];
  if (SIT.data.empty) msgs.push(t("sit_nodata"));
  else {
    if (!S.aircraft?.ok) msgs.push(t("sit_air_failed"));
    if (!S.fires?.ok) msgs.push(S.fires?.reason === "no_key" ? t("sit_fires_off") : t("sit_fires_failed"));
  }
  $("#sit-status").innerHTML = msgs.map((m) => `<p>${esc(m)}</p>`).join("");
}

/* ----------------------------------------------------------------- map */
function initSitMap() {
  if (SIT.map || typeof L === "undefined") return;
  SIT.map = L.map("sit-map", { worldCopyJump: true, zoomSnap: 0.5 }).setView([30, 30], 2);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 12, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(SIT.map);
  addThemeToggle(SIT.map);
  applyMapTheme();
  SIT.zoneLayer = L.layerGroup().addTo(SIT.map);
  SIT.itemLayer = L.layerGroup().addTo(SIT.map);
}

function planeIcon(p, color) {
  const s = p.key ? 22 : 15;
  const ring = p.key ? `<circle cx="12" cy="12" r="11" fill="none" stroke="${color}" stroke-width="1.2" stroke-dasharray="2 2"/>` : "";
  return L.divIcon({ className: "sit-plane", iconSize: [s, s], iconAnchor: [s / 2, s / 2],
    html: `<svg viewBox="0 0 24 24" width="${s}" height="${s}">${ring}<g transform="rotate(${p.trk || 0} 12 12)"><path d="M12 2.5l1.6 6.2 6.9 4v1.9l-6.9-2-.7 4.6 2.6 1.9v1.6L12 19.8l-3.5.9v-1.6l2.6-1.9-.7-4.6-6.9 2v-1.9l6.9-4z" fill="${color}" stroke="#111" stroke-width=".7"/></g></svg>` });
}

function renderSitMap(fit) {
  const m = SIT.map; if (!m) return;
  const D = SIT.data, sel = state.sitConflict;
  SIT.zoneLayer.clearLayers(); SIT.itemLayer.clearLayers();
  for (const [k, ring] of Object.entries(D.zones || {})) {
    if (sel && k !== sel) continue;
    L.polygon(ringLL(ring), { color: sitColor(k), weight: sel ? 2 : 1.2, dashArray: "4 4", fillOpacity: sel ? 0.04 : 0.07, interactive: !sel })
      .bindTooltip(esc(sitName(k)), { sticky: true }).on("click", () => go(`#situatie?c=${k}`)).addTo(SIT.zoneLayer);
  }
  if (SIT.show.fires && D.sources?.fires?.ok) {
    sitFires().forEach((f) => {
      const on = SIT.sel?.kind === "fire" && SIT.sel.obj === f;
      L.circleMarker([f.lat, f.lon], { radius: Math.min(10, 3 + Math.sqrt(f.n) * 1.4) + (on ? 3 : 0), weight: on ? 3 : (sel ? 1 : 1.5),
        color: on ? "#fff" : (sel ? "#5a1a00" : sitColor(f.conflict)), fillColor: f.unusual ? FIRE_NEW : FIRE_OLD, fillOpacity: f.unusual ? 0.95 : 0.55 })
        .bindTooltip(`${f.unusual ? "⚠ " : ""}${t("sit_fire")} · ${t("sit_detections", f.n)} · ${sitTime(f.t)}`)
        .on("click", () => sitSelect("fire", f)).addTo(SIT.itemLayer);
    });
  }
  if (SIT.show.air) {
    sitAircraft().forEach((p) => {
      const color = sel ? ROLE_COLORS[p.role] || ROLE_COLORS.other : sitColor(p.conflicts[0]);
      const on = SIT.sel?.kind === "air" && SIT.sel.obj === p;
      if (p.trail?.length) L.polyline([...p.trail.map((x) => [x[0], x[1]]), [p.lat, p.lon]], { color, weight: on ? 3 : 1.5, opacity: on ? 0.95 : 0.6, dashArray: "3 4", interactive: false }).addTo(SIT.itemLayer);
      L.marker([p.lat, p.lon], { icon: planeIcon(p, on ? "#ffffff" : color), zIndexOffset: p.key ? 500 : 0 })
        .bindTooltip(`${esc(p.call || p.reg || p.hex)} · ${esc(t("role_" + p.role))}${p.type ? " · " + esc(p.type) : ""}`)
        .on("click", () => sitSelect("air", p)).addTo(SIT.itemLayer);
    });
  }
  renderSitLegend();
  if (fit) {
    const rings = sel ? [D.zones[sel]] : Object.values(D.zones || {});
    if (rings.length) m.fitBounds(L.latLngBounds(rings.flatMap(ringLL)), { padding: [16, 16], maxZoom: 7 });
  }
}

function renderSitLegend() {
  const sel = state.sitConflict, L_ = [];
  if (SIT.show.air) {
    if (sel) KEY_ROLES.concat(["other"]).forEach((r) => L_.push(`<span><i class="sw round" style="background:${ROLE_COLORS[r]}"></i>${t("role_" + r)}</span>`));
    else L_.push(`<span>✈ ${t("sit_leg_all")}</span>`);
  }
  if (SIT.show.fires && SIT.data.sources?.fires?.ok) {
    L_.push(`<span><i class="sw round" style="background:${FIRE_NEW}"></i>${t("sit_leg_new")}</span>`,
      `<span><i class="sw round" style="background:${FIRE_OLD}"></i>${t("sit_leg_old")}</span>`);
  }
  $("#sit-legend").innerHTML = L_.join("");
}

function sitSelect(kind, obj) {
  SIT.sel = { kind, obj };
  renderSitMap(false);
  renderSitPanel();
  $("#sit-panel").scrollTop = 0;
  if (window.innerWidth <= 1000) $("#sit-panel").scrollIntoView({ behavior: "smooth", block: "start" });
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
  const sel = state.sitConflict;
  const planes = (SIT.data.aircraft || []).filter((p) => p.key && (!sel || p.conflicts.includes(sel)));
  const fires = (SIT.data.sources?.fires?.ok ? SIT.data.fires || [] : []).filter((f) => f.unusual && (!sel || f.conflict === sel))
    .sort((a, b) => b.frp - a.frp).slice(0, 40);
  SIT.list = [...planes.map((p) => ["air", p]), ...fires.map((f) => ["fire", f])];
  if (!SIT.list.length) return `<p class="empty">${t("sit_none")}</p>`;
  return SIT.list.map(([kind, o], i) => kind === "air"
    ? `<div class="sit-item" data-sit-i="${i}" role="button" tabindex="0"><span class="ic" style="color:${ROLE_COLORS[o.role]}">✈</span><span><b>${esc(t("role_" + o.role))}</b> · ${esc(o.type || o.tc)}
        <small>${esc([o.op, o.call].filter(Boolean).join(" · "))}${sel ? "" : ` · ${esc(sitName(o.conflicts[0]))}`}</small></span></div>`
    : `<div class="sit-item" data-sit-i="${i}" role="button" tabindex="0"><span class="ic">🔥</span><span><b>${t("sit_fire")}</b> · ${t("sit_detections", o.n)} · ${esc(sitTime(o.t))}
        <small>${t("sit_fire_new")}${sel ? "" : ` · ${esc(sitName(o.conflict))}`}</small></span></div>`).join("");
}

function renderSitPanel() {
  const P = $("#sit-panel"), sel = state.sitConflict;
  if (SIT.sel) { P.innerHTML = detailHtml(SIT.sel.kind, SIT.sel.obj); requestAnimationFrame(updateScrollHints); return; }
  let h = "";
  if (sel) {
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
  P.innerHTML = h;
  requestAnimationFrame(updateScrollHints);
}

/* ---------------------------------------------------- related (links) */
function related(kind, o) {
  const conf = kind === "fire" ? o.conflict : o.conflicts[0];
  const tRef = Date.parse(kind === "fire" ? o.t : SIT.data.generated);
  const radius = kind === "fire" ? 60 : 250, win = (kind === "fire" ? 36 : 24) * 3600e3;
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
  if (kind === "fire") {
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
$("#sit-layers").addEventListener("change", (e) => {
  const k = e.target.dataset.sit; if (!k) return;
  SIT.show[k] = e.target.checked;
  renderSitMap(false);
});
$("#sit-panel").addEventListener("click", (e) => {
  if (e.target.closest("[data-sit-back]")) { SIT.sel = null; renderSitMap(false); renderSitPanel(); return; }
  const a = e.target.closest("[data-sit-air]"), f = e.target.closest("[data-sit-fire]");
  if (a) { e.preventDefault(); sitSelect("air", SIT.data.aircraft[+a.dataset.sitAir]); return; }
  if (f) { e.preventDefault(); sitSelect("fire", SIT.data.fires[+f.dataset.sitFire]); return; }
  const it = e.target.closest("[data-sit-i]");
  if (it) { const [kind, o] = SIT.list[+it.dataset.sitI]; sitSelect(kind, o); if (SIT.map) SIT.map.panTo([o.lat, o.lon]); }
});
$("#sit-panel").addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.closest("[data-sit-i]")) { e.preventDefault(); e.target.click(); } });
// the page may already be on #situatie when this script loads
if (state.data && state.tab === "situation") renderSituation();
