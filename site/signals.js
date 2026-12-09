"use strict";
/* Trendsignalen: sudden increases in news, fires or aircraft per conflict or area, compared with the
   normal level of the last 7 days (data/signals.json, made by scripts/signals.py after every build).
   Uses the helpers and state from app.js. Hooks into renderNewsPage, like the other add-on files. */

const TR = { signals: null, events: null, loading: null, showAll: false };

const SIG_I18N = {
  nl: {
    title: "Trendsignalen", intro: "Plotselinge toename ten opzichte van het normaalbeeld van de afgelopen 7 dagen.",
    all: (n) => `Toon alle ${n}`, fewer: "Minder tonen", none: "Op dit moment geen opvallende stijgingen.",
    none_c: (c) => `Geen opvallende stijgingen voor ${c}.`,
    building: (n) => `Het normaalbeeld voor nieuwsberichten wordt nog opgebouwd (nog ongeveer ${n} ${n === 1 ? "dag" : "dagen"}). Branden en vliegtuigen tellen al mee.`,
    lv: ["", "Opvallend", "Sterk", "Zeer sterk"],
    on_map: "Bekijk op de kaart", news_c: "Nieuws over dit conflict",
    news: (c, r) => `${c}: ${r}× meer berichten dan normaal`,
    news_d: (n, m, s) => `${n} berichten in 24 uur (normaal ±${m}), uit ${s} bronnen.`,
    quiet: (c) => `${c}: veel minder berichten dan normaal`,
    quiet_d: (n, m) => `${n} berichten in 24 uur (normaal ±${m}). Kan wijzen op een rustiger fase, of op een probleem met de bronnen.`,
    place: (p) => `Nieuw brandpunt in het nieuws: ${p}`,
    place_d: (n, s, m) => `${n} berichten uit ${s} bronnen in 24 uur; daarvoor gemiddeld ${m} per dag.`,
    fires: (c, r) => `${c}: ${r}× meer branden dan normaal`,
    fires_spots: (c, n) => `${c}: ${n} branden op plekken die normaal niet branden`,
    fires_d: (n, m) => `${n} branden in 24 uur (normaal ±${m}).`,
    spots_d: (n) => ` ${n} daarvan op plekken die de afgelopen 2 weken niet brandden.`,
    seasonal: " Veel landbouw- en bosbranden in dit gebied: met voorzichtigheid lezen.",
    air: (c) => `${c}: meer militaire vliegtuigen dan normaal`,
    air_key: (c) => `${c}: meer tankers, AWACS, verkenners of drones dan normaal`,
    air_d: (n, m) => `${n} nu in het gebied (normaal ±${m}). Alleen toestellen met transponder aan zijn zichtbaar.`,
    ships_drop: (p, x) => `${p}: ${x}% minder scheepvaart`,
    ships_rise: (p, x) => `${p}: ${x}% meer scheepvaart`,
    ships_d: (n, m, b, d) => `Gemiddeld ${n} schepen per dag in de laatste 7 dagen, tegen ${m} ${b === "ly" ? "in dezelfde week vorig jaar" : "in de 4 weken daarvoor"}. Gegevens tot en met ${d} (IMF PortWatch).`,
    link_fires: (p) => `Verband: nieuwe branden bij ${p}`,
    link_fires_d: (f, p, a) => `${f} ${f === 1 ? "brand" : "branden"} op plekken die normaal niet branden, vlak bij ${p}, waar ${a} ${a === 1 ? "bericht" : "berichten"} over ${a === 1 ? "gaat" : "gaan"} (laatste 48 uur).`,
    link_together: (c) => `Verband: ${c} laat op meerdere fronten een stijging zien`,
    link_together_d: (k) => `Tegelijk meer ${k}.`,
    kinds: { news: "nieuwsberichten", fires: "branden", air: "militaire vliegtuigen", place: "nieuwe brandpunten in het nieuws" },
    and: "en", trend14: "Berichten per dag, 14 dagen", fires14: "Branden per dag, 14 dagen",
  },
  en: {
    title: "Trend signals", intro: "Sudden increases compared with the normal level of the last 7 days.",
    all: (n) => `Show all ${n}`, fewer: "Show fewer", none: "No notable increases right now.",
    none_c: (c) => `No notable increases for ${c}.`,
    building: (n) => `The normal level for news is still being built up (about ${n} more ${n === 1 ? "day" : "days"}). Fires and aircraft already count.`,
    lv: ["", "Notable", "Strong", "Very strong"],
    on_map: "Show on the map", news_c: "News on this conflict",
    news: (c, r) => `${c}: ${r}× more reports than normal`,
    news_d: (n, m, s) => `${n} reports in 24 hours (normally ±${m}), from ${s} sources.`,
    quiet: (c) => `${c}: far fewer reports than normal`,
    quiet_d: (n, m) => `${n} reports in 24 hours (normally ±${m}). May mean a quieter phase, or a problem with the sources.`,
    place: (p) => `New hotspot in the news: ${p}`,
    place_d: (n, s, m) => `${n} reports from ${s} sources in 24 hours; before that ${m} a day on average.`,
    fires: (c, r) => `${c}: ${r}× more fires than normal`,
    fires_spots: (c, n) => `${c}: ${n} fires on spots that normally don't burn`,
    fires_d: (n, m) => `${n} fires in 24 hours (normally ±${m}).`,
    spots_d: (n) => ` ${n} of them on spots that did not burn in the last 2 weeks.`,
    seasonal: " Many farmland and bush fires in this area: read with care.",
    air: (c) => `${c}: more military aircraft than normal`,
    air_key: (c) => `${c}: more tankers, AWACS, reconnaissance aircraft or drones than normal`,
    air_d: (n, m) => `${n} in the area now (normally ±${m}). Only aircraft with their transponder on are visible.`,
    ships_drop: (p, x) => `${p}: ${x}% less shipping`,
    ships_rise: (p, x) => `${p}: ${x}% more shipping`,
    ships_d: (n, m, b, d) => `On average ${n} ships a day over the last 7 days, against ${m} ${b === "ly" ? "in the same week last year" : "in the 4 weeks before"}. Data up to ${d} (IMF PortWatch).`,
    link_fires: (p) => `Connection: new fires near ${p}`,
    link_fires_d: (f, p, a) => `${f} ${f === 1 ? "fire" : "fires"} on spots that normally don't burn, close to ${p}, which ${a} ${a === 1 ? "report is" : "reports are"} about (last 48 hours).`,
    link_together: (c) => `Connection: ${c} is rising on several fronts`,
    link_together_d: (k) => `More ${k} at the same time.`,
    kinds: { news: "news reports", fires: "fires", air: "military aircraft", place: "new hotspots in the news" },
    and: "and", trend14: "Reports per day, 14 days", fires14: "Fires per day, 14 days",
  },
};
const st_ = (k, ...a) => { const v = SIG_I18N[state.lang][k]; return typeof v === "function" ? v(...a) : v; };
const SIG_ICON = { news: "📰", quiet: "🔕", place: "📍", fires: "🔥", air: "✈️", ships: "⚓", link: "🔗" };

