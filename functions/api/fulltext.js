// "Lees meer": the full text of one article, fetched from the source and translated on request.
//
// GET /api/fulltext?id=<article id>&day=<YYYY-MM-DD>&lang=nl|en[&orig=1]
// The article is looked up by id in the site's own data (news.json, general.json, the day's archive),
// so this endpoint only ever fetches links the site already shows; it is not an open proxy.
// Cloudflare Access (sign-in) sits in front of the whole site, this function included.
//
// Translation, cheapest first:
//  1. orig=1: the reader's browser translates on its own device (Chrome's built-in Translator API,
//     see site/reader.js), so this function only fetches the text. No limit, no cost.
//  2. Cloudflare Workers AI (binding AI in wrangler.toml): its own free daily allowance, separate from
//     the keys that write the summaries. MAX_PER_DAY caps it.
//  3. Allowance used up or the model fails: the original text, marked with its language, so the
//     browser's own "translate this page" can still translate it.
// Results are kept in Cloudflare's cache for 30 days, so opening an article again costs nothing.
// Paywalls are not bypassed: when the page has no readable text, the answer says so.

const MAX_PER_DAY = 50;
const MAX_CHARS = 14000;          // longer articles are cut off (with a note)
const CHUNK = 4500;               // characters per translation request
const MODELS = ["@cf/mistralai/mistral-small-3.1-24b-instruct", "@cf/meta/llama-3.1-8b-instruct-fp8-fast"];
const CACHE_V = "v1";
const LANG_NAME = { nl: "Dutch", en: "English" };

const json = (obj, status = 200, maxAge = 0) => new Response(JSON.stringify(obj), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": maxAge ? `public, max-age=${maxAge}` : "no-store",
    "X-Robots-Tag": "noindex",
  },
});

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  const id = (u.searchParams.get("id") || "").slice(0, 40);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(u.searchParams.get("day") || "") ? u.searchParams.get("day") : "";
  const lang = u.searchParams.get("lang") === "en" ? "en" : "nl";
  const orig = u.searchParams.get("orig") === "1";
  if (!/^[\w-]+$/.test(id)) return json({ ok: false, reason: "bad_request" }, 400);

  const cache = caches.default;
  const keyFor = (k) => new Request(`https://fulltext.defensie-tldr.internal/${CACHE_V}/${id}/${k}`);
  const key = keyFor(lang);
  const hit = await cache.match(key).catch(() => null);
  if (hit) return json({ ...(await hit.json()), cached: true });
  if (orig) {
    const o = await cache.match(keyFor("orig")).catch(() => null);
    if (o) return json({ ...(await o.json()), cached: true });
  }

  const item = await findItem(env, request, id, day);
  if (!item?.link) return json({ ok: false, reason: "not_found" }, 404);

  let link = item.link;
  if (/^https:\/\/news\.google\.com\//.test(link)) {
    link = await resolveGoogleNews(link).catch(() => null);
    if (!link) return json({ ok: false, reason: "google_link", link: item.link });
  }

  let page;
  try {
    page = await fetchArticle(link);
  } catch (e) {
    return json({ ok: false, reason: "fetch_failed", detail: String(e).slice(0, 120), link });
  }
  if (page.paywall) return json({ ok: false, reason: "paywall", link });
  let text = page.paragraphs.join("\n\n");
  if (text.length < 400) return json({ ok: false, reason: "no_text", link });

  let truncated = false;
  if (text.length > MAX_CHARS) {
    const keep = [];
    let n = 0;
    for (const p of page.paragraphs) { if (n + p.length > MAX_CHARS) break; keep.push(p); n += p.length + 2; }
    page.paragraphs = keep;
    truncated = true;
  }

  const from = (item.lang || page.lang || "").slice(0, 2).toLowerCase();
  const base = { ok: true, id, from, truncated, link, at: new Date().toISOString() };
  const original = { ...base, lang: from, translated: false, model: null, paragraphs: page.paragraphs };
  if (from === lang) {
    await cache.put(key, json(original, 200, 30 * 86400)).catch(() => {});
    return json(original);
  }
  if (orig) {
    await cache.put(keyFor("orig"), json(original, 200, 30 * 86400)).catch(() => {});
    return json(original);
  }
  // not translated now: the original text, not cached under the translation, so a later visit can still get one
  if (!env.AI) return json({ ...original, untranslated: "no_ai" });
  if (!(await underLimit(cache))) return json({ ...original, untranslated: "limit" });
  let paragraphs, model;
  try {
    ({ paragraphs, model } = await translate(env.AI, page.paragraphs, lang));
    await countUse(cache);
  } catch {
    return json({ ...original, untranslated: "ai_failed" });
  }
  const out = { ...base, lang, translated: true, model, paragraphs };
  await cache.put(key, json(out, 200, 30 * 86400)).catch(() => {});
  return json(out);
}

