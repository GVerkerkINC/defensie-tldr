"use strict";
/* Reading articles on the site, and the time slider of the news map.
   - "Lees meer": the full article (fetched by functions/api/fulltext.js) opens inside the card. Where the
     browser has a built-in translator (Chrome's Translator API) it translates on the reader's own device;
     otherwise the server translates (Workers AI, limited per day) or shows the original text.
   - On a phone, cards from the map open in a sheet from the bottom instead of a Leaflet popup.
   - Time slider: show reports and news from the last 1 hour … 7 days; older dots are paler.
   Uses the helpers and state from app.js ($, t, esc, state, ...). */

const R_I18N = {
  nl: {
    more: "Lees meer", less: "Inklappen", ext: "Extern artikel", close: "Sluiten",
    loading: "Artikel ophalen en vertalen…", loading_plain: "Artikel ophalen…",
    full: "Volledige tekst", full_tr: (l) => `Volledige tekst · machinaal vertaald uit het ${l}`,
    note_tr: (s) => `Bron: ${s}. Vertaald door AI, kan fouten bevatten.`, note: (s) => `Bron: ${s}.`,
    note_br: (s) => `Bron: ${s}. Vertaald door je browser, kan fouten bevatten.`,
    loading_br: "Artikel ophalen en vertalen in je browser…",
    full_orig: (l) => `Volledige tekst · origineel (${l})`,
    untr: "Vertalen lukt nu niet. Dit is de originele tekst; gebruik eventueel de vertaalfunctie van je browser.",
    cut: "Het artikel is ingekort; de rest staat bij de bron.",
    err_paywall: "Dit artikel staat achter een betaalmuur. Lees het bij de bron.",
    err_fetch: "De volledige tekst kon niet worden opgehaald bij deze bron. Lees het bij de bron.",
    err_limit: "Het dagtegoed voor vertalingen is op (50 per dag). Morgen kan het weer; lees het nu bij de bron.",
    err_ai: "Vertalen lukt op dit moment niet. Probeer het later opnieuw of lees het bij de bron.",
    err_off: "De volledige tekst is nu niet beschikbaar. Lees het bij de bron.",
    tb_last: (h) => h < 48 ? `laatste ${h} uur` : `laatste ${h / 24} dagen`,
    tb_step: (h) => h < 48 ? `${h} u` : `${h / 24} d`,
    tb_on_map: (n) => `${n} op de kaart`, tb_articles: (n) => `${n} artikelen`,
    tb_label: "Berichten van de", tb_play: "Afspelen", tb_stop: "Stop", tb_until: (s) => `t/m ${s}`,
    tb_loading: "oudere dagen laden…", tb_aria: "Periode", tb_fade: "nieuw", tb_fade_end: "begin van de periode",
  },
  en: {
    more: "Read more", less: "Collapse", ext: "External article", close: "Close",
    loading: "Fetching and translating the article…", loading_plain: "Fetching the article…",
    full: "Full text", full_tr: (l) => `Full text · machine-translated from ${l}`,
    note_tr: (s) => `Source: ${s}. Translated by AI, may contain errors.`, note: (s) => `Source: ${s}.`,
    note_br: (s) => `Source: ${s}. Translated by your browser, may contain errors.`,
    loading_br: "Fetching the article and translating it in your browser…",
    full_orig: (l) => `Full text · original (${l})`,
    untr: "Translation is not available right now. This is the original text; your browser's translate feature can help.",
    cut: "The article was shortened; the rest is at the source.",
    err_paywall: "This article is behind a paywall. Read it at the source.",
    err_fetch: "The full text could not be fetched from this source. Read it at the source.",
    err_limit: "Today's translation allowance is used up (50 a day). Try again tomorrow, or read it at the source.",
    err_ai: "Translation is not working right now. Try again later or read it at the source.",
    err_off: "The full text is not available right now. Read it at the source.",
    tb_last: (h) => h < 48 ? `last ${h} hour${h > 1 ? "s" : ""}` : `last ${h / 24} days`,
    tb_step: (h) => h < 48 ? `${h} h` : `${h / 24} d`,
    tb_on_map: (n) => `${n} on the map`, tb_articles: (n) => `${n} articles`,
    tb_label: "Reports from the", tb_play: "Play", tb_stop: "Stop", tb_until: (s) => `up to ${s}`,
    tb_loading: "loading older days…", tb_aria: "Period", tb_fade: "new", tb_fade_end: "start of the period",
  },
};
const rt = (k, ...a) => { const v = R_I18N[state.lang][k]; return typeof v === "function" ? v(...a) : v; };

