"use strict";
/* Tijdlijn & trends: important events per conflict on a time axis (data/events.json: events picked by
   the model every 6 hours, strong trend signals, and status changes from news.json), with a "Nu" column
   per conflict that shows the active trend signals (data/signals.json) as small labels. Clicking a label
   opens the full signal card. Follows the selected conflict. Uses app.js helpers and TR / signalText /
   signalCard from signals.js. */

const TL = { range: 30, sel: null, shown: 12, signals: true, listOpen: false };

const TL_I18N = {
  nl: {
    title: "Tijdlijn & trends", now: "Nu · trendsignalen", no_sig: "geen signalen", other: "Overig",
    list_show: (n) => `Toon ${n} gebeurtenissen ▾`, list_hide: "Verberg gebeurtenissen ▴",
    sig_updated: "Trendsignalen bijgewerkt", no_events: "geen gebeurtenissen in deze periode",
    short: {
      news: (r) => `${r}× meer nieuws`, quiet: "veel minder nieuws", place: (p) => `brandpunt: ${p}`,
      fires: (r) => `${r}× meer branden`, spots: (n) => `${n} nieuwe brandhaarden`,
      air: "meer mil. vliegtuigen", air_key: "meer tankers/AWACS/drones",
      ships: (p, x) => `${p} ${x}`, link_fires: (p) => `branden + nieuws: ${p}`, link: "stijging op meerdere fronten",
    },
    ranges: { 7: "7 dagen", 30: "30 dagen", 0: "Alles" }, show_signals: "Eerdere signalen tonen",
    empty: "Nog geen gebeurtenissen in deze periode.", building: (d) => `De tijdlijn wordt opgebouwd sinds ${d}; elke 6 uur komen er belangrijke gebeurtenissen bij.`,
    more: "Meer gebeurtenissen", sources: "Bronnen", all: "Alle conflicten",
    kinds: { attack: "Aanval", battle: "Gevechten", escalation: "Escalatie", diplomacy: "Diplomatie", weapons: "Wapens",
             humanitarian: "Humanitair", other: "Overig", signal: "Trendsignaal", status: "Status" },
    status: (from, to) => `Status veranderd: ${from} → ${to}`,
    lanes_more: (n) => `+ ${n} conflicten`,
  },
  en: {
    title: "Timeline & trends", now: "Now · trend signals", no_sig: "no signals", other: "Other",
    list_show: (n) => `Show ${n} events ▾`, list_hide: "Hide events ▴",
    sig_updated: "Trend signals updated", no_events: "no events in this period",
    short: {
      news: (r) => `${r}× more news`, quiet: "much less news", place: (p) => `hotspot: ${p}`,
      fires: (r) => `${r}× more fires`, spots: (n) => `${n} new fire spots`,
      air: "more mil. aircraft", air_key: "more tankers/AWACS/drones",
      ships: (p, x) => `${p} ${x}`, link_fires: (p) => `fires + news: ${p}`, link: "rise on several fronts",
    },
    ranges: { 7: "7 days", 30: "30 days", 0: "All" }, show_signals: "Show earlier signals",
    empty: "No events in this period yet.", building: (d) => `The timeline is being built up since ${d}; important events are added every 6 hours.`,
    more: "More events", sources: "Sources", all: "All conflicts",
    kinds: { attack: "Attack", battle: "Fighting", escalation: "Escalation", diplomacy: "Diplomacy", weapons: "Weapons",
             humanitarian: "Humanitarian", other: "Other", signal: "Trend signal", status: "Status" },
    status: (from, to) => `Status changed: ${from} → ${to}`,
    lanes_more: (n) => `+ ${n} conflicts`,
  },
};
const tl_ = (k, ...a) => { const v = TL_I18N[state.lang][k]; return typeof v === "function" ? v(...a) : v; };
const DAY = 864e5;
const dayStart = (iso) => Date.parse(iso + "T00:00:00Z");

function tlEvents() {
  const evs = (TR.events?.events || []).filter((e) => TL.signals || e.kind !== "signal");
  // status changes (ceasefire, dormant, ended, ...) from the conflict list
  for (const c of state.data?.conflicts || []) {
    for (const h of c.status?.history || []) {
      evs.push({ id: `st-${c.key}-${h.date}`, conflict: c.key, date: h.date, kind: "status", importance: 3, from: h.from, to: h.to });
    }
  }
  return evs;
}