/* ------------------------------------------------------------------ lookup */
async function readAsset(env, request, path) {
  try {
    const url = new URL(path, request.url);
    const r = env.ASSETS ? await env.ASSETS.fetch(url) : await fetch(url, { headers: { Authorization: request.headers.get("Authorization") || "" } });
    if (!r.ok || !/json/.test(r.headers.get("Content-Type") || "")) return null;
    return await r.json();
  } catch { return null; }
}

async function findItem(env, request, id, day) {
  const files = ["/data/news.json", "/data/general.json"];
  if (day) files.push(`/data/archive/${day}.json`);
  for (const f of files) {
    try {
      const d = await readAsset(env, request, f);
      if (!d) continue;
      const list = Array.isArray(d) ? d : [...(d.items || []), ...(d.field || [])];
      const it = list.find((x) => x && x.id === id);
      if (it) return it;
    } catch { /* try the next file */ }
  }
  return null;
}

/* ---------------------------------------------------- fetch and extract */
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const SKIP_RX = /^(advertisement|subscribe|sign up|read more|related:|share this|follow us|copyright|©|all rights reserved|click here|newsletter)/i;

async function fetchArticle(link) {
  const res = await fetch(link, {
    redirect: "follow",
    headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml", "Accept-Language": "en,nl;q=0.8" },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if (!/html/i.test(res.headers.get("Content-Type") || "")) throw new Error("not html");

  const ld = [], inArticle = [], all = [];
  let lang = "", cur = null, curIn = false, ldBuf = null;
  let depthSkip = 0;
  const rw = new HTMLRewriter()
    .on("html", { element(el) { lang = el.getAttribute("lang") || ""; } })
    .on('script[type="application/ld+json"]', {
      element(el) { ldBuf = ""; el.onEndTag(() => { ld.push(ldBuf); ldBuf = null; }); },
      text(t) { if (ldBuf !== null) ldBuf += t.text; },
    })
    .on("nav, footer, aside, header, figure, form, [role=navigation]", {
      element(el) { depthSkip++; el.onEndTag(() => { depthSkip--; }); },
    })
    .on("article p, article h2, article h3, [itemprop=articleBody] p, main p", {
      element(el) { if (depthSkip) return; curIn = true; el.onEndTag(() => { curIn = false; }); },
    })
    .on("p, h2, h3", {
      element(el) {
        if (depthSkip) return;
        cur = { text: "", h: el.tagName !== "p" };
        const mine = cur;
        el.onEndTag(() => {
          const s = decode(mine.text).replace(/\s+/g, " ").trim();
          if (s && !SKIP_RX.test(s) && (mine.h ? s.length > 3 && s.length < 140 : s.length > 30)) {
            all.push(s);
            if (mine.in) inArticle.push(s);
          }
          if (cur === mine) cur = null;
        });
      },
      text(t) { if (cur) { cur.text += t.text; if (curIn) cur.in = true; } },
    });
  await rw.transform(res).arrayBuffer();

  // 1. structured data (most news sites): articleBody and whether it is free to read
  let body = "", paywall = null;
  for (const raw of ld) {
    try {
      const walk = (o) => {
        if (!o || typeof o !== "object") return;
        if (Array.isArray(o)) { o.forEach(walk); return; }
        if (typeof o.articleBody === "string" && o.articleBody.length > body.length) body = o.articleBody;
        if (o.isAccessibleForFree === false || o.isAccessibleForFree === "False" || o.isAccessibleForFree === "false") paywall = true;
        else if (o.isAccessibleForFree === true || o.isAccessibleForFree === "True") paywall = paywall ?? false;
        Object.values(o).forEach((v) => typeof v === "object" && walk(v));
      };
      walk(JSON.parse(raw));
    } catch { /* invalid JSON-LD */ }
  }
  let paragraphs;
  if (body.length > 600) paragraphs = body.split(/\n\s*\n|\r?\n/).map((s) => decode(s).replace(/\s+/g, " ").trim()).filter((s) => s.length > 1);
  else {
    const pick = inArticle.join(" ").length > 500 ? inArticle : all;
    paragraphs = [...new Set(pick)];
  }
  // a paywalled page that still shows the first paragraphs: only report a paywall when little text came through
  if (paywall && paragraphs.join(" ").length > 2500) paywall = null;
  return { paragraphs, lang, paywall: paywall === true ? true : paywall };
}

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", mdash: "—", ndash: "–", hellip: "…", eacute: "é", egrave: "è", euml: "ë", iuml: "ï", ouml: "ö", uuml: "ü", auml: "ä", aacute: "á", oacute: "ó",
  ccedil: "ç", ntilde: "ñ", szlig: "ß", euro: "€", pound: "£", deg: "°", laquo: "«", raquo: "»", bdquo: "„", sbquo: "‚", times: "×", middot: "·", shy: "", zwj: "", thinsp: " ", ensp: " ", emsp: " " };
function decode(s) {
  return String(s).replace(/<[^>]+>/g, " ").replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
    return ENT[e.toLowerCase()] ?? m;
  });
}