/* ======================================================== Lees meer */
const FT_KEY = "ft:v1:", FT_MAX = 30;
const canRead = (link) => /^https?:\/\//.test(link || "");

// The two buttons under a summary; the full text opens between the summary and the buttons.
function readBtns(it) {
  const link = it.link || it.url;
  if (!link) return "";
  const more = it.id && !it.platform && canRead(link);
  return `<div class="rd" data-rd-id="${esc(it.id || "")}" data-rd-day="${esc((it.published || "").slice(0, 10))}" data-rd-src="${esc(it.source || "")}" data-rd-lang="${esc((it.lang || "").slice(0, 2).toLowerCase())}">
    <div class="rd-full" hidden></div>
    <div class="rd-btns">${more ? `<button type="button" class="rd-more" data-rd-more aria-expanded="false">${esc(rt("more"))}</button>` : ""}<a class="rd-ext" href="${esc(safeUrl(link))}" target="_blank" rel="noopener">${esc(rt("ext"))} ↗</a></div>
  </div>`;
}

function ftGet(id) {
  try { return JSON.parse(localStorage.getItem(FT_KEY + id + ":" + state.lang) || "null"); } catch { return null; }
}
function ftPut(id, data) {
  try {
    const idx = JSON.parse(localStorage.getItem(FT_KEY + "index") || "[]").filter((k) => k !== id + ":" + state.lang);
    idx.push(id + ":" + state.lang);
    while (idx.length > FT_MAX) localStorage.removeItem(FT_KEY + idx.shift());
    localStorage.setItem(FT_KEY + id + ":" + state.lang, JSON.stringify(data));
    localStorage.setItem(FT_KEY + "index", JSON.stringify(idx));
  } catch { /* storage full: no local copy, the server keeps one */ }
}

const langName = (code) => {
  try { return new Intl.DisplayNames([state.lang], { type: "language" }).of(code); } catch { return code; }
};

function ftHtml(d, src) {
  if (!d.ok) {
    const msg = { paywall: "err_paywall", limit: "err_limit", ai_failed: "err_ai", no_ai: "err_ai" }[d.reason] || (d.reason === "offline" ? "err_off" : "err_fetch");
    return `<p class="rd-err">${esc(rt(msg))}</p>`;
  }
  const foreign = !d.translated && d.from && d.from !== state.lang;
  const label = d.translated ? rt("full_tr", langName(d.from || "en")) : foreign ? rt("full_orig", langName(d.from)) : rt("full");
  const note = d.translated ? rt(d.model === "browser" ? "note_br" : "note_tr", src) : rt("note", src);
  return `<p class="rd-label">${esc(label)}</p>
    ${foreign ? `<p class="rd-note">${esc(rt("untr"))}</p>` : ""}
    <div class="rd-text"${foreign ? ` lang="${esc(d.from)}"` : ""}>${d.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
    ${d.truncated ? `<p class="rd-note">${esc(rt("cut"))}</p>` : ""}
    <p class="rd-note">${esc(note)}</p>`;
}

