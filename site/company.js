"use strict";
/* Company profile in the Algemeen view: a click on a factory pin (layer "Industrie en bases") shows the
   company in the right panel instead of the country: market value, revenue and growth, employees, the
   parent company for subsidiaries, and the weapon systems it makes with estimated numbers built and on
   order. On a phone the profile opens in the bottom sheet. Esc, "←" or a click on the empty map brings the
   country (or the overview) back.
   Data: data/companies.json (scripts/companies.py: data/companies.json kept by hand plus market value from
   Yahoo Finance and employees and revenue from Wikidata, daily). Uses helpers from app.js, countries.js,
   reader.js and general.js. */

Object.assign(I18N.nl, {
  co_back: (n) => `← ${n}`, co_overview: "Overzicht", co_loading: "Bedrijfsgegevens laden…", co_none: "Geen bedrijfsgegevens gevonden.",
  co_cap: "Beurswaarde", co_cap_1y: "1 jaar", co_cap_est: "koers × aantal aandelen", co_price_of: (d) => `koers van ${d}`,
  co_rev: (y) => `Omzet ${y}`, co_arms: (y) => `Defensie-omzet ${y}`, co_arms_chg: "groei t.o.v. vorig jaar", co_share: (p) => `${p}% van de omzet`,
  co_emp: "Medewerkers", co_parent: (n) => `Moederbedrijf: ${n}`, co_rank: (r, y) => `SIPRI Top 100: nr. ${r} (${y})`,
  co_founded: (y) => `opgericht ${y}`, co_sys: "Wapensystemen", co_built: "geleverd", co_built_ended: "gebouwd", co_order: "besteld / in productie",
  co_ended: "uit productie", co_dev: "in ontwikkeling", co_countries: (n) => `${n} landen`, co_news: "In het nieuws",
  co_leg_built: "geleverd", co_leg_order: "besteld of in productie", co_est: "~ = schatting uit openbare bronnen",
  co_src: "Bronnen", co_src_sipri: "SIPRI Top 100 (defensie-omzet en omzet in constante dollars van 2025)", co_src_yahoo: "beurskoers Yahoo Finance of Alpha Vantage",
  co_src_wd: "Wikidata (medewerkers)", co_src_counts: "aantallen: Wikipedia, Wikidata, nieuws",
  co_wiki: "Wikipedia ↗", co_private: "niet beursgenoteerd", co_open: "Bedrijfsprofiel →",
});
Object.assign(I18N.en, {
  co_back: (n) => `← ${n}`, co_overview: "Overview", co_loading: "Loading company data…", co_none: "No company data found.",
  co_cap: "Market value", co_cap_1y: "1 year", co_cap_est: "price × number of shares", co_price_of: (d) => `price of ${d}`,
  co_rev: (y) => `Revenue ${y}`, co_arms: (y) => `Arms revenue ${y}`, co_arms_chg: "growth on the year before", co_share: (p) => `${p}% of revenue`,
  co_emp: "Employees", co_parent: (n) => `Parent company: ${n}`, co_rank: (r, y) => `SIPRI Top 100: no. ${r} (${y})`,
  co_founded: (y) => `founded ${y}`, co_sys: "Weapon systems", co_built: "delivered", co_built_ended: "built", co_order: "ordered / in production",
  co_ended: "out of production", co_dev: "in development", co_countries: (n) => `${n} countries`, co_news: "In the news",
  co_leg_built: "delivered", co_leg_order: "ordered or in production", co_est: "~ = estimate from public sources",
  co_src: "Sources", co_src_sipri: "SIPRI Top 100 (arms revenue and revenue in constant 2025 dollars)", co_src_yahoo: "share price Yahoo Finance or Alpha Vantage",
  co_src_wd: "Wikidata (employees)", co_src_counts: "numbers: Wikipedia, Wikidata, news",
  co_wiki: "Wikipedia ↗", co_private: "not listed", co_open: "Company profile →",
});

const COMP = { data: null, loading: null, sel: null, marker: null };
// extra silhouettes for products that are not in the catalogue groups (same 64x48 box as SILHOUETTE in app.js)
const CO_SIL = {
  radar_ew: "M29 30h6v10h-6z M20 40h24v4H20z M10 6c14 0 26 10 26 24h-4C32 18 22 10 10 10z M14 14l16 14-2 2-16-14z M8 4h6v8H8z",
  helicopter: "M6 10h52v3H6z M30 13h4v5h-4z M14 22c0-4 6-6 14-6h8c6 0 8 3 8 7v4c0 3-3 5-8 5H24c-6 0-10-4-10-10z M44 24h16v3H44z M57 18h3v10h-3z M20 36h20v2H20z",
  submarine: "M6 26c0-5 8-8 22-8h14c10 0 16 3 16 8s-6 8-16 8H28C14 34 6 31 6 26z M30 12h10v8H30z M58 22l4-4v16l-4-4z",
  arms: "M4 22h40v5H4z M44 20h14v3H44z M12 27h6l-2 12h-6z M28 27h4v6h-4z M2 20h4v10H2z",
};

