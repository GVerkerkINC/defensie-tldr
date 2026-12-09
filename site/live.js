/* Live refresh: check every 2 minutes (and when the tab becomes visible again) whether a newer
   news.json or situation.json has been deployed, and update the page in place, without reloading
   and without changing the reader's scroll position or selection. */
const LIVE = { every: 120000, timer: null, busy: false, toast: null };

async function liveFetch(path) {
  try {
    const r = await fetch(`${path}?t=${Date.now()}`, { cache: "no-store" });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

function liveToast(text) {
  if (!LIVE.toast) {
    LIVE.toast = document.createElement("div");
    LIVE.toast.className = "live-toast";
    LIVE.toast.setAttribute("role", "status");
    document.body.appendChild(LIVE.toast);
  }
  LIVE.toast.textContent = text;
  LIVE.toast.classList.add("on");
  clearTimeout(LIVE.toast._t);
  LIVE.toast._t = setTimeout(() => LIVE.toast.classList.remove("on"), 6000);
}

async function liveCheck() {
  if (LIVE.busy || document.hidden || !state.data) return;
  LIVE.busy = true;
  try {
    const news = await liveFetch("data/news.json");
    if (news && news.generated && news.generated > (state.data.generated || "")) {
      const seen = new Set(state.data.items.map((it) => it.id));
      const fresh = news.items.filter((it) => !seen.has(it.id)).length;
      const sys = await liveFetch("data/systems.json");
      const y = window.scrollY;
      state.data = news;
      if (sys) state.systems = sys;
      renderStatic();
      if (state.tab === "news") renderNewsPage();
      else if (state.tab === "archive") renderArchive();
      else if (state.tab === "systems") renderSystemsPage();
      window.scrollTo({ top: y });
      liveToast(fresh ? t("live_new", fresh) : t("live_updated"));
    }
    // Situation picture: only when the reader isn't looking at a selected aircraft or fire.
    if (SIT.data && !SIT.data.empty && !SIT.sel) {
      const sit = await liveFetch("data/situation.json");
      if (sit && sit.generated && sit.generated > (SIT.data.generated || "")) {
        SIT.data = sit; SIT.loading = Promise.resolve(sit);
        if (state.tab === "situation" && SIT.map) {
          renderSitControls(); renderSitStatus(); renderSitMap(false); renderSitPanel();
          liveToast(t("live_situation"));
        }
      }
    }
    if (typeof refreshTrends === "function") await refreshTrends();  // trend signals and timeline
  } finally { LIVE.busy = false; }
}

LIVE.timer = setInterval(liveCheck, LIVE.every);
document.addEventListener("visibilitychange", () => { if (!document.hidden) liveCheck(); });