async function ftToggle(btn) {
  const box = btn.closest(".rd"), full = box.querySelector(".rd-full");
  const open = btn.getAttribute("aria-expanded") === "true";
  if (open) {
    full.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.textContent = rt("more");
    ftResized(box);
    if (!box.closest(".sheet, .leaflet-popup")) (box.closest(".card") || box).scrollIntoView({ block: "nearest" });
    return;
  }
  btn.setAttribute("aria-expanded", "true"); btn.textContent = `▲ ${rt("less")}`;
  full.hidden = false;
  { const sh = box.closest(".sheet"); if (sh) { sh.style.maxHeight = ""; sh.classList.add("tall"); } }   // on a phone the sheet grows to almost full height for reading
  const id = box.dataset.rdId, src = box.dataset.rdSrc;
  if (full.dataset.done === state.lang) { ftResized(box); return; }
  const local = ftGet(id);
  if (local) { full.innerHTML = ftHtml(local, src); full.dataset.done = state.lang; ftResized(box); return; }
  const from = box.dataset.rdLang, to = state.lang;
  // started right away, while the click still counts as a user action (needed to download a language model)
  const tr = from && from !== to ? localTranslator(from, to) : null;
  full.innerHTML = `<p class="rd-note">⏳ ${esc(rt(tr ? "loading_br" : "loading"))}</p><div class="rd-skel"><i></i><i></i><i></i><i></i></div>`;
  ftResized(box);
  const url = `api/fulltext?id=${encodeURIComponent(id)}&day=${encodeURIComponent(box.dataset.rdDay)}&lang=${to}`;
  const get = async (u) => {
    try {
      const r = await fetch(u);
      return /json/.test(r.headers.get("Content-Type") || "") ? await r.json() : { ok: false, reason: "offline" };
    } catch { return { ok: false, reason: "offline" }; }
  };
  const bt = tr ? await tr : null;
  let d = await get(bt ? url + "&orig=1" : url);
  if (bt && d.ok && !d.translated && d.from && d.from !== to) {
    try {
      const out = [];
      const t0 = Date.now();
      for (const p of d.paragraphs) out.push(await within(bt.translate(p), Math.max(1000, 30000 - (Date.now() - t0))));
      d = { ...d, lang: to, translated: true, model: "browser", paragraphs: out };
    } catch { d = await get(url); }   // the browser could not translate: let the server try
  }
  if (bt) try { bt.destroy(); } catch { /* already gone */ }
  if (d.ok && !d.untranslated) ftPut(id, d);
  full.innerHTML = ftHtml(d, src);
  if ((d.ok && !d.untranslated) || d.reason === "paywall" || d.reason === "no_text") full.dataset.done = state.lang;
  if (btn.getAttribute("aria-expanded") !== "true") full.hidden = true;
  ftResized(box);
}

// Chrome's built-in Translator API: translation on the reader's own device, free and without server work.
// Other browsers (and Chrome on a phone) don't have it; they get the server's translation instead.
// The language model is downloaded once per browser: while that happens, this article goes to the server
// and the next one is translated locally. Anything slow or failing also falls back to the server.
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);
async function localTranslator(from, to) {
  if (!("Translator" in self)) return null;
  try {
    const opts = { sourceLanguage: from, targetLanguage: to };
    const a = await within(Translator.availability(opts), 2000);
    if (a === "unavailable") return null;
    if (a !== "available") { Translator.create(opts).then((t) => t.destroy?.(), () => {}); return null; }   // start the download
    return await within(Translator.create(opts), 4000);
  } catch { return null; }
}

// a Leaflet popup must be re-measured when its content grows
let openPopupRef = null;
function ftResized(box) {
  if (openPopupRef && openPopupRef.isOpen() && box.closest(".leaflet-popup")) { openPopupRef.update(); centerPopup(openPopupRef); }
}
function hookPopups(m) {
  if (!m || m._rdHooked) return;
  m._rdHooked = true;
  m.on("popupopen", (e) => { openPopupRef = e.popup; });
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-rd-more]");
  if (b) { e.preventDefault(); ftToggle(b); }
});

/* ============================================ map cards: popup or sheet */
const narrow = () => window.matchMedia("(max-width: 700px)").matches;
const SHEET = { el: null, ring: null, map: null, hist: false };