async function compLoad() {
  if (!COMP.data) {
    COMP.loading = COMP.loading || fetch("data/companies.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    COMP.data = (await COMP.loading) || { companies: {} };
  }
  return COMP.data;
}

const coL = (o, k) => o?.[`${k}_${state.lang}`] || o?.[`${k}_nl`] || "";
const coEur = (v) => v == null ? "–" : v >= 1e9 ? t("eur_bn", dec(v / 1e9, v >= 1e11 ? 0 : 1)) : `€ ${dec(v / 1e6, 0)} ${state.lang === "nl" ? "mln" : "m"}`;
const coUsdM = (m) => money(m * 1e6);
const coRevenue = (r) => {
  if (!r) return "–";
  const v = r.n, cur = r.cur;
  if (cur === "EUR") return coEur(v);
  if (cur === "USD") return money(v);
  return `${dec(v / 1e9, v >= 1e11 ? 0 : 1)} ${state.lang === "nl" ? "mld" : "bn"} ${cur}`;
};
function coChange(p) {
  if (p == null) return "";
  const up = p >= 0;
  return `<span class="co-chg ${up ? "up" : "down"}">${up ? "▲" : "▼"} ${dec(Math.abs(p), Math.abs(p) >= 10 ? 0 : 1)}%</span>`;
}
function coSpark(vals) {
  if (!vals || vals.length < 3) return "";
  const W = 120, H = 26, min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1) * W).toFixed(1)},${(H - 2 - (v - min) / span * (H - 4)).toFixed(1)}`).join(" ");
  const up = vals.at(-1) >= vals[0];
  return `<svg class="co-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${up ? "#4ade80" : "#f87171"}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}

// Tiles with the figures of one company (own or the parent's)
function coTiles(c) {
  const tiles = [], m = c.market, s = c.sipri;
  if (m?.cap_eur) {
    const src = [m.exchange, m.ticker, t("co_price_of", fmtDate(m.date)), m.cap_est ? t("co_cap_est") : ""].filter(Boolean);
    tiles.push(`<div><b>${m.cap_est ? "~" : ""}${coEur(m.cap_eur)} ${coChange(m.change_1y)}</b><small>${t("co_cap")}${m.change_1y != null ? ` · ${t("co_cap_1y")}` : ""}</small>
      ${coSpark(m.months)}<small class="co-src">${src.map(esc).join(" · ")}</small></div>`);
  }
  if (s?.total) {
    tiles.push(`<div><b>${coUsdM(s.total)}</b><small>${t("co_rev", s.year)}</small><small class="co-src">SIPRI</small></div>`);
  } else if (c.revenue) {
    tiles.push(`<div><b>${coRevenue(c.revenue)}</b><small>${t("co_rev", c.revenue.year || "")}</small><small class="co-src">Wikidata</small></div>`);
  }
  if (s?.arms) {
    tiles.push(`<div><b>${coUsdM(s.arms)} ${coChange(s.change)}</b><small>${t("co_arms", s.year)} · ${t("co_share", dec(s.share, s.share < 10 ? 1 : 0))}</small>
      <small class="co-src">SIPRI · ${t("co_arms_chg")}</small></div>`);
  }
  if (c.employees?.n) {
    tiles.push(`<div><b>${num(c.employees.n)}</b><small>${t("co_emp")}${c.employees.year ? ` ${c.employees.year}` : ""}</small><small class="co-src">Wikidata</small></div>`);
  }
  return tiles.length ? `<div class="g-kv co-kv">${tiles.join("")}</div>` : "";
}

function coIcon(p) {
  // the photo of a catalogue system, over a silhouette of its kind (shown when there is no photo or it fails)
  const s = p.sys && (state.systems?.systems || []).find((x) => x.id === p.sys);
  const path = CO_SIL[p.sub] || (typeof SILHOUETTE !== "undefined" && typeof sysGroupOf === "function" && state.systems ? SILHOUETTE[sysGroupOf(p.sub)] : null) || CO_SIL.arms;
  return `<span class="co-ico"><svg viewBox="0 0 64 48" aria-hidden="true"><path d="${path}" fill="currentColor"/></svg>${s?.image?.thumb
    ? `<img src="${esc(safeUrl(s.image.thumb))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}</span>`;
}

