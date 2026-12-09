// Password protection for the whole Cloudflare Pages site (pages, data files and previews).
// Cloudflare Access did not take effect on the pages.dev domain, so the site asks for a password
// itself (HTTP Basic auth: any user name, password = the Pages secret SITE_PASSWORD).
// Until SITE_PASSWORD is set the site stays open, as before.
const enc = new TextEncoder();

async function same(a, b) {
  // compare digests so the check takes the same time whatever the input
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))));
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let d = 0;
  for (let i = 0; i < u.length; i++) d |= u[i] ^ v[i];
  return d === 0;
}

export async function onRequest({ request, env, next }) {
  const secret = env.SITE_PASSWORD;
  if (!secret) return next();
  const h = request.headers.get("Authorization") || "";
  if (h.startsWith("Basic ")) {
    try {
      const decoded = atob(h.slice(6));
      const pass = decoded.slice(decoded.indexOf(":") + 1);
      if (await same(pass, secret)) {
        const res = await next();
        const out = new Response(res.body, res);
        out.headers.set("Cache-Control", "private, no-cache");
        return out;
      }
    } catch { /* malformed header: ask again */ }
  }
  return new Response("Defensie TLDR: log in om verder te gaan.\n", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Defensie TLDR", charset="UTF-8"', "Cache-Control": "no-store" },
  });
}