async function loadTrends(force) {
  if (TR.loading && !force) return TR.loading;
  const get = (p) => fetch(`${p}?t=${Date.now()}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  TR.loading = Promise.all([get("data/signals.json"), get("data/events.json")]).then(([s, e]) => {
    const changed = (s?.generated || "") !== (TR.signals?.generated || "") || (e?.generated || "") !== (TR.events?.generated || "");
    TR.signals = s; TR.events = e;
    return changed;
  });
  return TR.loading;
}

function confNameOf(key) {
  const c = state.data?.conflicts.find((x) => x.key === key);
  return c ? c.name[state.lang] : key || "";
}

function joinList(xs) {
  return xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${st_("and")} ${xs.at(-1)}`;
}

/* Headline and explanation of one signal, in the reader's language. Also used by the timeline. */
function signalText(s, key) {
  const c = confNameOf(key ?? s.conflict), n = (x) => num(x == null ? null : Math.round(x * 10) / 10);
  switch (s.kind) {
    case "news": return [st_("news", c, n(s.ratio)), st_("news_d", n(s.now), n(s.norm), n(s.sources))];
    case "quiet": return [st_("quiet", c), st_("quiet_d", n(s.now), n(s.norm))];
    case "place": return [st_("place", s.place), st_("place_d", n(s.now), n(s.sources), n(s.norm))];
    case "fires": return [s.ratio ? st_("fires", c, n(s.ratio)) : st_("fires_spots", c, n(s.new_spots)),
      (s.now != null ? st_("fires_d", n(s.now), n(s.norm)) : "") + (s.new_spots ? st_("spots_d", n(s.new_spots)) : "") + (s.seasonal ? st_("seasonal") : "")];
    case "air": return [s.key ? st_("air_key", c) : st_("air", c), st_("air_d", n(s.now), n(s.norm))];
    case "ships": {
      const p = s.name?.[state.lang] || s.place, pct = Math.round(Math.abs(s.change) * 100);
      return [s.change < 0 ? st_("ships_drop", p, pct) : st_("ships_rise", p, pct), st_("ships_d", n(s.now), n(s.norm), s.base, fmtDate(s.latest))];
    }
    case "link":
      if (s.sub === "fires_news") return [st_("link_fires", s.place), st_("link_fires_d", s.fires, s.place, s.articles)];
      return [st_("link_together", c), st_("link_together_d", joinList((s.kinds || []).map((k) => SIG_I18N[state.lang].kinds[k] || k)))];
    default: return [c, ""];
  }
}

function miniBars(series, label) {
  const pts = (series || []).filter((p) => p[1] != null);
  if (pts.length < 2) return "";
  const hi = Math.max(...pts.map((p) => p[1]), 1), W = 112, H = 26, bw = W / series.length;
  const bars = series.map((p, i) => p[1] == null ? "" :
    `<rect x="${(i * bw + 1).toFixed(1)}" y="${(H - Math.max(1, p[1] / hi * H)).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${Math.max(1, p[1] / hi * H).toFixed(1)}" ${i === series.length - 1 ? 'class="last"' : ""}><title>${esc(fmtDate(p[0]))}: ${num(p[1])}</title></rect>`).join("");
  return `<svg class="sig-bars" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${bars}</svg>`;
}

function signalCard(s) {
  const [head, detail] = signalText(s);
  const ids = byId();
  const arts = (s.ids || []).map((i) => ids[i]).filter(Boolean).slice(0, 2);
  const ser = TR.signals?.series?.[s.conflict] || {};
  const bars = s.kind === "fires" ? miniBars(ser.fires, st_("fires14")) : ["news", "quiet", "link"].includes(s.kind) ? miniBars(ser.news, st_("trend14")) : "";
  const mapLink = (s.kind === "fires" || s.kind === "air" || s.kind === "ships" || s.sub === "fires_news") && s.conflict ? `#situatie?c=${encodeURIComponent(s.conflict)}` : null;
  return `<article class="sig sig-l${s.level} sig-${esc(s.kind)}">
    <div class="sig-top">
      <span class="sig-icon" aria-hidden="true">${SIG_ICON[s.kind] || "•"}</span>
      <span class="sig-lv">${esc(st_("lv")[s.level] || "")}</span>
      ${s.conflict && !state.conflict ? `<a class="tag conflict-tag" href="#c=${esc(s.conflict)}">${esc(confNameOf(s.conflict))}</a>` : ""}
    </div>
    <h3 class="sig-head">${esc(head)}</h3>
    <p class="sig-detail">${esc(detail)}</p>
    ${bars ? `<div class="sig-trend">${bars}<span class="muted small">${esc(s.kind === "fires" ? st_("fires14") : st_("trend14"))}</span></div>` : ""}
    ${arts.length ? `<ul class="sig-arts">${arts.map((it) => `<li><a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${esc(title(it))}</a> <span class="muted">${esc(it.source)}</span></li>`).join("")}</ul>` : ""}
    ${mapLink ? `<a class="link-btn sig-map" href="${mapLink}">${esc(st_("on_map"))} →</a>` : ""}
  </article>`;
}

function renderSignals() {
  const box = $("#signals");
  if (!box) return;
  const d = TR.signals;
  if (!d) { box.hidden = true; return; }
  box.hidden = false;
  const key = state.conflict;
  const list = (d.signals || []).filter((s) => !key || s.conflict === key);
  const b = d.baseline || {};
  const building = (b.news_days || 0) < (b.needed || 3);
  const shown = TR.showAll ? list : list.slice(0, 6);
  let empty = "";
  if (!list.length) empty = key ? st_("none_c", confNameOf(key)) : st_("none");
  box.innerHTML = `
    <div class="sig-headline">
      <h2>${esc(st_("title"))}${key ? `: ${esc(confNameOf(key))}` : ""}</h2>
      <span class="muted small">${esc(st_("intro"))} ${esc(t("updated"))}: ${esc(ago(d.generated))}</span>
    </div>
    ${building ? `<p class="muted small sig-note">${esc(st_("building", Math.max(1, (b.needed || 3) - (b.news_days || 0))))}</p>` : ""}
    ${empty ? `<p class="muted sig-empty">${esc(empty)}</p>` : `<div class="sig-grid">${shown.map(signalCard).join("")}</div>`}
    ${list.length > 6 ? `<button class="link-btn sig-more">${esc(TR.showAll ? st_("fewer") : st_("all", list.length))}</button>` : ""}`;
  box.querySelector(".sig-more")?.addEventListener("click", () => { TR.showAll = !TR.showAll; renderSignals(); });
}

// Render together with the news page (also on language and conflict changes); load once, then on live updates.
{
  const base = renderNewsPage;
  renderNewsPage = function () {
    base();
    renderSignals();
    if (typeof renderTimeline === "function") renderTimeline();
    if (!TR.signals && !TR.events) loadTrends().then(() => { if (state.tab === "news") { renderSignals(); if (typeof renderTimeline === "function") renderTimeline(); } });
  };
}
// Called by live.js every 2 minutes.
async function refreshTrends() {
  const changed = await loadTrends(true);
  if (changed && state.tab === "news" && state.data) { renderSignals(); if (typeof renderTimeline === "function") renderTimeline(); }
}
