import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import {
  MAX_RECIPIENTS,
  nextScheduledRun,
  stepsSchema,
  triggerSchema,
  type LogEntry,
  type RunContext,
  type Step,
  type Trigger,
  INTEGRATIONS,
} from "@/lib/automations/types";
import { escapeHtml, formatAnswerValue, renderTemplate } from "@/lib/automations/template";
import { goalInstruction, runAiStep, sendEmail, sendIntegration, sendWebhook } from "@/lib/automations/senders";

const MAX_LOG = 60;

type LoadedAutomation = { id: string; userId: string; name: string; status: string; trigger: Trigger; steps: Step[] };

function parseAutomation(row: { id: string; userId: string; name: string; status: string; trigger: unknown; steps: unknown }): LoadedAutomation | null {
  const trigger = triggerSchema.safeParse(row.trigger);
  const steps = stepsSchema.safeParse(row.steps);
  if (!trigger.success || !steps.success) return null;
  return { id: row.id, userId: row.userId, name: row.name, status: row.status, trigger: trigger.data, steps: steps.data };
}

/* ---------------- Events → runs ---------------- */

async function createRun(automation: LoadedAutomation, context: RunContext) {
  const run = await prisma.automationRun.create({
    data: { automationId: automation.id, context: context as unknown as Prisma.InputJsonValue },
  });
  await prisma.automation.update({ where: { id: automation.id }, data: { triggeredCount: { increment: 1 } } });
  await executeRun(run.id);
}

async function activeAutomations(userId: string, type: Trigger["type"]): Promise<LoadedAutomation[]> {
  const rows = await prisma.automation.findMany({
    where: { userId, status: "active", trigger: { path: ["type"], equals: type } },
  });
  return rows.map(parseAutomation).filter((a): a is LoadedAutomation => a !== null);
}

/** A respondent finished (or was disqualified): starts the matching automations of the survey owner. */
export async function fireResponseEvent(responseId: string) {
  const response = await prisma.response.findUnique({
    where: { id: responseId },
    select: {
      id: true,
      surveyId: true,
      collectorId: true,
      disqualified: true,
      completedAt: true,
      survey: { select: { ownerId: true } },
      answers: { select: { questionId: true, value: true } },
    },
  });
  if (!response?.completedAt) return;
  for (const automation of await activeAutomations(response.survey.ownerId, "response")) {
    const t = automation.trigger;
    if (t.type !== "response" || t.surveyId !== response.surveyId) continue;
    if (t.outcome === "completed" && response.disqualified) continue;
    if (t.outcome === "disqualified" && !response.disqualified) continue;
    if (t.collectorId && t.collectorId !== response.collectorId) continue;
    if (t.questionId && t.answerContains.trim()) {
      const answer = response.answers.find((a) => a.questionId === t.questionId);
      if (!answer || !formatAnswerValue(answer.value).toLowerCase().includes(t.answerContains.trim().toLowerCase())) continue;
    }
    await createRun(automation, {
      surveyId: response.surveyId,
      responseId: response.id,
      collectorId: response.collectorId ?? undefined,
      vars: {},
    });
  }
}

export async function fireLimitReachedEvent(surveyId: string, collectorId: string) {
  const survey = await prisma.survey.findUnique({ where: { id: surveyId }, select: { ownerId: true, title: true } });
  if (!survey) return;
  const collector = await prisma.collector.findUnique({ where: { id: collectorId }, select: { name: true } });
  for (const automation of await activeAutomations(survey.ownerId, "limit_reached")) {
    const t = automation.trigger;
    if (t.type !== "limit_reached" || t.surveyId !== surveyId) continue;
    if (t.collectorId && t.collectorId !== collectorId) continue;
    await createRun(automation, { surveyId, collectorId, vars: { collector: collector?.name ?? "" } });
  }
}

export async function fireContactAddedEvent(userId: string, contactIds: string[], groupId: string) {
  for (const automation of await activeAutomations(userId, "contact_added")) {
    const t = automation.trigger;
    if (t.type !== "contact_added" || t.groupId !== groupId) continue;
    for (const contactId of contactIds.slice(0, MAX_RECIPIENTS)) {
      await createRun(automation, { contactId, groupId, vars: {} });
    }
  }
}

/* ---------------- Running steps ---------------- */