function tlTitle(e) {
  if (e.kind === "signal") return signalText(e.signal || {}, e.conflict)[0];
  if (e.kind === "status") return tl_("status", t("st_" + e.from), t("st_" + e.to));
  return e[`title_${state.lang}`] || e.title_en || "";
}
function tlSummary(e) {
  if (e.kind === "signal") return signalText(e.signal || {}, e.conflict)[1];
  if (e.kind === "status") return "";
  return e[`summary_${state.lang}`] || e.summary_en || "";
}

/* Active trend signals (data/signals.json) with a stable id, for the "Nu" column. */
function tlSignals() {
  return (TR.signals?.signals || []).map((s) => ({ ...s, _id: `sig:${s.kind}:${s.conflict || ""}:${s.place || ""}:${s.sub || ""}:${s.key ? 1 : 0}` }));
}

/* Short label of a signal for the "Nu" column; the full text is in the card that opens on click. */
function signalShort(s) {
  const S = TL_I18N[state.lang].short, n = (x) => num(x == null ? null : Math.round(x * 10) / 10);
  switch (s.kind) {
    case "news": return S.news(n(s.ratio));
    case "quiet": return S.quiet;
    case "place": return S.place(s.place);
    case "fires": return s.ratio ? S.fires(n(s.ratio)) : S.spots(n(s.new_spots));
    case "air": return s.key ? S.air_key : S.air;
    case "ships": {
      const pct = Math.round(Math.abs(s.change || 0) * 100);
      return S.ships(s.name?.[state.lang] || s.place || "", `${s.change < 0 ? "−" : "+"}${pct}%`);
    }
    case "link": return s.sub === "fires_news" ? S.link_fires(s.place) : S.link;
    default: return signalText(s)[0];
  }
}