function sheetEl() {
  if (SHEET.el) return SHEET.el;
  const el = document.createElement("div");
  el.className = "sheet";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.innerHTML = `<div class="sheet-grab"><span class="sheet-handle"></span></div>
    <button type="button" class="sheet-x" aria-label="${esc(rt("close"))}" title="${esc(rt("close"))}">✕</button><div class="sheet-body"></div>`;
  el.querySelector(".sheet-x").addEventListener("click", () => closeSheet());
  document.body.append(el);
  SHEET.el = el;
  // swipe: down closes, up makes the sheet tall
  let y0 = null, dy = 0, fromBody = false;
  el.addEventListener("touchstart", (e) => {
    const body = el.querySelector(".sheet-body");
    fromBody = !!e.target.closest(".sheet-body");
    if (fromBody && body.scrollTop > 0) { y0 = null; return; }
    if (e.target.closest("video, iframe, .pp-media")) { y0 = null; return; }
    y0 = e.touches[0].clientY; dy = 0; el.style.transition = "none";
  }, { passive: true });
  el.addEventListener("touchmove", (e) => {
    if (y0 == null) return;
    dy = e.touches[0].clientY - y0;
    if (dy > 0) el.style.transform = `translateY(${dy}px)`;
    else if (fromBody && !el.classList.contains("tall")) el.style.transform = "";
  }, { passive: true });
  el.addEventListener("touchend", () => {
    if (y0 == null) return;
    el.style.transition = ""; el.style.transform = "";
    if (dy > 90) closeSheet();
    else if (dy < -50) { el.style.maxHeight = ""; el.classList.add("tall"); }
    y0 = null;
  });
  return el;
}

function openSheet(html, opts = {}) {
  const el = sheetEl();
  closeSheet(true);
  el.querySelector(".sheet-body").innerHTML = html;
  el.querySelector(".sheet-body").scrollTop = 0;
  el.classList.remove("tall");
  el.querySelector(".sheet-x").setAttribute("aria-label", rt("close"));
  requestAnimationFrame(() => el.classList.add("on"));
  document.documentElement.classList.add("sheet-open");
  if (!SHEET.hist) { history.pushState({ sheet: 1 }, ""); SHEET.hist = true; }
  if (opts.map && opts.at) {
    SHEET.map = opts.map;
    // mark the picked item: a ring around a dot; a pin (anchored at its tip) gets a glow on the icon itself
    const icon = opts.marker?.getElement?.();
    if (icon && opts.marker instanceof L.Marker) { icon.classList.add("is-picked"); SHEET.picked = icon; }
    else SHEET.ring = L.circleMarker(opts.at, { radius: 13, weight: 3, color: "#fff", fill: false, interactive: false, pane: opts.map.getPane("posts") ? "posts" : "overlayPane" }).addTo(opts.map);
    // The map stays usable while the sheet is open (pan, zoom, tap another dot); a tap on an empty
    // part of the map closes the sheet.
    if (!opts.map._sheetHooked) { opts.map._sheetHooked = true; opts.map.on("click", () => { if (SHEET.el?.classList.contains("on")) closeSheet(); }); }
    // Keep the picked dot visible above the sheet. The page itself never scrolls (that moved the dot
    // out of view while the map was panning); only the map moves, and only when the sheet covers the dot.
    requestAnimationFrame(() => keepDotVisible(opts.map, opts.at, el));
  }
}

function keepDotVisible(m, at, el) {
  const r = m.getContainer().getBoundingClientRect();
  const head = document.querySelector(".top")?.getBoundingClientRect().bottom || 0;
  const sheetTop = window.innerHeight - el.offsetHeight;
  const visTop = Math.max(r.top, head) + 12, visBot = Math.min(r.bottom, sheetTop) - 12;
  const p = m.latLngToContainerPoint(at), y = r.top + p.y;
  if (y >= visTop && y <= visBot) return;              // already in view: nothing moves
  if (visBot - visTop >= 24) {                         // pan the map so the dot sits in the middle of the visible part
    m.panBy([0, y - (visTop + visBot) / 2], { animate: true, duration: 0.3 });
    return;
  }
  // almost none of the map is visible above the sheet: make the sheet lower instead of moving the page
  const room = window.innerHeight - y - 28;
  if (room >= 160) el.style.maxHeight = `${Math.round(room)}px`;
}