async function buildVars(automation: LoadedAutomation, context: RunContext): Promise<Record<string, string>> {
  const vars: Record<string, string> = { ...context.vars };
  if (context.surveyId) {
    const survey = await prisma.survey.findUnique({ where: { id: context.surveyId }, select: { title: true } });
    vars.survey = survey?.title ?? "";
  }
  if (context.responseId) {
    const response = await prisma.response.findUnique({
      where: { id: context.responseId },
      select: {
        disqualified: true,
        answers: { select: { value: true, question: { select: { title: true, type: true, positionY: true } } } },
      },
    });
    if (response) {
      vars.outcome = response.disqualified ? "descalificada" : "completada";
      const answers = response.answers.sort((a, b) => a.question.positionY - b.question.positionY);
      vars.answers = answers.map((a) => `${a.question.title}: ${formatAnswerValue(a.value)}`).join("\n");
      vars.answers_json = JSON.stringify(answers.map((a) => ({ question: a.question.title, value: a.value })));
      const emailAnswer = answers.find((a) => a.question.type === "email");
      vars.respondent_email = emailAnswer ? formatAnswerValue(emailAnswer.value).trim() : "";
    }
  }
  if (context.contactId) {
    const contact = await prisma.contact.findUnique({ where: { id: context.contactId } });
    if (contact) {
      vars.contact_email = contact.email;
      vars.contact_name = [contact.firstName, contact.lastName].filter(Boolean).join(" ");
    }
  }
  vars.automation = automation.name;
  return vars;
}

async function recipientsFor(step: Extract<Step, { type: "email" }>, automation: LoadedAutomation, context: RunContext, vars: Record<string, string>): Promise<string[]> {
  if (step.to === "owner") {
    const owner = await prisma.user.findUnique({ where: { id: automation.userId }, select: { email: true } });
    return owner ? [owner.email] : [];
  }
  if (step.to === "respondent") return vars.respondent_email && /^\S+@\S+\.\S+$/.test(vars.respondent_email) ? [vars.respondent_email] : [];
  if (step.to === "contact") return vars.contact_email ? [vars.contact_email] : [];
  const groupId = step.groupId || context.groupId || (automation.trigger.type === "scheduled" ? automation.trigger.groupId : "");
  if (!groupId) return [];
  const members = await prisma.contactGroupMember.findMany({
    where: { groupId, group: { userId: automation.userId } },
    select: { contact: { select: { email: true } } },
    take: MAX_RECIPIENTS,
  });
  return members.map((m) => m.contact.email);
}

async function runStep(step: Step, automation: LoadedAutomation, context: RunContext): Promise<string | undefined> {
  const vars = await buildVars(automation, context);
  // Steps that depend on what the agentic action decided (e.g. «only if the category is ventas»).
  if ("onlyIfAi" in step && step.onlyIfAi && (vars.ai ?? "").trim().toLowerCase() !== step.onlyIfAi.trim().toLowerCase()) {
    return `Omitido: el resultado de la IA no es «${step.onlyIfAi}».`;
  }
  if (step.type === "email") {
    const to = await recipientsFor(step, automation, context, vars);
    if (to.length === 0) return "Sin destinatarios: no se envió.";
    const answersHtml =
      step.includeAnswers && vars.answers
        ? `<hr style="border:none;border-top:1px solid #ddd;margin:16px 0"><p style="white-space:pre-line">${escapeHtml(vars.answers)}</p>`
        : "";
    await sendEmail({
      to,
      subject: renderTemplate(step.subject, vars),
      text: renderTemplate(step.body, vars),
      answersHtml,
      fromName: step.fromName,
      replyTo: step.replyTo,
    });
    return `Enviado a ${to.length} destinatario${to.length === 1 ? "" : "s"}.`;
  }
  if (step.type === "webhook") {
    await sendWebhook(step.url, {
      automation: { id: automation.id, name: automation.name },
      survey: context.surveyId ? { id: context.surveyId, title: vars.survey } : undefined,
      response: context.responseId
        ? { id: context.responseId, outcome: vars.outcome, ...(step.includeAnswers ? { answers: JSON.parse(vars.answers_json ?? "[]") } : {}) }
        : undefined,
      contact: context.contactId ? { email: vars.contact_email, name: vars.contact_name } : undefined,
      ai: vars.ai || undefined,
      at: new Date().toISOString(),
    });
    return "Webhook entregado.";
  }
  if (step.type === "integration") {
    const text = renderTemplate(step.text, vars);
    await sendIntegration(step.provider, step.url, text, {
      automation: { id: automation.id, name: automation.name },
      survey: context.surveyId ? { id: context.surveyId, title: vars.survey } : undefined,
      response: context.responseId ? { id: context.responseId, outcome: vars.outcome, answers: JSON.parse(vars.answers_json ?? "[]") } : undefined,
      contact: context.contactId ? { email: vars.contact_email, name: vars.contact_name } : undefined,
      ai: vars.ai || undefined,
      at: new Date().toISOString(),
    });
    return `Enviado a ${INTEGRATIONS[step.provider].label}.`;
  }
  if (step.type === "ai") {
    if (!step.goal) throw new Error("La acción agéntica no tiene objetivo.");
    const instruction = renderTemplate(goalInstruction(step.goal, step.detail, step.prompt), vars);
    const text = await runAiStep(automation.userId, instruction, vars.answers || vars.contact_email || vars.survey || "");
    context.vars.ai = text;
    return text.length > 140 ? `${text.slice(0, 140)}…` : text;
  }
  return undefined;
}