function coProduct(p) {
  const known = p.sys && (state.systems?.systems || []).some((x) => x.id === p.sys);
  const name = known ? `<a href="#systeem/${esc(p.sys)}">${esc(p.name)}</a>` : esc(p.name);
  const unit = coL(p, "unit");
  const lines = [];
  if (p.built) lines.push(`<span class="co-n"><i class="co-dot ${p.status === "ended" ? "x" : "g"}"></i><b>${esc(p.built)}</b> ${unit ? esc(unit) + " " : ""}${t(p.status === "ended" ? "co_built_ended" : "co_built")}</span>`);
  if (p.order) lines.push(`<span class="co-n"><i class="co-dot o"></i><b>${esc(p.order)}</b> ${t("co_order")}</span>`);
  if (p.status === "ended") lines.push(`<span class="co-n muted">${t("co_ended")}</span>`);
  if (p.status === "dev") lines.push(`<span class="co-n"><i class="co-dot b"></i>${t("co_dev")}</span>`);
  if (p.countries) lines.push(`<span class="co-n muted">${t("co_countries", p.countries)}</span>`);
  const note = coL(p, "note");
  return `<li class="co-sys ${p.status === "ended" ? "ended" : ""}">${coIcon(p)}
    <div class="co-sys-main"><div class="co-sys-name">${name}</div><div class="co-sys-type">${esc(coL(p, "type"))}${note ? ` · ${esc(note)}` : ""}</div></div>
    <div class="co-sys-n">${lines.join("")}</div></li>`;
}

function companyHtml(place) {
  const all = COMP.data?.companies || {};
  const c = all[place.company];
  if (!c) return `<div class="co-prof"><p class="muted">${t(COMP.data ? "co_none" : "co_loading")}</p></div>`;
  const parent = c.parent ? all[c.parent] : null;
  const own = place.systems || [];
  // the systems of this site first (from the pin), then the rest of the company's products
  const products = [...(c.products || [])].sort((a, b) => (own.includes(b.sys) ? 1 : 0) - (own.includes(a.sys) ? 1 : 0));
  const near = (a) => a && Math.abs(a.lat - place.lat) < 0.02 && Math.abs(a.lon - place.lon) < 0.02;
  const arts = (GEN.data ? genArticles(null) : [])
    .filter((it) => it.place && (it.place.name === place.name || near(it.place)))
    .sort((a, b) => b.published.localeCompare(a.published)).slice(0, 4);
  const back = state.gcountry ? gName(state.gcountry) : t("co_overview");
  const listed = !!c.market;
  const chips = [
    c.owner_nl ? `<span class="chip co-owner ${parent ? "co-parent" : ""}">${esc(coL(c, "owner"))}</span>` : "",
    !listed && !c.ticker && !parent ? `<span class="chip">${t("co_private")}</span>` : "",
    c.sipri ? `<span class="chip">${t("co_rank", c.sipri.rank, c.sipri.year)}</span>` : "",
    c.founded ? `<span class="chip">${t("co_founded", esc(c.founded))}</span>` : "",
    c.wiki ? `<a class="g-site" href="https://en.wikipedia.org/wiki/${encodeURIComponent(c.wiki)}" target="_blank" rel="noopener">${t("co_wiki")}</a>` : "",
  ].join("");
  const ownTiles = coTiles(c);
  const srcs = [c.sipri || parent?.sipri ? t("co_src_sipri") : "", c.market || parent?.market ? t("co_src_yahoo") : "",
    c.employees || parent?.employees ? t("co_src_wd") : "", products.length ? t("co_src_counts") : ""].filter(Boolean);
  return `<div class="co-prof">
    <a class="co-back" href="#" data-co-back>${esc(t("co_back", back))}</a>
    <div class="co-head"><span class="co-logo" aria-hidden="true">${esc(c.name.replace(/^[^A-Za-zÀ-ž]+/, "").slice(0, 1))}</span>
      <div><h3>${gFlag(place.iso2)} ${esc(c.name)}</h3><div class="muted small">🏭 ${esc(coL(c, "about"))} · 📍 ${esc(place.name.includes(", ") ? place.name.split(", ").pop() : place.name)}</div></div></div>
    <div class="g-prof-head co-chips">${chips}</div>
    ${ownTiles}
    ${parent ? `<h4 class="co-h co-parent-h">${esc(t("co_parent", parent.name))}${parent.market ? ` <span class="muted small">${esc(parent.market.exchange || "")} · ${esc(parent.market.ticker)}</span>` : ""}</h4>
      ${coTiles(parent) || `<p class="muted small">${esc(coL(parent, "owner") || coL(parent, "about"))}</p>`}` : ""}
    ${products.length ? `<h4 class="co-h">${t("co_sys")}<span class="co-leg"><i class="co-dot g"></i>${t("co_leg_built")} <i class="co-dot o"></i>${t("co_leg_order")}</span></h4>
      <ul class="co-sys-list">${products.map(coProduct).join("")}</ul>
      <p class="muted small">${t("co_est")}</p>` : ""}
    ${arts.length ? `<h4 class="co-h">${t("co_news")}</h4>${arts.map((it) => `<p class="co-art"><a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${esc(gTitle(it))}</a><br><span class="muted small">${esc(it.source)} · ${ago(it.published)}</span></p>`).join("")}` : ""}
    <p class="src co-foot">${t("co_src")}: ${srcs.map(esc).join(" · ")}${COMP.data?.generated ? ` · ${fmtDate(COMP.data.generated)}` : ""}</p>
  </div>`;
}

