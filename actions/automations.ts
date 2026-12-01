"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import type { ActionResult } from "@/lib/action-result";
import { featureError } from "@/lib/entitlements";
import {
  activationProblems,
  nextScheduledRun,
  stepsSchema,
  triggerSchema,
  type Step,
  type Trigger,
} from "@/lib/automations/types";

async function requireUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

const refresh = (id?: string) => {
  revalidatePath("/automations");
  if (id) revalidatePath(`/automations/${id}`);
};

const DEFAULT_TRIGGERS: Record<Trigger["type"], Trigger> = {
  response: { type: "response", surveyId: "", outcome: "any", collectorId: "", questionId: "", answerContains: "" },
  limit_reached: { type: "limit_reached", surveyId: "", collectorId: "" },
  contact_added: { type: "contact_added", groupId: "" },
  scheduled: { type: "scheduled", at: "", recurrence: "none", until: "", groupId: "" },
};

const DEFAULT_NAMES: Record<Trigger["type"], string> = {
  response: "Automatización de respuestas",
  limit_reached: "Automatización de límite de enlace",
  contact_added: "Automatización de contactos",
  scheduled: "Automatización programada",
};

export async function createAutomation(type: Trigger["type"]): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return { error: "No autenticado" };
  const locked = await featureError(userId, "automations");
  if (locked) return { error: locked };
  if (!(type in DEFAULT_TRIGGERS)) return { error: "Disparador no válido" };
  const stamp = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date());
  const automation = await prisma.automation.create({
    data: {
      userId,
      name: `${DEFAULT_NAMES[type]} · ${stamp}`,
      trigger: DEFAULT_TRIGGERS[type] as unknown as Prisma.InputJsonValue,
      steps: [],
    },
  });
  refresh();
  return { id: automation.id };
}

/** Next instant a scheduled automation should fire: its start time, or (recurring, start in the past) the first future occurrence. */
function firstRun(trigger: Extract<Trigger, { type: "scheduled" }>): Date | null {
  let at = new Date(trigger.at);
  if (Number.isNaN(at.getTime())) return null;
  let guard = 0;
  while (at.getTime() <= Date.now() && trigger.recurrence !== "none" && guard++ < 1000) {
    const next = nextScheduledRun(trigger, at);
    if (!next) return null;
    at = next;
  }
  return at;
}

export async function saveAutomation(
  id: string,
  input: { name: string; trigger: unknown; steps: unknown },
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return { error: "No autenticado" };
  const current = await prisma.automation.findFirst({ where: { id, userId }, select: { status: true } });
  if (!current) return { error: "Automatización no encontrada" };
  const name = input.name.trim().slice(0, 100);
  if (!name) return { error: "Escribe un nombre" };
  const trigger = triggerSchema.safeParse(input.trigger);
  const steps = stepsSchema.safeParse(input.steps);
  if (!trigger.success || !steps.success) return { error: "Revisa los datos de la automatización" };

  let nextRunAt: Date | null | undefined;
  if (current.status === "active") {
    const problems = activationProblems(trigger.data, steps.data);
    if (problems.length > 0) return { error: `No se puede guardar activa: ${problems[0]}` };
    if (trigger.data.type === "scheduled") nextRunAt = firstRun(trigger.data);
  }
  await prisma.automation.update({
    where: { id },
    data: {
      name,
      trigger: trigger.data as unknown as Prisma.InputJsonValue,
      steps: steps.data as unknown as Prisma.InputJsonValue,
      ...(nextRunAt !== undefined ? { nextRunAt } : {}),
    },
  });
  refresh(id);
  return {};
}

/** Activates (after checking everything is filled in) or stops an automation. */
export async function setAutomationStatus(id: string, status: "active" | "stopped"): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return { error: "No autenticado" };
  const row = await prisma.automation.findFirst({ where: { id, userId } });
  if (!row) return { error: "Automatización no encontrada" };
  if (status === "stopped") {
    await prisma.automation.update({ where: { id }, data: { status: "stopped", nextRunAt: null } });
    refresh(id);
    return {};
  }
  const locked = await featureError(userId, "automations");
  if (locked) return { error: locked };
  const trigger = triggerSchema.safeParse(row.trigger);
  const steps = stepsSchema.safeParse(row.steps);
  if (!trigger.success || !steps.success) return { error: "Revisa los datos de la automatización" };
  const problems = activationProblems(trigger.data, steps.data as Step[]);
  if (problems.length > 0) return { error: problems[0] };

  // The trigger's survey / group must belong to this account.
  const t = trigger.data;
  if ((t.type === "response" || t.type === "limit_reached") && !(await prisma.survey.findFirst({ where: { id: t.surveyId, ownerId: userId }, select: { id: true } })))
    return { error: "La encuesta ya no existe" };
  if (t.type === "contact_added" && !(await prisma.contactGroup.findFirst({ where: { id: t.groupId, userId }, select: { id: true } })))
    return { error: "El grupo de contactos ya no existe" };

  const nextRunAt = t.type === "scheduled" ? firstRun(t) : null;
  if (t.type === "scheduled" && !nextRunAt) return { error: "Elige la fecha y hora de ejecución." };
  await prisma.automation.update({ where: { id }, data: { status: "active", nextRunAt } });
  refresh(id);
  return {};
}

export async function deleteAutomation(id: string): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return { error: "No autenticado" };
  await prisma.automation.deleteMany({ where: { id, userId } });
  refresh();
  return {};
}