/** A one-off scheduled automation is «Detenida» once its run (and any parked delay) is over. */
async function closeFinishedSchedule(automationId: string) {
  const row = await prisma.automation.findUnique({
    where: { id: automationId },
    select: { status: true, nextRunAt: true, trigger: true, _count: { select: { runs: { where: { status: { in: ["running", "waiting"] } } } } } },
  });
  if (!row || row.status !== "active" || row.nextRunAt !== null || row._count.runs > 0) return;
  if ((row.trigger as { type?: string }).type !== "scheduled") return;
  await prisma.automation.update({ where: { id: automationId }, data: { status: "stopped" } });
}

/** Runs a run from its stepIndex until it finishes, fails, or parks on a delay. Never throws. */
export async function executeRun(runId: string) {
  try {
    const run = await prisma.automationRun.findUnique({ where: { id: runId }, include: { automation: true } });
    if (!run || run.status !== "running") return;
    const automation = parseAutomation(run.automation);
    const log = (Array.isArray(run.log) ? run.log : []) as LogEntry[];
    const context = run.context as unknown as RunContext;
    context.vars ??= {};
    const save = (data: Prisma.AutomationRunUpdateInput) =>
      prisma.automationRun.update({
        where: { id: runId },
        data: { ...data, log: log.slice(-MAX_LOG) as unknown as Prisma.InputJsonValue, context: context as unknown as Prisma.InputJsonValue },
      });

    if (!automation || automation.status !== "active") {
      log.push({ step: run.stepIndex, type: "stop", status: "error", at: new Date().toISOString(), detail: "La automatización está detenida." });
      await save({ status: "failed", error: "La automatización está detenida." });
      return;
    }

    let index = run.stepIndex;
    for (; index < automation.steps.length; index++) {
      const step = automation.steps[index];
      if (step.type === "delay") {
        const resumeAt = new Date(Date.now() + step.minutes * 60_000);
        log.push({ step: index, type: "delay", status: "waiting", at: new Date().toISOString(), detail: `Espera ${step.minutes} min.` });
        await save({ status: "waiting", stepIndex: index + 1, resumeAt });
        return;
      }
      try {
        const detail = await runStep(step, automation, context);
        log.push({ step: index, type: step.type, status: "ok", at: new Date().toISOString(), detail });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Error desconocido";
        log.push({ step: index, type: step.type, status: "error", at: new Date().toISOString(), detail: message });
        await save({ status: "failed", stepIndex: index, error: message });
        await closeFinishedSchedule(run.automationId);
        return;
      }
    }
    await save({ status: "succeeded", stepIndex: index });
    await closeFinishedSchedule(run.automationId);
  } catch (error) {
    console.error("Automation run failed", runId, error);
  }
}

/* ---------------- Cron: parked runs and scheduled automations ---------------- */

export async function processDue(limit = 25) {
  const now = new Date();
  let resumed = 0;
  let fired = 0;

  const waiting = await prisma.automationRun.findMany({
    where: { status: "waiting", resumeAt: { lte: now } },
    orderBy: { resumeAt: "asc" },
    take: limit,
    select: { id: true },
  });
  for (const { id } of waiting) {
    // Claim it: two overlapping cron runs must not execute the same step twice.
    const claimed = await prisma.automationRun.updateMany({ where: { id, status: "waiting" }, data: { status: "running", resumeAt: null } });
    if (claimed.count === 1) {
      await executeRun(id);
      resumed++;
    }
  }

  const due = await prisma.automation.findMany({
    where: { status: "active", nextRunAt: { lte: now }, trigger: { path: ["type"], equals: "scheduled" } },
    take: limit,
  });
  for (const row of due) {
    const automation = parseAutomation(row);
    if (!automation || automation.trigger.type !== "scheduled") continue;
    const next = nextScheduledRun(automation.trigger, row.nextRunAt ?? now);
    const claimed = await prisma.automation.updateMany({
      where: { id: row.id, nextRunAt: row.nextRunAt },
      data: { nextRunAt: next },
    });
    if (claimed.count !== 1) continue;
    await createRun(automation, { groupId: automation.trigger.groupId || undefined, vars: {} });
    fired++;
  }
  return { resumed, fired };
}