/* ------------------------------------------------- Google News links */
// Google News RSS links point to news.google.com/rss/articles/<id>. Older ids contain the URL in
// base64; newer ones need Google's own decode call (the same one its web page makes).
async function resolveGoogleNews(link) {
  const m = link.match(/\/articles\/([^?/#]+)/);
  if (!m) return null;
  const id = m[1];
  try {
    const bin = atob(id.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((id.length + 3) % 4));
    const hit = bin.match(/https?:\/\/[\x21-\x7e]+/);
    if (hit && !/^AU_yqL/.test(bin.slice(4))) return hit[0].replace(/[\x00-\x20].*$/, "");
  } catch { /* not plain base64 */ }
  const page = await fetch(`https://news.google.com/rss/articles/${id}`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(8000) });
  const html = await page.text();
  const sg = html.match(/data-n-a-sg="([^"]+)"/)?.[1], ts = html.match(/data-n-a-ts="([^"]+)"/)?.[1];
  if (!sg || !ts) return null;
  const inner = JSON.stringify(["garturlreq", [["X", "X", ["X", "X"], null, null, 1, 1, "US:en", null, 1, null, null, null, null, null, 0, 1], "X", "X", 1, [1, 1, 1], 1, 1, null, 0, 0, null, 0], id, Number(ts), sg]);
  const body = "f.req=" + encodeURIComponent(JSON.stringify([[["Fbv4je", inner, null, "generic"]]]));
  const r = await fetch("https://news.google.com/_/DotsSplashUi/data/batchexecute", {
    method: "POST", body, signal: AbortSignal.timeout(8000),
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8", "User-Agent": UA },
  });
  const txt = await r.text();
  const url = txt.match(/garturlres\\",\\"(https?:[^\\"]+)/)?.[1];
  return url || null;
}

/* ------------------------------------------------------------ translate */
async function translate(ai, paragraphs, lang) {
  const chunks = [];
  let cur = [];
  for (const p of paragraphs) {
    if (cur.join("\n\n").length + p.length > CHUNK && cur.length) { chunks.push(cur); cur = []; }
    cur.push(p);
  }
  if (cur.length) chunks.push(cur);
  const system = `You translate news articles into ${LANG_NAME[lang]}. Translate the text faithfully and completely. ` +
    "Keep every paragraph as a separate paragraph, separated by a blank line, in the same order. " +
    "Keep names of people, places, units and weapon systems as they are usually written in " + LANG_NAME[lang] + ". " +
    "Output only the translation: no introduction, no notes, no headings of your own.";
  let used = null;
  const run = async (part) => {
    for (const model of MODELS) {
      try {
        const r = await ai.run(model, { messages: [{ role: "system", content: system }, { role: "user", content: part.join("\n\n") }], max_tokens: 4096, temperature: 0.2 });
        const text = (r?.response ?? r?.result?.response ?? "").trim();
        if (text.length > part.join(" ").length * 0.4) { used = used || model; return text.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean); }
      } catch { /* next model */ }
    }
    throw new Error("translation failed");
  };
  const parts = await Promise.all(chunks.map(run));
  return { paragraphs: parts.flat(), model: used };
}

/* ------------------------------------------------------------ day limit */
// Best effort: the counter lives in Cloudflare's cache, so it is per data centre. For one reader
// that is effectively one counter; Workers AI's own free allowance is the hard ceiling anyway.
const dayKey = () => new Request(`https://fulltext.defensie-tldr.internal/count/${new Date().toISOString().slice(0, 10)}`);
async function used(cache) {
  const r = await cache.match(dayKey()).catch(() => null);
  return r ? Number(await r.text()) || 0 : 0;
}
async function underLimit(cache) { return (await used(cache)) < MAX_PER_DAY; }
async function countUse(cache) {
  const n = (await used(cache)) + 1;
  await cache.put(dayKey(), new Response(String(n), { headers: { "Cache-Control": "public, max-age=90000" } })).catch(() => {});
}
