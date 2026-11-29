import { z } from "zod";

/** What starts an automation. Ids may be empty while the automation is a draft; activation checks them. */
export const triggerSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("response"),
    surveyId: z.string().default(""),
    outcome: z.enum(["any", "completed", "disqualified"]).default("any"),
    collectorId: z.string().default(""),
    // Optional condition on one answer: the answer to questionId must contain this text.
    questionId: z.string().default(""),
    answerContains: z.string().default(""),
  }),
  z.object({
    type: z.literal("limit_reached"),
    surveyId: z.string().default(""),
    collectorId: z.string().default(""),
  }),
  z.object({ type: z.literal("contact_added"), groupId: z.string().default("") }),
  z.object({
    type: z.literal("scheduled"),
    at: z.string().default(""), // ISO instant of the first run
    recurrence: z.enum(["none", "daily", "weekly", "monthly"]).default("none"),
    until: z.string().default(""), // ISO instant; empty = no end
    groupId: z.string().default(""), // contact group the run targets (email "to group")
  }),
]);
export type Trigger = z.infer<typeof triggerSchema>;

export const EMAIL_RECIPIENTS = ["owner", "respondent", "contact", "group"] as const;
export type EmailRecipient = (typeof EMAIL_RECIPIENTS)[number];

const id = z.string().min(1);

/** Apps a step can send to. Only those reachable with a URL are live; the rest are listed as coming soon. */
export const INTEGRATIONS = {
  slack: { label: "Slack", hint: "URL de una «Incoming Webhook» de Slack.", prefix: "https://hooks.slack.com/", message: true },
  teams: { label: "Microsoft Teams", hint: "URL del webhook o flujo de Teams.", prefix: "https://", message: true },
  discord: { label: "Discord", hint: "URL del webhook del canal de Discord.", prefix: "https://discord.com/api/webhooks/", message: true },
  zapier: { label: "Zapier", hint: "URL del «Catch Hook» de tu Zap.", prefix: "https://hooks.zapier.com/", message: false },
  make: { label: "Make", hint: "URL del webhook de tu escenario.", prefix: "https://hook.", message: false },
} as const;
export type IntegrationId = keyof typeof INTEGRATIONS;
export const INTEGRATION_IDS = Object.keys(INTEGRATIONS) as [IntegrationId, ...IntegrationId[]];
export const COMING_SOON_INTEGRATIONS = ["Google Sheets", "Excel", "HubSpot", "Mailchimp", "Airtable", "Notion", "Zendesk", "Dropbox"] as const;

/** What the agentic action should do. «custom» uses the free prompt; the rest are ready-made goals. */
export const AI_GOALS = ["summarize", "route", "extract", "score", "sentiment", "reply", "custom"] as const;
export type AiGoal = (typeof AI_GOALS)[number];

// Steps that can be skipped depending on what the agentic action decided (e.g. only if the category is «ventas»).
const onlyIfAi = z.string().max(100).default("");

const rawStepSchema = z.discriminatedUnion("type", [
  z.object({ id, type: z.literal("delay"), minutes: z.number().int().min(1).max(60 * 24 * 90).default(60) }),
  z.object({
    id,
    type: z.literal("email"),
    to: z.enum(EMAIL_RECIPIENTS).default("owner"),
    groupId: z.string().default(""),
    subject: z.string().max(200).default(""),
    body: z.string().max(5000).default(""),
    fromName: z.string().max(80).default(""),
    replyTo: z.string().max(200).default(""),
    includeAnswers: z.boolean().default(false),
    onlyIfAi,
  }),
  z.object({ id, type: z.literal("webhook"), url: z.string().max(2000).default(""), includeAnswers: z.boolean().default(true), onlyIfAi }),
  z.object({
    id,
    type: z.literal("integration"),
    provider: z.enum(INTEGRATION_IDS).default("slack"),
    url: z.string().max(2000).default(""),
    text: z.string().max(3000).default(""),
    onlyIfAi,
  }),
  z.object({
    id,
    type: z.literal("ai"),
    goal: z.enum(AI_GOALS).optional(), // unset = the user has not picked a goal yet
    detail: z.string().max(1000).default(""), // categories, details to extract, criteria or tone, depending on the goal
    prompt: z.string().max(3000).default(""), // custom goal
  }),
]);

// Automations saved before «Enviar a integración» had a Slack step of their own.
export const stepSchema = z.preprocess((raw) => {
  if (raw && typeof raw === "object" && (raw as { type?: string }).type === "slack") {
    const old = raw as { id: string; webhookUrl?: string; text?: string };
    return { id: old.id, type: "integration", provider: "slack", url: old.webhookUrl ?? "", text: old.text ?? "" };
  }
  return raw;
}, rawStepSchema);
export type Step = z.infer<typeof rawStepSchema>;
export const stepsSchema = z.array(stepSchema).max(15);

