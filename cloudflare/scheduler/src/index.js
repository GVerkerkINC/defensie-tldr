// Every 15 minutes (UTC):
//   always            news check (check.yml), which starts a news-only build when the feeds have new articles
//   :15 every hour    hourly build (build.yml, scheduled mode: only rebuilds what changed)
//   :30 every hour    full texts for "Lees meer" to translate (vertalingen.yml)
//   05:15             daily build instead (status, timelines, timeline events)
//   03:30             weapon-system cards (systems.yml)
//   Monday 04:30      reference data for the Landen tab (reference.yml)
export function plan(date) {
  const h = date.getUTCHours(), m = date.getUTCMinutes(), monday = date.getUTCDay() === 1;
  const slot = m - (m % 15);
  const jobs = [["check.yml", {}]];
  if (slot === 15) jobs.push(["build.yml", h === 5 ? { daily: "true" } : { scheduled: "true" }]);
  if (slot === 30) jobs.push(["vertalingen.yml", {}]);
  if (h === 3 && slot === 30) jobs.push(["systems.yml", {}]);
  if (monday && h === 4 && slot === 30) jobs.push(["reference.yml", {}]);
  return jobs;
}

async function dispatch(env, workflow, inputs) {
  const r = await fetch(`https://api.github.com/repos/${env.REPO}/actions/workflows/${workflow}/dispatches`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "defensie-tldr-scheduler",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: JSON.stringify({ ref: "main", inputs }),
  });
  const ok = r.status === 204;
  console.log(`${workflow} ${JSON.stringify(inputs)}: ${r.status}${ok ? "" : " " + (await r.text()).slice(0, 300)}`);
  return ok;
}

export default {
  async scheduled(event, env, ctx) {
    for (const [wf, inputs] of plan(new Date(event.scheduledTime))) {
      ctx.waitUntil(dispatch(env, wf, inputs));
    }
  },
  async fetch() {
    return new Response("defensie-tldr scheduler\n", { headers: { "content-type": "text/plain" } });
  },
};
