// Worker entry: the OpenNext app plus a cron handler (Cloudflare cron triggers need a `scheduled` export).
import openNext from "./.open-next/worker.js";

export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";

export default {
  fetch: (request, env, ctx) => openNext.fetch(request, env, ctx),
  async scheduled(_event, env, ctx) {
    if (!env.CRON_SECRET) return;
    const request = new Request(`${env.AUTH_URL}/api/cron/automations`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    });
    ctx.waitUntil(openNext.fetch(request, env, ctx));
  },
};