export type StepType = Step["type"];

/** What the run carries from the event that fired it (plus outputs of earlier steps, e.g. the AI text). */
export type RunContext = {
  surveyId?: string;
  responseId?: string;
  collectorId?: string;
  contactId?: string;
  groupId?: string;
  vars: Record<string, string>;
};

export type LogEntry = { step: number; type: string; status: "ok" | "error" | "waiting"; at: string; detail?: string };

export const MAX_RECIPIENTS = 200;

/** Problems that stop an automation from being activated (empty list = ready). */
export function activationProblems(trigger: Trigger, steps: Step[]): string[] {
  const problems: string[] = [];
  if (trigger.type === "response" || trigger.type === "limit_reached") {
    if (!trigger.surveyId) problems.push("Elige la encuesta que dispara la automatización.");
  }
  if (trigger.type === "contact_added" && !trigger.groupId) problems.push("Elige el grupo de contactos.");
  if (trigger.type === "scheduled") {
    if (!trigger.at || Number.isNaN(Date.parse(trigger.at))) problems.push("Elige la fecha y hora de ejecución.");
    else if (trigger.recurrence === "none" && Date.parse(trigger.at) <= Date.now()) problems.push("La fecha de ejecución ya pasó.");
  }
  if (!steps.some((step) => step.type !== "delay")) problems.push("Agrega al menos una acción (correo, webhook, integración o IA).");
  steps.forEach((step, i) => {
    const n = i + 1;
    if (step.type === "email") {
      if (!step.subject.trim()) problems.push(`Paso ${n}: falta el asunto del correo.`);
      if (!step.body.trim() && !step.includeAnswers) problems.push(`Paso ${n}: el correo está vacío.`);
      if (step.to === "group" && !step.groupId && !(trigger.type === "scheduled" && trigger.groupId))
        problems.push(`Paso ${n}: elige el grupo de contactos.`);
      if (step.to === "contact" && trigger.type !== "contact_added") problems.push(`Paso ${n}: «el contacto» solo aplica cuando el disparador es un contacto nuevo.`);
      if (step.to === "respondent" && trigger.type !== "response") problems.push(`Paso ${n}: «quien respondió» solo aplica cuando el disparador es una respuesta.`);
    }
    if (step.type === "webhook" && !isSafeWebhookUrl(step.url)) problems.push(`Paso ${n}: la URL del webhook debe ser https y pública.`);
    if (step.type === "integration") {
      const app = INTEGRATIONS[step.provider];
      if (!step.url.startsWith(app.prefix) || !isSafeWebhookUrl(step.url)) problems.push(`Paso ${n}: falta la URL de ${app.label}.`);
      else if (app.message && !step.text.trim()) problems.push(`Paso ${n}: falta el mensaje para ${app.label}.`);
    }
    if (step.type === "ai") {
      if (!step.goal) problems.push(`Paso ${n}: elige un objetivo para la acción agéntica.`);
      else if (step.goal === "custom" && !step.prompt.trim()) problems.push(`Paso ${n}: describe tu objetivo.`);
      else if (["extract", "score", "route"].includes(step.goal) && !step.detail.trim())
        problems.push(`Paso ${n}: ${{ extract: "indica qué datos extraer", score: "indica los criterios de puntaje", route: "indica las categorías" }[step.goal as "extract"]}.`);
    }
    if ("onlyIfAi" in step && step.onlyIfAi && !steps.slice(0, i).some((earlier) => earlier.type === "ai"))
      problems.push(`Paso ${n}: la condición de IA necesita una acción agéntica antes.`);
  });
  return problems;
}

/** https only, and no localhost or IP literals (the server fetches this URL). */
export function isSafeWebhookUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) return false;
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(":")) return false;
    return host.includes(".");
  } catch {
    return false;
  }
}

/** Next run after `from` for a recurring schedule, or null when it should not run again. */
export function nextScheduledRun(trigger: Extract<Trigger, { type: "scheduled" }>, from: Date): Date | null {
  if (trigger.recurrence === "none") return null;
  const next = new Date(from);
  if (trigger.recurrence === "daily") next.setUTCDate(next.getUTCDate() + 1);
  else if (trigger.recurrence === "weekly") next.setUTCDate(next.getUTCDate() + 7);
  else next.setUTCMonth(next.getUTCMonth() + 1);
  if (trigger.until && !Number.isNaN(Date.parse(trigger.until)) && next.getTime() > Date.parse(trigger.until)) return null;
  return next;
}
