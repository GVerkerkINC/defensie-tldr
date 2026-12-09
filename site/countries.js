"use strict";
/* Landen: per country the defence budget, armed forces, arms transfers, alliances, weapon systems,
   conflicts and (for Ukraine and its donors) Kiel support figures. Data: data/countries.json (weekly,
   scripts/reference.py). Uses the helpers and state from app.js ($, t, esc, state, flag, ...). */

Object.assign(I18N.nl, {
  cty_title: "Landen",
  cty_intro: "Krijgsmacht, defensiebudget, wapenhandel en bondgenootschappen per land. Klik op een land voor details.",
  cty_all: "Alle landen", cty_none: "Geen landen gevonden.", cty_back: "← Alle landen",
  cty_sort_budget: "Sorteer op budget", cty_sort_gdp: "Sorteer op % bbp", cty_sort_name: "Sorteer op naam",
  cty_budget: "Defensiebudget", cty_gdp: "van het bbp", cty_personnel: "Militairen", cty_alliances: "Bondgenootschappen",
  cty_budget_h: "Defensie-uitgaven", cty_arms_h: "Wapenhandel", cty_imports: "Invoer", cty_exports: "Uitvoer",
  cty_tiv_note: "SIPRI trend-indicatorwaarden (TIV, miljoenen): een maat voor de hoeveelheid geleverde wapens, geen verkoopprijs. Totaal over de laatste 5 jaar met gegevens.",
  cty_const: (y) => `Constante dollars van ${y} (gecorrigeerd voor inflatie).`,
  cty_conflicts: "Betrokken bij conflicten", cty_side: (n) => `kant ${n}`,
  cty_sys_made: "Eigen wapensystemen", cty_sys_used: "Gebruikt deze systemen", cty_sys_ordered: "Besteld", cty_sys_former: "Vroeger gebruikt",
  cty_sys_none: "Geen systemen uit de catalogus gevonden.",
  cty_kiel_given: "Steun aan Oekraïne", cty_kiel_received: "Ontvangen steun (toezeggingen)",
  cty_mil: "Militair", cty_fin: "Financieel", cty_hum: "Humanitair", cty_other: "Overig", cty_top_donors: "Grootste donoren",
  cty_kiel_note: (r) => `Toezeggingen in miljarden euro sinds januari 2022, volgens de Kiel Ukraine Support Tracker${r ? ` (release ${r})` : ""}.`,
  cty_news: "Recent nieuws", cty_nodata: "Cijfers worden wekelijks opgehaald en zijn er nog niet.",
  cty_sources: "Bronnen", cty_updated: "bijgewerkt",
  bn: (x) => `$ ${x} mld`, mn: (x) => `$ ${x} mln`, eur_bn: (x) => `€ ${x} mld`,
});
Object.assign(I18N.en, {
  cty_title: "Countries",
  cty_intro: "Armed forces, defence budget, arms trade and alliances per country. Click a country for details.",
  cty_all: "All countries", cty_none: "No countries found.", cty_back: "← All countries",
  cty_sort_budget: "Sort by budget", cty_sort_gdp: "Sort by % GDP", cty_sort_name: "Sort by name",
  cty_budget: "Defence budget", cty_gdp: "of GDP", cty_personnel: "Armed forces personnel", cty_alliances: "Alliances",
  cty_budget_h: "Military expenditure", cty_arms_h: "Arms trade", cty_imports: "Imports", cty_exports: "Exports",
  cty_tiv_note: "SIPRI trend-indicator values (TIV, millions): a measure of the volume of arms delivered, not a sales price. Total over the last 5 years with data.",
  cty_const: (y) => `Constant ${y} US dollars (adjusted for inflation).`,
  cty_conflicts: "Involved in conflicts", cty_side: (n) => `side ${n}`,
  cty_sys_made: "Own weapon systems", cty_sys_used: "Uses these systems", cty_sys_ordered: "Ordered", cty_sys_former: "Used to operate",
  cty_sys_none: "No systems from the catalogue found.",
  cty_kiel_given: "Support for Ukraine", cty_kiel_received: "Support received (commitments)",
  cty_mil: "Military", cty_fin: "Financial", cty_hum: "Humanitarian", cty_other: "Other", cty_top_donors: "Largest donors",
  cty_kiel_note: (r) => `Commitments in billion euro since January 2022, from the Kiel Ukraine Support Tracker${r ? ` (release ${r})` : ""}.`,
  cty_news: "Recent news", cty_nodata: "Figures are fetched weekly and are not in yet.",
  cty_sources: "Sources", cty_updated: "updated",
  bn: (x) => `$${x} bn`, mn: (x) => `$${x} m`, eur_bn: (x) => `€${x} bn`,
});