function closeSheet(quiet) {
  const el = SHEET.el;
  if (!el || !el.classList.contains("on")) return;
  el.querySelectorAll("video").forEach((v) => { v.pause(); v._hls?.destroy(); });
  el.classList.remove("on", "tall"); el.style.maxHeight = "";
  document.documentElement.classList.remove("sheet-open");
  if (SHEET.ring) { SHEET.ring.remove(); SHEET.ring = null; }
  if (SHEET.picked) { SHEET.picked.classList.remove("is-picked"); SHEET.picked = null; }
  if (!quiet) {
    setTimeout(() => { if (!el.classList.contains("on")) el.querySelector(".sheet-body").innerHTML = ""; }, 300);
    if (SHEET.hist) { SHEET.hist = false; if (history.state?.sheet) history.back(); }
  }
}
// the phone's back button closes the sheet instead of leaving the page
window.addEventListener("popstate", () => { if (SHEET.hist) { SHEET.hist = false; closeSheet(true); closeSheet(); } });
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (SHEET.el?.classList.contains("on")) { e.stopImmediatePropagation(); closeSheet(); return; }
  // Escape also closes an open card on the map, wherever the focus is
  const m = openPopupRef?.isOpen() ? openPopupRef._map : null;
  if (m) { e.stopImmediatePropagation(); m.closePopup(); }
}, true);
window.addEventListener("hashchange", () => { if (SHEET.el?.classList.contains("on")) { SHEET.hist = false; closeSheet(true); closeSheet(); } });

// A marker whose card opens as a popup on a computer and as a sheet on a phone.
function bindCard(marker, htmlFn, popupOpts = {}) {
  marker.on("click", (e) => {
    const m = marker._map; if (!m) return;
    L.DomEvent.stop(e);
    const html = typeof htmlFn === "function" ? htmlFn() : htmlFn;
    const ll = marker.getLatLng();
    if (narrow()) { m.closePopup(); marker.closeTooltip?.(); openSheet(html, { map: m, at: ll, marker }); return; }
    hookPopups(m);
    // a DOM node, not a string: popup.update() (after "Lees meer" grows the card) would otherwise rebuild it
    const node = document.createElement("div");
    node.innerHTML = html;
    // Leaflet's own auto-pan only nudges a popup until it just fits, and a tall one then ends up cut off
    // at the top of the map. Instead the map moves so the whole card sits in the middle of the map.
    const pop = L.popup({ maxHeight: Math.max(200, m.getSize().y - 40), ...popupOpts, autoPan: false }).setLatLng(ll).setContent(node).openOn(m);
    centerPopup(pop);
  });
  return marker;
}

// Pan the map so an open popup is in the middle of the map field (computers only).
function centerPopup(pop) {
  const m = pop?._map, el = pop?.getElement?.();
  if (!m || !el || !pop.isOpen()) return;
  const r = m.getContainer().getBoundingClientRect(), b = el.getBoundingClientRect();
  const dx = (b.left + b.width / 2) - (r.left + r.width / 2), dy = (b.top + b.height / 2) - (r.top + r.height / 2);
  if (Math.abs(dx) > 4 || Math.abs(dy) > 4) m.panBy([Math.round(dx), Math.round(dy)], { animate: true, duration: 0.25 });
}

