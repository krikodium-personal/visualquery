import { processDue } from "@/lib/automations/engine";

/** Called by the Cloudflare cron trigger (worker.js) every few minutes: resumes parked runs and fires scheduled automations. */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }
  const result = await processDue();
  return Response.json(result);
}
