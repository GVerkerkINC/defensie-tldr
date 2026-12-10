"use strict";
/* Dagbriefing: five points on what changed in the last 24 hours (news.json "briefing", made daily).
   Uses the helpers and state from app.js ($, esc, state, byId, safeUrl, L10). Kept in its own file:
   it hooks into renderNewsPage instead of changing app.js. */

const BRIEF_I18N = {
  nl: { title: "Dagbriefing", why: "Waarom het ertoe doet", based: (n) => `op basis van ${n} artikelen van de afgelopen 24 uur`,
        hide: "Inklappen", show: "Uitklappen", sources: "Bronnen", old: "Let op: deze briefing is ouder dan een dag.",
        official: "Van de ministeries en krijgsmachten" },
  en: { title: "Daily briefing", why: "Why it matters", based: (n) => `based on ${n} articles from the last 24 hours`,
        hide: "Collapse", show: "Expand", sources: "Sources", old: "Note: this briefing is more than a day old.",
        official: "From defence ministries and armed forces" },
};
const bt = (k, ...a) => { const v = BRIEF_I18N[state.lang][k]; return typeof v === "function" ? v(...a) : v; };

function renderBriefing() {
  const box = $("#briefing");
  const b = state.data?.briefing;
  const key = state.conflict;
  const points = (b?.points || []).filter((p) => !key || p.conflict === key);
  box.hidden = !points.length;
  if (!points.length) return;
  const lang = state.lang, ids = byId();
  const confName = Object.fromEntries(state.data.conflicts.map((c) => [c.key, c.name[lang]]));
  const collapsed = localStorage.getItem("briefCollapsed") === "1";
  const when = new Date(b.generated).toLocaleString(L10(), { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  const old = Date.now() - new Date(b.generated) > 30 * 3.6e6;
  box.innerHTML = `
    <div class="brief-head">
      <h2>${esc(bt("title"))}${key && confName[key] ? `: ${esc(confName[key])}` : ""}</h2>
      <span class="muted small">${esc(when)} · ${esc(bt("based", b.articles))}</span>
      <button class="link-btn brief-toggle">${esc(bt(collapsed ? "show" : "hide"))}</button>
    </div>
    ${old ? `<p class="muted small">${esc(bt("old"))}</p>` : ""}
    <ol class="brief-points ${collapsed ? "collapsed" : ""}">
      ${points.map((p) => {
        const srcs = p.ids.map((i) => ids[i]).filter(Boolean);
        return `<li>
          <div class="brief-title">${esc(p["title_" + lang])}
            ${p.conflict && confName[p.conflict] && !key ? `<a class="tag conflict-tag" href="#c=${esc(p.conflict)}">${esc(confName[p.conflict])}</a>` : ""}</div>
          <p class="brief-what">${esc(p["what_" + lang])}</p>
          <p class="brief-why"><b>${esc(bt("why"))}:</b> ${esc(p["why_" + lang])}</p>
          ${srcs.length ? `<p class="brief-src">${esc(bt("sources"))}: ${srcs.map((it) =>
            `<a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener" title="${esc(it["title_" + lang] || it.title_orig)}">${esc(it.source)}</a>`).join(", ")}</p>` : ""}
        </li>`;
      }).join("")}
    </ol>
    ${!key ? briefingOfficial() : ""}`;
  box.querySelector(".brief-toggle").addEventListener("click", () => {
    localStorage.setItem("briefCollapsed", collapsed ? "0" : "1");
    renderBriefing();
  });
}

// The three newest official defence-website articles of the last 24 hours (Algemeen data, general.js).
function briefingOfficial() {
  if (typeof GEN === "undefined" || !GEN.data) return "";
  const since = new Date(Date.now() - 864e5).toISOString();
  const top = (GEN.data.items || []).filter((it) => it.official !== false && it.ai && it.published >= since).slice(0, 3);
  if (!top.length) return "";
  return `<div class="brief-official"><h3>${esc(bt("official"))}</h3><ul>${top.map((it) =>
    `<li><a href="#algemeen/${esc(it.src_iso)}">${esc(gName(it.src_iso))}</a>: <a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${esc(it["title_" + state.lang] || it.title_orig)}</a></li>`).join("")}</ul></div>`;
}

// Render together with the news page (also on language and conflict changes).
{
  const base = renderNewsPage;
  renderNewsPage = function () { base(); renderBriefing(); };
}