/* ============================================ 📍 from an article to its dot on the map */
// The same "my location" symbol as on Android (Material icon, Apache 2.0).
const LOC_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3A8.994 8.994 0 0 0 13 3.06V1h-2v2.06A8.994 8.994 0 0 0 3.06 11H1v2h2.06A8.994 8.994 0 0 0 11 20.94V23h2v-2.06A8.994 8.994 0 0 0 20.94 13H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z"/></svg>';
const LOC_I18N = { nl: (p) => `Toon op de kaart: ${p}`, en: (p) => `Show on the map: ${p}` };
const LOC_AREA_RX = /\b(region|oblast|province|governorate|state|krai|district|raion|county|front)\b/i;
const LOC = { want: null };

// The place an article's dot on the news map stands on (the same rule as the map itself uses).
function locPlace(it) {
  if (!it || !it.id || !(it.conflicts || []).length || !it.published) return null;
  if (Date.now() - Date.parse(it.published) > TSTEPS[TSTEPS.length - 1] * 3600e3) return null;   // older than the slider reaches
  return (it.places || []).find((p) => p.lat != null && p.type !== "other" && !LOC_AREA_RX.test(p.name)) || null;
}
function locBtn(it) {
  const p = locPlace(it);
  if (!p) return "";
  const conf = state.conflict && it.conflicts.includes(state.conflict) ? state.conflict : it.conflicts[0];
  const label = LOC_I18N[state.lang](p.name);
  return `<button type="button" class="loc-btn" data-loc="${esc(it.id)}" data-loc-c="${esc(conf)}" data-loc-t="${esc(it.published)}" title="${esc(label)}" aria-label="${esc(label)}">${LOC_SVG}</button>`;
}
// a button for any place (Algemeen pins): the handler is in general.js
function locPlaceBtn(place, attrs) {
  const label = LOC_I18N[state.lang](place.name);
  return `<button type="button" class="loc-btn" ${attrs} title="${esc(label)}" aria-label="${esc(label)}">${LOC_SVG}</button>`;
}

function locGo(b) {
  const id = b.dataset.loc, conf = b.dataset.locC, pub = b.dataset.locT;
  if (!id || !conf) return;
  if (!inWindow(pub)) {
    const age = (Date.now() - Date.parse(pub)) / 3600e3;
    const h = TSTEPS.find((s) => s >= age + 0.1) || TSTEPS[TSTEPS.length - 1];
    if (h !== TIME.h || TIME.at) { timeStop(false); TIME.h = h; localStorage.setItem("timeHours", String(h)); }
  }
  if (typeof SIT !== "undefined" && !SIT.show.posts) { SIT.show.posts = true; localStorage.setItem("sitLayers", JSON.stringify(SIT.show)); }
  LOC.want = { id, at: Date.now() };
  closeSheet();
  if (state.tab !== "news" || state.mode === "general" || state.conflict !== conf) go(`#c=${conf}`);
  else { timeApply(true); tLoadDays(() => timeApply(true)); }
  // on a phone the map is above the list: bring it into view under the header
  const mapEl = $("#map");
  if (mapEl) {
    const head = document.querySelector(".top")?.getBoundingClientRect().bottom || 0;
    const y = mapEl.getBoundingClientRect().top + window.scrollY - head - 8;
    if (mapEl.getBoundingClientRect().top < head || mapEl.getBoundingClientRect().bottom > window.innerHeight) window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
  }
  locTry();
}
// Called after the news map drew its dots: open the dot that was asked for.
function locTry() {
  const w = LOC.want;
  if (!w) return;
  if (Date.now() - w.at > 15000) { LOC.want = null; return; }
  if (typeof SV === "undefined" || !SV.news.map || !SV.news.postLayer) return;
  let hit = null;
  SV.news.postLayer.eachLayer((l) => { if (!hit && l._oid === w.id) hit = l; });
  if (!hit) return;
  LOC.want = null;
  // only once the map has finished flying to the conflict, or that flight ends somewhere else
  const m = SV.news.map;
  const open = () => {
    if (!hit._map) return;
    m.setView(hit.getLatLng(), Math.max(m.getZoom(), 8), { animate: false });
    hit.fire("click");
  };
  const busy = () => m._flyToFrame || m._animatingZoom || m._panAnim?._inProgress;
  setTimeout(() => { if (busy()) m.once("moveend", () => setTimeout(open, 30)); else open(); }, 60);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-loc]");
  if (b) { e.preventDefault(); locGo(b); }
});