const CTY = { data: null, loading: null, q: "", sort: "budget" };
const last = (s) => (s && s.length ? s[s.length - 1] : null);
const dec = (x, d = 1) => Number(x).toLocaleString(L10(), { minimumFractionDigits: d, maximumFractionDigits: d });
const money = (usd) => usd == null ? "–" : usd >= 1e9 ? t("bn", dec(usd / 1e9, usd >= 1e11 ? 0 : 1)) : t("mn", dec(usd / 1e6, 0));
const ctyName = (iso) => countryName(iso);
const allianceName = (k) => CTY.data?.alliances?.[k]?.[state.lang] || k;

async function loadCountries() {
  if (!CTY.data) {
    CTY.loading = CTY.loading || fetch("data/countries.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    CTY.data = (await CTY.loading) || { countries: [], alliances: {}, sources: {} };
  }
  return CTY.data;
}

async function renderCountries() {
  await loadCountries();
  if (state.tab !== "countries") return;
  if (state.country) return renderCountryDetail();
  $("#cty-list-view").hidden = false; $("#cty-detail").hidden = true;
  const D = CTY.data, A = state.ctyAlliance;
  $("#cty-search").placeholder = t("search");
  $("#cty-sort").innerHTML = ["budget", "gdp", "name"].map((k) => `<option value="${k}" ${CTY.sort === k ? "selected" : ""}>${esc(t("cty_sort_" + k))}</option>`).join("");
  const used = Object.keys(D.alliances).filter((k) => D.countries.some((c) => c.alliances.includes(k)));
  $("#cty-alliances").innerHTML = [`<a class="chip ${!A ? "on" : ""}" href="#landen">${t("cty_all")}</a>`,
    ...used.map((k) => `<a class="chip ${A === k ? "on" : ""}" href="#landen/a=${esc(k)}">${esc(allianceName(k))}<small>${D.countries.filter((c) => c.alliances.includes(k)).length}</small></a>`)].join("");
  renderCountryGrid();
  const S = D.sources || {};
  $("#cty-sources").innerHTML = Object.values(S).length
    ? `${t("cty_sources")}: ${Object.values(S).map((s) => `<a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">${esc(s.name)}</a>${s.via ? ` (via ${esc(s.via)})` : ""}`).join(" · ")}${D.updated ? ` · ${t("cty_updated")} ${fmtDate(D.updated)}` : ""}`
    : esc(t("cty_nodata"));
}

function renderCountryGrid() {
  const D = CTY.data, A = state.ctyAlliance, q = CTY.q.trim().toLowerCase();
  const confOf = countryConflicts();
  let list = D.countries.filter((c) => (!A || c.alliances.includes(A)) &&
    (!q || `${ctyName(c.iso2)} ${c.iso2} ${c.iso3}`.toLowerCase().includes(q)));
  const by = {
    budget: (a, b) => ((last(b.milex) || [0, -1])[1]) - ((last(a.milex) || [0, -1])[1]),
    gdp: (a, b) => ((last(b.milex_gdp) || [0, -1])[1]) - ((last(a.milex_gdp) || [0, -1])[1]),
    name: (a, b) => ctyName(a.iso2).localeCompare(ctyName(b.iso2), state.lang),
  };
  list = list.sort((a, b) => by[CTY.sort](a, b) || by.name(a, b));
  $("#cty-grid").innerHTML = list.length ? list.map((c) => {
    const m = last(c.milex), g = last(c.milex_gdp), confs = confOf[c.iso2] || [];
    return `<a class="cty-tile" href="#land/${esc(c.iso2)}">
      <div class="cty-name"><span class="fi fi-${esc(c.iso2)}"></span><b>${esc(ctyName(c.iso2))}</b>
        ${confs.map((x) => `<i class="dot ${esc(x.level)}" title="${esc(x.name[state.lang])}"></i>`).join("")}</div>
      <div class="cty-nums"><span>${money(m?.[1])}${m ? ` <span class="muted small">${m[0]}</span>` : ""}</span>
        ${g ? `<span class="muted">${dec(g[1])}% ${t("cty_gdp")}</span>` : ""}</div>
      <div class="cty-badges">${c.alliances.slice(0, 4).map((k) => `<span class="badge">${esc(allianceName(k))}</span>`).join("")}</div>
    </a>`;
  }).join("") : `<p class="empty">${t("cty_none")}</p>`;
}

function countryConflicts() {
  const out = {};
  for (const c of state.data?.conflicts || []) {
    const isos = new Set([...(c.sides || []).flat().map((p) => p.flag).filter(Boolean), ...(c.countries || [])]);
    for (const iso of isos) (out[iso] = out[iso] || []).push(c);
  }
  return out;
}

function bars(pts, color, fmt) {
  if (!pts || !pts.length) return "";
  const W = 600, H = 90, max = Math.max(1, ...pts.map((p) => p[1])), bw = W / pts.length;
  return `<svg class="cty-bars" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${pts.map(([y, v], i) =>
    `<rect x="${(i * bw + 1).toFixed(1)}" y="${(H - v / max * H).toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${(v / max * H).toFixed(1)}" fill="${color}"><title>${y}: ${esc(fmt(v))}</title></rect>`).join("")}</svg>
    <div class="spark-axis"><span>${pts[0][0]}</span><span>${pts.at(-1)[0]}</span></div>`;
}

function systemsFor(iso) {
  const S = state.systems?.systems || [];
  const made = [], used = [], ordered = [], former = [];
  for (const s of S) {
    if (s.origin === iso) made.push(s);
    const op = (s.detail?.operators || []).find((o) => o.iso2 === iso);
    const wop = (s.wd?.operators || []).find((o) => o.iso2 === iso);
    const inConflict = Object.values(s.used_in || {}).some((l) => l.includes(iso));
    if (op?.status === "ordered") ordered.push(s);
    else if ((op && op.status !== "former") || (!op && wop && !wop.former) || inConflict) { if (s.origin !== iso) used.push(s); }
    else if (op?.status === "former" || wop?.former) former.push(s);
  }
  return { made, used, ordered, former };
}
const sysChips = (list) => `<div class="chips-row">${list.map((s) => `<a class="chip" href="#systeem/${esc(s.id)}">${flag(s.origin)}${esc(s.name)}</a>`).join("")}</div>`;

function renderCountryDetail() {
  $("#cty-list-view").hidden = true; $("#cty-detail").hidden = false;
  const D = CTY.data, iso = state.country, L = state.lang;
  const c = D.countries.find((x) => x.iso2 === iso) || { iso2: iso, alliances: [] };
  const m = last(c.milex), g = last(c.milex_gdp), p = last(c.personnel);
  const confs = countryConflicts()[iso] || [];
  const sys = systemsFor(iso);
  const unit = D.sources?.milex?.unit || "", constYear = (unit.match(/constant (\d{4})/) || [])[1];
  const sum5 = (s) => (s || []).slice(-5).reduce((a, [, v]) => a + v, 0);
  const kiel = c.kiel_given, rec = c.kiel_received;
  const kielRows = (k) => [["military", "cty_mil"], ["financial", "cty_fin"], ["humanitarian", "cty_hum"], ["other", "cty_other"]]
    .filter(([key]) => k[key]).map(([key, lab]) => `<tr><td>${t(lab)}</td><td>${t("eur_bn", dec(k[key], 1))}</td></tr>`).join("");
  const names = [countryName(iso)];
  try { names.push(new Intl.DisplayNames(["en"], { type: "region" }).of(iso.toUpperCase()), new Intl.DisplayNames(["nl"], { type: "region" }).of(iso.toUpperCase())); } catch { /* ignore */ }
  const rx = new RegExp(`\\b(${[...new Set(names)].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "i");
  const news = (state.data?.items || []).filter((it) => rx.test(`${it.title_orig} ${it.title_nl || ""} ${it.title_en || ""}`)).slice(0, 8);

  $("#cty-detail").innerHTML = `
    <a class="link-btn" href="${state.ctyAlliance ? `#landen/a=${esc(state.ctyAlliance)}` : "#landen"}">${t("cty_back")}</a>
    <div class="cty-head"><span class="fi fi-${esc(iso)} cty-flag"></span><h1>${esc(countryName(iso))}</h1></div>
    <div class="facts-row">
      <span><span class="k">${t("cty_budget")}</span> ${money(m?.[1])}${m ? ` <span class="muted small">(${m[0]})</span>` : ""}</span>
      ${g ? `<span>${dec(g[1])}% ${t("cty_gdp")} <span class="muted small">(${g[0]})</span></span>` : ""}
      ${p ? `<span><span class="k">${t("cty_personnel")}</span> ${num(p[1])} <span class="muted small">(${p[0]})</span></span>` : ""}
    </div>
    ${c.alliances.length ? `<h3>${t("cty_alliances")}</h3><div class="chips-row">${c.alliances.map((k) => {
      const note = D.alliances[k]?.note?.[iso]?.[L];
      return `<a class="chip" href="#landen/a=${esc(k)}">${esc(allianceName(k))}${note ? ` <small>${esc(note)}</small>` : ""}</a>`;
    }).join("")}</div>` : ""}
    <div class="cty-cols">
      <section class="panel">
        <h3>${t("cty_budget_h")}</h3>
        ${c.milex?.length ? `${bars(c.milex, "#6fb37a", money)}
          ${c.milex_gdp?.length ? `<table class="stats"><tbody>${c.milex_gdp.slice(-5).reverse().map(([y, v]) => {
            const mm = (c.milex || []).find((x) => x[0] === y);
            return `<tr><td>${y}</td><td>${money(mm?.[1])}</td><td>${dec(v)}%</td></tr>`;
          }).join("")}</tbody></table>` : ""}
          <p class="src">${constYear ? esc(t("cty_const", constYear)) + " " : ""}SIPRI Military Expenditure Database.</p>` : `<p class="muted small">${t("cty_nodata")}</p>`}
      </section>
      <section class="panel">
        <h3>${t("cty_arms_h")}</h3>
        ${c.arms_imports?.length || c.arms_exports?.length ? `
          <div class="cty-arms"><div><b>${t("cty_imports")}</b> <span class="muted">${num(Math.round(sum5(c.arms_imports)))}</span>${bars(c.arms_imports, "#4fa3ff", (v) => num(Math.round(v)))}</div>
          <div><b>${t("cty_exports")}</b> <span class="muted">${num(Math.round(sum5(c.arms_exports)))}</span>${bars(c.arms_exports, "#e0a030", (v) => num(Math.round(v)))}</div></div>
          <p class="src">${t("cty_tiv_note")}</p>` : `<p class="muted small">${t("cty_nodata")}</p>`}
      </section>
    </div>
    ${confs.length ? `<h3>${t("cty_conflicts")}</h3><div class="chips-row">${confs.map((x) => `<a class="chip" href="#c=${esc(x.key)}"><i class="dot ${esc(x.level)}"></i>${esc(x.name[L])}</a>`).join("")}</div>` : ""}
    <h3>${t("cty_sys_made")}</h3>${sys.made.length ? sysChips(sys.made) : `<p class="muted small">${t("cty_sys_none")}</p>`}
    ${sys.used.length ? `<h3>${t("cty_sys_used")}</h3>${sysChips(sys.used)}` : ""}
    ${sys.ordered.length ? `<h3>${t("cty_sys_ordered")}</h3>${sysChips(sys.ordered)}` : ""}
    ${sys.former.length ? `<h3>${t("cty_sys_former")}</h3>${sysChips(sys.former)}` : ""}
    ${kiel ? `<h3>${t("cty_kiel_given")}</h3><table class="stats cty-kiel"><tbody>${kielRows(kiel)}</tbody></table>
      <p class="src">${esc(t("cty_kiel_note", D.sources?.kiel?.release))}</p>` : ""}
    ${rec ? `<h3>${t("cty_kiel_received")}</h3><div class="cty-cols"><table class="stats cty-kiel"><tbody>${kielRows(rec.total)}</tbody></table>
      <div><h4>${t("cty_top_donors")}</h4><ol class="rank">${rec.top.map((d) => `<li>${d.iso2 ? `<a href="#land/${esc(d.iso2)}">${flag(d.iso2)} ${esc(countryName(d.iso2))}</a>` : esc(d.donor)}<span>${t("eur_bn", dec(d.bn_eur, 1))}</span></li>`).join("")}</ol></div></div>
      <p class="src">${esc(t("cty_kiel_note", D.sources?.kiel?.release))}</p>` : ""}
    ${news.length ? `<h3>${t("cty_news")}</h3><ul class="art-list">${news.map((it) => `<li><a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${esc(title(it))}</a> <span class="muted small">${esc(it.source)} · ${ago(it.published)}</span></li>`).join("")}</ul>` : ""}`;
}

$("#cty-search").addEventListener("input", (e) => { CTY.q = e.target.value; renderCountryGrid(); });
$("#cty-sort").addEventListener("change", (e) => { CTY.sort = e.target.value; renderCountryGrid(); });