function renderTimeline() {
  const box = $("#timeline");
  if (!box) return;
  if ((!TR.events && !TR.signals) || !state.data) { box.hidden = true; return; }
  box.hidden = false;
  const key = state.conflict;
  const today = dayStart(new Date().toISOString().slice(0, 10));
  const all = tlEvents().filter((e) => !key || e.conflict === key);
  const firstDay = all.length ? Math.min(...all.map((e) => dayStart(e.date))) : today;
  const start = TL.range ? today - (TL.range - 1) * DAY : Math.min(firstDay, today - 6 * DAY);
  const span = today + DAY - start;
  const evs = all.filter((e) => dayStart(e.date) >= start).sort((a, b) => b.date.localeCompare(a.date) || (b.importance || 1) - (a.importance || 1));
  const conf = Object.fromEntries(state.data.conflicts.map((c) => [c.key, c]));
  const OTHER = "_other";

  // active signals per conflict (signals without a known conflict go to an "Overig" lane)
  const sigs = tlSignals().filter((s) => !key || s.conflict === key);
  const sigPer = {};
  for (const s of sigs) (sigPer[conf[s.conflict] ? s.conflict : OTHER] ||= []).push(s);
  for (const k in sigPer) sigPer[k].sort((a, b) => (b.level || 0) - (a.level || 0));
  const sigMax = (k) => Math.max(0, ...(sigPer[k] || []).map((s) => s.level || 0));

  // lanes: one per conflict (only the selected one when a conflict is chosen);
  // conflicts with the strongest active signals first, then the busiest
  const per = {};
  for (const e of evs) (per[e.conflict] ||= []).push(e);
  const keys = new Set([...Object.keys(per).filter((k) => conf[k]), ...Object.keys(sigPer)]);
  if (key && conf[key]) keys.add(key);
  let lanes = [...keys].sort((a, b) => (a === OTHER) - (b === OTHER) || sigMax(b) - sigMax(a)
    || (sigPer[b]?.length || 0) - (sigPer[a]?.length || 0) || (per[b]?.length || 0) - (per[a]?.length || 0));
  const hiddenLanes = key ? 0 : Math.max(0, lanes.length - 10);
  if (!key) lanes = lanes.slice(0, 10);

  // ticks
  const days = Math.round(span / DAY), step = days <= 8 ? 1 : days <= 31 ? 5 : Math.ceil(days / 6);
  const ticks = [];
  for (let d = today; d >= start; d -= step * DAY) ticks.push(d);
  const pos = (ms) => ((ms - start + DAY / 2) / span * 100).toFixed(2);
  const tickLabel = (ms) => new Date(ms).toLocaleDateString(L10(), { day: "numeric", month: "short", timeZone: "UTC" });

  const nowHtml = (k) => {
    const ss = sigPer[k] || [];
    if (!ss.length) return `<div class="tl-now"><span class="muted small">${esc(tl_("no_sig"))}</span></div>`;
    return `<div class="tl-now">${ss.map((s) => `<button class="tl-sig sig-l${s.level || 1} sig-${esc(s.kind)} ${TL.sel === s._id ? "on" : ""}" data-sig="${esc(s._id)}"
      title="${esc(signalText(s)[0])}"><span aria-hidden="true">${SIG_ICON[s.kind] || "•"}</span> ${esc(signalShort(s))}</button>`).join("")}</div>`;
  };

  const laneHtml = (k) => {
    const byDay = {};
    const marks = (per[k] || []).slice().reverse().map((e) => {
      const n = (byDay[e.date] = (byDay[e.date] || 0) + 1) - 1;
      const kind = e.kind === "signal" ? `signal sig-l${e.importance}` : e.kind;
      return `<button class="tl-mark tl-${esc(kind)} tl-i${e.importance || 1} ${TL.sel === e.id ? "on" : ""}" data-ev="${esc(e.id)}"
        style="left:${pos(dayStart(e.date))}%;top:${8 + (n % 3) * 9}px" title="${esc(fmtDate(e.date) + " · " + tlTitle(e))}" aria-label="${esc(tlTitle(e))}"></button>`;
    }).join("");
    const c = conf[k];
    const name = c ? `<a class="tl-lane-name" href="#c=${esc(k)}" title="${esc(c.name[state.lang])}"><i class="dot ${esc(c.level)}"></i>${esc(c.name[state.lang])}</a>`
      : `<span class="tl-lane-name">${esc(tl_("other"))}</span>`;
    return `<div class="tl-lane">
      ${name}
      <div class="tl-track">${ticks.map((d) => `<i class="tl-grid" style="left:${pos(d)}%"></i>`).join("")}${marks}</div>
      ${nowHtml(k)}
    </div>`;
  };

  const selEv = evs.find((e) => e.id === TL.sel);
  const selSig = sigs.find((s) => s._id === TL.sel);
  const list = evs.slice(0, TL.shown);
  const since = TR.events?.events?.length ? fmtDate(TR.events.events.map((e) => e.date).sort()[0]) : null;
  const kinds = [...new Set(evs.map((e) => e.kind))];
  const b = TR.signals?.baseline || {};
  const sigBuilding = TR.signals && (b.news_days || 0) < (b.needed || 3);

  box.innerHTML = `
    <div class="section-head tl-headline">
      <h2>${esc(tl_("title"))}${key ? `: ${esc(confNameOf(key))}` : ""}</h2>
      <div class="tl-tools">
        <span class="filters tl-ranges">${[7, 30, 0].map((r) => `<button class="chip ${TL.range === r ? "on" : ""}" data-range="${r}">${esc(tl_("ranges")[r])}</button>`).join("")}</span>
        <label class="small muted tl-sigtoggle"><input type="checkbox" ${TL.signals ? "checked" : ""}> ${esc(tl_("show_signals"))}</label>
      </div>
    </div>
    <p class="muted small tl-note">${TR.signals ? `${esc(st_("intro"))} ${esc(tl_("sig_updated"))}: ${esc(ago(TR.signals.generated))}.` : ""}
      ${sigBuilding ? esc(st_("building", Math.max(1, (b.needed || 3) - (b.news_days || 0)))) : ""}
      ${since && (today - dayStart(TR.events.events.map((e) => e.date).sort()[0])) < 21 * DAY ? esc(tl_("building", since)) : ""}</p>
    ${lanes.length ? `
      <div class="tl-axis">
        <div class="tl-lane tl-ticks"><span class="tl-lane-name"></span><div class="tl-track">${ticks.map((d) => `<span class="tl-tick" style="left:${pos(d)}%">${esc(tickLabel(d))}</span>`).join("")}</div><div class="tl-now tl-now-head">${esc(tl_("now"))}</div></div>
        ${lanes.map(laneHtml).join("")}
        ${hiddenLanes ? `<p class="muted small tl-hidden">${esc(tl_("lanes_more", hiddenLanes))}</p>` : ""}
      </div>
      ${kinds.length ? `<div class="tl-legend small muted">${kinds.map((k) => `<span><i class="tl-mark tl-${esc(k === "signal" ? "signal sig-l2" : k)} tl-i2"></i>${esc(tl_("kinds")[k] || k)}</span>`).join("")}</div>` : ""}
      ${selSig ? `<div class="tl-sigdetail">${signalCard(selSig)}</div>` : ""}
      ${selEv ? `<div class="tl-detail">${tlItem(selEv, conf, key)}</div>` : ""}
      ${evs.length ? `<button class="link-btn tl-listtoggle">${esc(TL.listOpen ? tl_("list_hide") : tl_("list_show", evs.length))}</button>` : `<p class="muted small">${esc(tl_("no_events"))}</p>`}
      ${TL.listOpen && evs.length ? `<ol class="tl-list">${list.map((e) => `<li class="${TL.sel === e.id ? "on" : ""}" data-li="${esc(e.id)}">${tlItem(e, conf, key)}</li>`).join("")}</ol>
        ${evs.length > TL.shown ? `<button class="more tl-more">${esc(tl_("more"))}</button>` : ""}` : ""}`
    : `<p class="muted">${esc(tl_("empty"))}</p>`}`;
}