/* ===================================================== time slider */
const TSTEPS = [1, 3, 6, 12, 24, 48, 168];
const TIME = {
  h: TSTEPS.includes(+localStorage.getItem("timeHours")) ? +localStorage.getItem("timeHours") : 24,
  at: null, timer: null, days: {}, loading: null, count: { news: {}, sit: {} },
};
const tStart = () => Date.now() - TIME.h * 3600e3;
const tEnd = () => TIME.at ?? Date.now();
function inWindow(iso) {
  const ts = Date.parse(iso);
  return ts >= tStart() && ts <= tEnd() + 60e3;
}
// 1 for the newest report in the window, down to 0.3 for one at the start of the period
function ageFade(iso) {
  const s = tStart(), e = tEnd(), ts = Date.parse(iso);
  return 1 - 0.7 * Math.min(1, Math.max(0, (e - ts) / Math.max(1, e - s)));
}

// News items in the chosen period: news.json, plus older days from the archive when the period is longer.
function timeItems() {
  const items = state.data?.items || [];
  const oldest = items.reduce((m, it) => (it.published < m ? it.published : m), "9999");
  const extra = [];
  if (new Date(tStart()).toISOString() < oldest) {
    const have = new Set(items.map((it) => it.id));
    for (const day of tDays(oldest)) for (const r of TIME.days[day] || []) if (!have.has(r.id)) { have.add(r.id); extra.push(r); }
  }
  return extra.length ? items.concat(extra) : items;
}
function tDays(oldest) {
  const out = [], end = (oldest || "9999").slice(0, 10);
  for (let d = new Date(tStart()); d.toISOString().slice(0, 10) <= end; d = new Date(d.getTime() + 864e5)) out.push(d.toISOString().slice(0, 10));
  return out;
}
const normArch = (r) => ({ conflicts: [], cats: [], systems: [], places: [], ...r, title_orig: r.title_orig || r.title_en, ai: true, archived: true });
// Load the archive days the period needs; calls done() once when something new arrived.
function tLoadDays(done) {
  const items = state.data?.items || [];
  const oldest = items.reduce((m, it) => (it.published < m ? it.published : m), "9999");
  if (new Date(tStart()).toISOString() >= oldest) return;
  const missing = tDays(oldest).filter((d) => !TIME.days[d]);
  if (!missing.length) return;
  const days = state.aa?.days || {};
  const p = Promise.all(missing.map(async (d) => {
    if (days[d]) { TIME.days[d] = days[d].map(normArch); return; }
    try {
      const r = await fetch(`data/archive/${d}.json`, { cache: "no-cache" });
      TIME.days[d] = r.ok ? (await r.json()).map(normArch) : [];
    } catch { TIME.days[d] = []; }
  }));
  TIME.loading = p;
  renderTimeBars();
  p.then(() => { if (TIME.loading === p) TIME.loading = null; done(); });
}

function timeBarHtml(id) {
  const i = TSTEPS.indexOf(TIME.h), playing = !!TIME.timer;
  const until = TIME.at ? ` · ${rt("tb_until", new Date(TIME.at).toLocaleString(L10(), { weekday: "short", hour: "2-digit", minute: "2-digit" }))}` : "";
  const cnt = TIME.count[id === "tb-sit" ? "sit" : "news"];
  const counts = [cnt.map != null ? rt("tb_on_map", cnt.map) : null, cnt.list != null ? rt("tb_articles", cnt.list) : null].filter(Boolean).join(" · ");
  return `<div class="tb-top">
      <span class="tb-txt">${esc(rt("tb_label"))} <b>${esc(rt("tb_last", TIME.h))}</b>${counts ? ` · <b>${esc(counts)}</b>` : ""}${esc(until)}${TIME.loading ? ` · <span class="muted">${esc(rt("tb_loading"))}</span>` : ""}</span>
      <button type="button" class="tb-play" data-tb-play aria-pressed="${playing}">${playing ? "■ " + esc(rt("tb_stop")) : "▶ " + esc(rt("tb_play"))}</button>
    </div>
    <input type="range" class="tb-range" id="${id}-range" min="0" max="${TSTEPS.length - 1}" step="1" value="${i}" aria-label="${esc(rt("tb_aria"))}" aria-valuetext="${esc(rt("tb_last", TIME.h))}" style="--p:${(i / (TSTEPS.length - 1)) * 100}%">
    <div class="tb-ticks">${TSTEPS.map((h, k) => `<button type="button" data-tb-step="${k}" class="${k === i ? "on" : ""}">${esc(rt("tb_step", h))}</button>`).join("")}</div>`;
}

