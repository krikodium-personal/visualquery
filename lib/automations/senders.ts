import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/prisma";
import { aiCredits, aiMonthlyLimit } from "@/lib/plans";
import { getUserPlan } from "@/lib/entitlements";
import { DEFAULT_AI_MODEL } from "@/lib/ai/generate-survey";
import { escapeHtml } from "@/lib/automations/template";
import { INTEGRATIONS, isSafeWebhookUrl, type AiGoal, type IntegrationId } from "@/lib/automations/types";

const FETCH_TIMEOUT_MS = 10_000;

async function post(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), redirect: "manual" });
  } catch {
    throw new Error("No se pudo conectar con el destino (tiempo agotado o dirección inaccesible).");
  }
}

/** Resend over HTTP (works on Workers). Needs RESEND_API_KEY; sender from AUTOMATION_FROM_EMAIL. */
export async function sendEmail(input: {
  to: string[];
  subject: string;
  text: string;
  answersHtml?: string;
  fromName?: string;
  replyTo?: string;
}) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("El envío de correos todavía no está configurado en este entorno.");
  const address = process.env.AUTOMATION_FROM_EMAIL || "onboarding@resend.dev";
  const from = input.fromName ? `${input.fromName.replace(/[<>"]/g, "")} <${address}>` : address;
  const html =
    `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.55;color:#111;max-width:560px">` +
    `<p>${escapeHtml(input.text).replace(/\n/g, "<br>")}</p>${input.answersHtml ?? ""}</div>`;
  for (let i = 0; i < input.to.length; i += 10) {
    const chunk = input.to.slice(i, i + 10);
    const results = await Promise.all(
      chunk.map((to) =>
        post("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from, to, subject: input.subject, html, text: input.text, ...(input.replyTo ? { reply_to: input.replyTo } : {}) }),
        }),
      ),
    );
    const bad = results.find((r) => !r.ok);
    if (bad) throw new Error(`El servicio de correo respondió ${bad.status}.`);
  }
}

export async function sendWebhook(url: string, payload: unknown) {
  if (!isSafeWebhookUrl(url)) throw new Error("La URL del webhook no es válida.");
  const response = await post(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "Questella-Automations" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(`El webhook respondió ${response.status}.`);
}

/** Sends to an app through its webhook URL. Chat apps get the message; Zapier and Make get the full data as JSON. */
export async function sendIntegration(provider: IntegrationId, url: string, text: string, data: unknown) {
  const app = INTEGRATIONS[provider];
  if (!url.startsWith(app.prefix) || !isSafeWebhookUrl(url)) throw new Error(`La URL de ${app.label} no es válida.`);
  const body = provider === "slack" || provider === "teams" ? { text } : provider === "discord" ? { content: text.slice(0, 1990) } : data;
  const response = await post(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": "Questella-Automations" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${app.label} respondió ${response.status}.`);
}

/** Credits left this month (UTC), counting survey generations and automation AI steps. */
export async function aiCreditsRemaining(userId: string): Promise<number | null> {
  const limit = aiMonthlyLimit(await getUserPlan(userId));
  if (limit === null) return null;
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const used = await prisma.aiGeneration.aggregate({
    where: { userId, createdAt: { gte: monthStart }, status: { in: ["succeeded", "automation"] } },
    _sum: { inputTokens: true, outputTokens: true },
  });
  return limit - aiCredits(used._sum.inputTokens ?? 0, used._sum.outputTokens ?? 0);
}

const AI_STEP_SYSTEM =
  "Eres un agente dentro de una automatización de encuestas. Recibes los datos de una respuesta y un objetivo. " +
  "Responde solo con el resultado pedido, breve y sin introducciones, en español salvo que el objetivo pida otro idioma.";

/** The instruction each ready-made goal sends to the model. */
export function goalInstruction(goal: AiGoal, detail: string, prompt: string): string {
  switch (goal) {
    case "summarize":
      return "Resume la respuesta en dos o tres líneas, destacando lo más importante.";
    case "route":
      return `Elige la categoría que mejor describe la respuesta entre estas: ${detail}. Responde únicamente con el nombre exacto de la categoría.`;
    case "extract":
      return `Extrae estos datos de la respuesta: ${detail}. Responde con una línea por dato, con el formato «dato: valor». Si falta alguno, escribe «no indicado».`;
    case "score":
      return `Puntúa la respuesta del 1 al 10 según estos criterios: ${detail}. Responde en una línea con el formato «número — motivo breve».`;
    case "sentiment":
      return "Clasifica el sentimiento de la respuesta como positivo, neutro o negativo. Responde en una línea con el formato «sentimiento — motivo breve».";
    case "reply":
      return `Redacta una respuesta personalizada y breve para quien respondió. ${detail ? `Indicaciones: ${detail}.` : "Tono cordial y profesional."} Devuelve solo el texto del mensaje.`;
    default:
      return prompt;
  }
}

/** Runs the AI step: returns the text and records its tokens against the account's monthly credits. */
export async function runAiStep(userId: string, prompt: string, data: string): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("La IA todavía no está configurada en este entorno.");
  const remaining = await aiCreditsRemaining(userId);
  if (remaining !== null && remaining < 1) throw new Error("Sin créditos de IA este mes.");
  const model = process.env.AI_SURVEY_MODEL || DEFAULT_AI_MODEL;
  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model,
    max_tokens: 1000,
    system: AI_STEP_SYSTEM,
    messages: [{ role: "user", content: `Instrucción:\n${prompt}\n\nDatos:\n${data}` }],
  });
  await prisma.aiGeneration.create({
    data: {
      userId,
      status: "automation",
      model,
      inputTokens: response.usage.input_tokens + (response.usage.cache_read_input_tokens ?? 0) + (response.usage.cache_creation_input_tokens ?? 0),
      outputTokens: response.usage.output_tokens,
    },
  });
  return response.content.map((block) => (block.type === "text" ? block.text : "")).join("").trim();
}
