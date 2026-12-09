import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { fireLimitReachedEvent } from "@/lib/automations/engine";

export const NOTIFICATION_WINDOW_DAYS = 30;

/** Calendar day (YYYY-MM-DD) in the owner's timezone, used to group "new responses" per day. */
function localDay(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(date);
}

/** ISO week key (YYYY-Www) in the owner's timezone, used to group the weekly summary. */
function localWeek(date = new Date()): string {
  const [year, month, day] = localDay(date).split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1, day));
  const weekday = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - weekday);
  const firstDay = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((target.getTime() - firstDay.getTime()) / 86_400_000 + 1) / 7);
  return `${target.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/**
 * Records a completed response for the survey owner: one "new_responses" notification per
 * survey per day with a running count, plus a once-only "limit_reached" when the cap is hit.
 * Never throws — a notification failing must not break the respondent's submission.
 */
export async function notifyResponseCompleted(
  surveyId: string,
  collectorId: string | null = null,
  responseId: string | null = null,
) {
  try {
    const survey = await prisma.survey.findUnique({
      where: { id: surveyId },
      select: {
        ownerId: true,
        owner: { select: { notifyResponses: true } },
        notificationSettings: { select: { userId: true, onResponse: true, daily: true, weekly: true, onLimit: true } },
      },
    });
    if (!survey) return;

    const base = { userId: survey.ownerId, surveyId };
    // Per-survey settings win; without them the account-wide switch decides the daily summary.
    const saved = survey.notificationSettings.find((setting) => setting.userId === survey.ownerId);
    const settings = saved ?? { onResponse: false, daily: survey.owner.notifyResponses, weekly: false, onLimit: true };

    const bump = (type: string, day: string) =>
      prisma.notification.upsert({
        where: { userId_surveyId_type_day: { ...base, type, day } },
        create: { ...base, type, day, count: 1 },
        update: { count: { increment: 1 }, readAt: null },
      });
    if (settings.onResponse) await bump("new_response", responseId ?? `r-${Date.now()}`);
    if (settings.daily) await bump("new_responses", localDay());
    if (settings.weekly) await bump("weekly_responses", localWeek());

    const collector = collectorId
      ? await prisma.collector.findUnique({
          where: { id: collectorId },
          select: { name: true, responseLimit: true, _count: { select: { responses: true } } },
        })
      : null;
    if (settings.onLimit && collector && collector.responseLimit !== null && collector._count.responses >= collector.responseLimit) {
      await prisma.notification.upsert({
        where: {
          userId_surveyId_type_day: { ...base, type: "limit_reached", day: `once-${collectorId}` },
        },
        create: { ...base, type: "limit_reached", day: `once-${collectorId}`, count: 1, detail: collector.name },
        update: {},
      });
      if (collectorId && collector._count.responses === collector.responseLimit) {
        after(() => fireLimitReachedEvent(surveyId, collectorId).catch((e) => console.error("Automations", e)));
      }
    }
  } catch (error) {
    console.error("No se pudo registrar la notificación", error);
  }
}
