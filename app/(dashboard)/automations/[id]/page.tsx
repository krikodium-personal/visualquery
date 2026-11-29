import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AutomationEditor, type EditorData } from "@/components/automations/AutomationEditor";
import { stepsSchema, triggerSchema, type LogEntry } from "@/lib/automations/types";

export default async function AutomationPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const userId = session.user.id;
  const { id } = await params;

  const automation = await prisma.automation.findFirst({ where: { id, userId } });
  if (!automation) notFound();
  const trigger = triggerSchema.safeParse(automation.trigger);
  const steps = stepsSchema.safeParse(automation.steps);
  if (!trigger.success || !steps.success) notFound();

  const [surveys, groups, runs] = await Promise.all([
    prisma.survey.findMany({
      where: { ownerId: userId },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        questions: { select: { id: true, title: true, positionY: true }, orderBy: { positionY: "asc" } },
        collectors: { select: { id: true, name: true } },
      },
    }),
    prisma.contactGroup.findMany({ where: { userId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.automationRun.findMany({ where: { automationId: id }, orderBy: { createdAt: "desc" }, take: 30 }),
  ]);

  const data: EditorData = {
    id: automation.id,
    name: automation.name,
    status: automation.status,
    trigger: trigger.data,
    steps: steps.data,
    surveys: surveys.map((s) => ({
      id: s.id,
      title: s.title,
      questions: s.questions.map((q) => ({ id: q.id, title: q.title })),
      collectors: s.collectors,
    })),
    groups,
    runs: runs.map((r) => ({
      id: r.id,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      resumeAt: r.resumeAt?.toISOString() ?? null,
      error: r.error,
      log: (Array.isArray(r.log) ? r.log : []) as LogEntry[],
    })),
  };
  return <AutomationEditor data={data} />;
}