function renderTimeBars() {
  const show = state.tab === "news";
  const nb = $("#time-bar");
  if (nb) {
    nb.hidden = !show;
    $(".col-map")?.classList.toggle("with-time", show);
    if (show) nb.innerHTML = timeBarHtml("tb-news");
  }
  const sb = $("#sit-time");
  if (sb) { sb.hidden = state.tab !== "situation"; if (state.tab === "situation") sb.innerHTML = timeBarHtml("tb-sit"); }
}

// What the slider changes: the dots on the map and the news list next to it
function timeApply(full) {
  // Algemeen (general.js): the news list, the bubbles per country and the pins from articles
  if (state.tab === "news" && state.mode === "general") { if (typeof genTimeApply === "function") genTimeApply(full); }
  else if (state.tab === "news") {
    if (full && typeof renderConflictNews === "function") renderConflictNews();
    if (typeof SV !== "undefined" && SV.news.map && state.conflict && SV.news.for === state.conflict) { V = SV.news; redrawPosts(); }
  } else if (state.tab === "situation" && typeof SV !== "undefined" && SV.sit.map) { V = SV.sit; redrawPosts(); }
  renderTimeBars();
}
function setHours(h) {
  if (!TSTEPS.includes(h)) return;
  timeStop(false);
  TIME.h = h; localStorage.setItem("timeHours", String(h));
  timeApply(true);
  tLoadDays(() => timeApply(true));
}

// ▶ Afspelen: walk through the period in 24 steps, the map showing everything up to that moment
function timePlay() {
  if (TIME.timer) { timeStop(true); return; }
  if (typeof SV !== "undefined") [SV.news.map, SV.sit.map].forEach((m) => m?.closePopup());
  const s = tStart(), e = Date.now(), steps = 24;
  let k = 1;
  TIME.at = s + (e - s) / steps;
  timeApply(false);
  TIME.timer = setInterval(() => {
    k++;
    if (k > steps) { timeStop(true); return; }
    TIME.at = s + ((e - s) * k) / steps;
    timeApply(false);
  }, 650);
  renderTimeBars();
}
function timeStop(redraw) {
  if (TIME.timer) clearInterval(TIME.timer);
  const was = TIME.at != null;
  TIME.timer = null; TIME.at = null;
  if (redraw && was) timeApply(false); else renderTimeBars();
}

function onTimeBar(e) {
  if (e.target.closest("[data-tb-play]")) { timePlay(); return; }
  const s = e.target.closest("[data-tb-step]");
  if (s) setHours(TSTEPS[+s.dataset.tbStep]);
}
function onTimeInput(e) {
  if (!e.target.classList.contains("tb-range")) return;
  const h = TSTEPS[+e.target.value];
  e.target.style.setProperty("--p", `${(+e.target.value / (TSTEPS.length - 1)) * 100}%`);
  if (e.type === "change" || h !== TIME.h) setHours(h);
}
["#time-bar", "#sit-time"].forEach((s) => {
  const el = $(s); if (!el) return;
  el.addEventListener("click", onTimeBar);
  el.addEventListener("change", onTimeInput);
});
window.addEventListener("hashchange", () => timeStop(false));
