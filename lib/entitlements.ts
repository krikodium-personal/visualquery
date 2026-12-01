import { prisma } from "@/lib/prisma";
import {
  FEATURE_LABELS,
  PLAN_NAMES,
  isPlanId,
  limitsOf,
  minPlanFor,
  type FeatureId,
  type PlanId,
  type PlanLimits,
} from "@/lib/plans";

/** Plan de la cuenta; un valor desconocido se trata como Gratis. */
export async function getUserPlan(userId: string): Promise<PlanId> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { plan: true } });
  return user && isPlanId(user.plan) ? user.plan : "free";
}

export async function getUserLimits(userId: string): Promise<{ plan: PlanId; limits: PlanLimits }> {
  const plan = await getUserPlan(userId);
  return { plan, limits: limitsOf(plan) };
}

/** Mensaje para cuando una función no está en el plan. */
export function featureLockedMessage(feature: FeatureId): string {
  return `«${FEATURE_LABELS[feature]}» está disponible desde el plan ${PLAN_NAMES[minPlanFor(feature)]}.`;
}

/** null si la cuenta puede usar la función; si no, el mensaje de error. */
export async function featureError(userId: string, feature: FeatureId): Promise<string | null> {
  const { limits } = await getUserLimits(userId);
  return limits.features[feature] ? null : featureLockedMessage(feature);
}

export function startOfMonth(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

/** Respuestas recibidas este mes en todas las encuestas de la cuenta. */
export async function responsesThisMonth(userId: string): Promise<number> {
  return prisma.response.count({
    where: { survey: { ownerId: userId }, startedAt: { gte: startOfMonth() } },
  });
}