function tlItem(e, conf, key) {
  const srcs = e.sources || [];
  return `<div class="tl-when">${esc(fmtDate(e.date))}</div>
    <div class="tl-body">
      <div class="tl-meta"><span class="tl-kind tl-k-${esc(e.kind)}">${esc(tl_("kinds")[e.kind] || e.kind)}</span>
        ${!key && conf[e.conflict] ? `<a class="tag conflict-tag" href="#c=${esc(e.conflict)}">${esc(conf[e.conflict].name[state.lang])}</a>` : ""}
        ${e.place && e.kind !== "signal" ? `<span class="muted small">📍 ${esc(e.place)}</span>` : ""}</div>
      <div class="tl-title ${e.importance >= 3 ? "big" : ""}">${esc(tlTitle(e))}</div>
      ${tlSummary(e) ? `<p class="tl-sum">${esc(tlSummary(e))}</p>` : ""}
      ${srcs.length ? `<p class="tl-src">${esc(tl_("sources"))}: ${srcs.map((s) => `<a href="${esc(safeUrl(s.link))}" target="_blank" rel="noopener" title="${esc(s["title_" + state.lang] || s.title_en || "")}">${esc(s.source)}</a>`).join(", ")}</p>` : ""}
    </div>`;
}

document.addEventListener("click", (e) => {
  const box = $("#timeline");
  if (!box || !box.contains(e.target)) return;
  const r = e.target.closest("[data-range]");
  if (r) { TL.range = Number(r.dataset.range); TL.shown = 12; renderTimeline(); return; }
  const g = e.target.closest("[data-sig]");
  if (g) { TL.sel = TL.sel === g.dataset.sig ? null : g.dataset.sig; renderTimeline(); return; }
  if (e.target.closest(".tl-listtoggle")) { TL.listOpen = !TL.listOpen; renderTimeline(); return; }
  const m = e.target.closest("[data-ev]");
  if (m) { TL.sel = TL.sel === m.dataset.ev ? null : m.dataset.ev; renderTimeline(); return; }
  if (e.target.closest(".tl-more")) { TL.shown += 20; renderTimeline(); }
});
document.addEventListener("change", (e) => {
  if (e.target.closest(".tl-sigtoggle")) { TL.signals = e.target.checked; renderTimeline(); }
});