/* ------------------------------------------------------------------ open and close */
function coMark(marker) {
  COMP.marker?.getElement?.()?.classList.remove("is-picked");
  COMP.marker = marker || null;
  marker?.getElement?.()?.classList.add("is-picked");
}

async function openCompany(place, marker) {
  map.closePopup();
  if (narrow()) {
    await compLoad();
    openSheet(companyHtml(place), { map, at: marker.getLatLng(), marker });
    return;
  }
  COMP.sel = { place, for: state.gcountry };
  coMark(marker);
  $("#panel").innerHTML = companyHtml(place);
  if (!COMP.data) { await compLoad(); if (COMP.sel?.place === place) $("#panel").innerHTML = companyHtml(place); }
  $("#panel").scrollTop = 0;
}

function closeCompany() {
  if (!COMP.sel) return;
  COMP.sel = null;
  coMark(null);
  if (state.tab === "news" && state.mode === "general") genPanel();
}

// the right panel shows the company while one is picked (and the view has not moved to another country)
{
  const base = genPanel;
  genPanel = function () {
    if (COMP.sel && (state.mode !== "general" || COMP.sel.for !== state.gcountry)) { COMP.sel = null; coMark(null); }
    if (COMP.sel) { $("#panel").innerHTML = companyHtml(COMP.sel.place); return; }
    base();
  };
}

// called by genDrawPins for a factory pin with a company profile
function companyPin(p, marker) {
  marker.on("click", (e) => { L.DomEvent.stop(e); openCompany(p, marker); });
  // pins are redrawn on zoom: keep the glow on the picked one
  if (COMP.sel?.place.name === p.name) { marker.once("add", () => coMark(marker)); }
  return marker;
}

// An article pin on the same spot as a factory covers its pin: its card links to the company profile
function factoryAt(place) {
  const near = (p) => Math.abs(p.lat - place.lat) < 0.02 && Math.abs(p.lon - place.lon) < 0.02;
  return (GEN.data?.places || []).find((p) => p.company && (p.name === place.name || near(p))) || null;
}
function companyLink(place) {
  const f = factoryAt(place);
  return f ? `<p><a class="chip" href="#" data-co-open="${esc(f.name)}">🏭 ${esc(t("co_open"))}</a></p>` : "";
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-co-open]"); if (!a) return;
  e.preventDefault();
  const f = (GEN.data?.places || []).find((p) => p.name === a.dataset.coOpen); if (!f) return;
  if (typeof closeSheet === "function") closeSheet(true);
  if (!GEN.show.places) { GEN.show.places = true; localStorage.setItem("genLayers", JSON.stringify(GEN.show)); genLayersBar(); genDrawPins(); }
  let mk = null;
  GEN.pins?.eachLayer((l) => { if (!mk && l.getLatLng && l.getTooltip && (l.getTooltip()?.getContent() || "").startsWith(f.name)) mk = l; });
  if (mk) openCompany(f, mk);
});

$("#panel").addEventListener("click", (e) => {
  if (!e.target.closest("[data-co-back]")) return;
  e.preventDefault();
  closeCompany();
});
document.addEventListener("click", (e) => {  // the back link in the phone sheet
  if (!e.target.closest(".sheet [data-co-back]")) return;
  e.preventDefault();
  if (typeof closeSheet === "function") closeSheet();
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !COMP.sel || e.target.closest("input, select, textarea")) return;
  e.stopImmediatePropagation();
  closeCompany();
}, true);
// a click on an empty part of the map also brings the country back
function companyMapHook() {
  if (typeof map === "undefined" || !map || map._coHooked) return;
  map._coHooked = true;
  map.on("click", () => { if (COMP.sel && state.mode === "general") closeCompany(); });
}
