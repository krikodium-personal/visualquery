"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import type { ActionResult } from "@/lib/action-result";
import { getUserLimits } from "@/lib/entitlements";
import { PLAN_NAMES } from "@/lib/plans";

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user) throw new Error("No autenticado");
  return session.user.id;
}

const nameSchema = z.string().trim().min(1, "Ingresa un nombre para el grupo").max(60, "El nombre es demasiado largo");

export async function createSurveyGroup(name: string): Promise<ActionResult> {
  const ownerId = await requireUserId();
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Nombre inválido" };
  const duplicate = await prisma.surveyGroup.findFirst({
    where: { ownerId, name: { equals: parsed.data, mode: "insensitive" } },
    select: { id: true },
  });
  if (duplicate) return { error: "Ya tienes un grupo con ese nombre" };
  const group = await prisma.surveyGroup.create({ data: { ownerId, name: parsed.data } });
  revalidatePath("/dashboard");
  return { id: group.id };
}

export async function renameSurveyGroup(groupId: string, name: string): Promise<ActionResult> {
  const ownerId = await requireUserId();
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Nombre inválido" };
  const duplicate = await prisma.surveyGroup.findFirst({
    where: { ownerId, id: { not: groupId }, name: { equals: parsed.data, mode: "insensitive" } },
    select: { id: true },
  });
  if (duplicate) return { error: "Ya tienes un grupo con ese nombre" };
  const result = await prisma.surveyGroup.updateMany({ where: { id: groupId, ownerId }, data: { name: parsed.data } });
  if (result.count === 0) return { error: "Grupo no encontrado" };
  revalidatePath("/dashboard");
  return {};
}

/** Deletes the group only; its surveys stay and go back to "Sin grupo". */
export async function deleteSurveyGroup(groupId: string): Promise<ActionResult> {
  const ownerId = await requireUserId();
  const result = await prisma.surveyGroup.deleteMany({ where: { id: groupId, ownerId } });
  if (result.count === 0) return { error: "Grupo no encontrado" };
  revalidatePath("/dashboard");
  return {};
}

/** Files a survey in one of the owner's groups, or takes it out of any group (groupId null). */
export async function moveSurveyToGroup(surveyId: string, groupId: string | null): Promise<ActionResult> {
  const ownerId = await requireUserId();
  if (groupId) {
    const group = await prisma.surveyGroup.findFirst({ where: { id: groupId, ownerId }, select: { id: true } });
    if (!group) return { error: "Grupo no encontrado" };
  }
  const result = await prisma.survey.updateMany({ where: { id: surveyId, ownerId }, data: { surveyGroupId: groupId } });
  if (result.count === 0) return { error: "Encuesta no encontrada" };
  revalidatePath("/dashboard");
  return {};
}

/** Same as moveSurveyToGroup for several surveys at once. */
export async function moveSurveysToGroup(surveyIds: string[], groupId: string | null): Promise<ActionResult> {
  const ownerId = await requireUserId();
  if (surveyIds.length === 0) return { error: "Selecciona al menos una encuesta" };
  if (groupId) {
    const group = await prisma.surveyGroup.findFirst({ where: { id: groupId, ownerId }, select: { id: true } });
    if (!group) return { error: "Grupo no encontrado" };
  }
  await prisma.survey.updateMany({ where: { id: { in: surveyIds }, ownerId }, data: { surveyGroupId: groupId } });
  revalidatePath("/dashboard");
  return {};
}

/** Hands the survey (questions, collectors and responses included) to another platform user. */
export async function transferSurvey(surveyId: string, email: string): Promise<ActionResult> {
  const ownerId = await requireUserId();
  const parsed = z.string().trim().toLowerCase().email("Ingresa un email válido").safeParse(email);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Email inválido" };

  const survey = await prisma.survey.findFirst({ where: { id: surveyId, ownerId }, select: { id: true, title: true } });
  if (!survey) return { error: "Encuesta no encontrada" };

  const recipient = await prisma.user.findUnique({ where: { email: parsed.data }, select: { id: true } });
  if (!recipient) return { error: "No hay ningún usuario de la plataforma con ese email." };
  if (recipient.id === ownerId) return { error: "La encuesta ya es tuya." };

  const { plan, limits } = await getUserLimits(recipient.id);
  if (limits.surveys !== null) {
    const count = await prisma.survey.count({ where: { ownerId: recipient.id } });
    if (count >= limits.surveys) {
      return { error: `Esa cuenta tiene el plan ${PLAN_NAMES[plan]} y ya llegó a su máximo de ${limits.surveys} encuestas.` };
    }
  }

  await prisma.$transaction([
    prisma.survey.update({ where: { id: surveyId }, data: { ownerId: recipient.id, surveyGroupId: null } }),
    // The previous owner's alerts about it no longer apply.
    prisma.surveyNotificationSetting.deleteMany({ where: { surveyId, userId: ownerId } }),
    prisma.notification.deleteMany({ where: { surveyId, userId: ownerId } }),
  ]);
  revalidatePath("/dashboard");
  return {};
}

export type SurveyAlertSettings = { onResponse: boolean; daily: boolean; weekly: boolean; onLimit: boolean };

export async function getSurveyAlertSettings(surveyId: string): Promise<SurveyAlertSettings | null> {
  const userId = await requireUserId();
  const survey = await prisma.survey.findFirst({
    where: { id: surveyId, ownerId: userId },
    select: { notificationSettings: { where: { userId }, select: { onResponse: true, daily: true, weekly: true, onLimit: true } } },
  });
  if (!survey) return null;
  const saved = survey.notificationSettings[0];
  if (saved) return saved;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { notifyResponses: true } });
  return { onResponse: false, daily: user?.notifyResponses ?? true, weekly: false, onLimit: true };
}

export async function saveSurveyAlertSettings(surveyId: string, settings: SurveyAlertSettings): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = z
    .object({ onResponse: z.boolean(), daily: z.boolean(), weekly: z.boolean(), onLimit: z.boolean() })
    .safeParse(settings);
  if (!parsed.success) return { error: "Ajustes inválidos" };
  const survey = await prisma.survey.findFirst({ where: { id: surveyId, ownerId: userId }, select: { id: true } });
  if (!survey) return { error: "Encuesta no encontrada" };
  await prisma.surveyNotificationSetting.upsert({
    where: { userId_surveyId: { userId, surveyId } },
    create: { userId, surveyId, ...parsed.data },
    update: parsed.data,
  });
  return {};
}
