import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AutomationsList } from "@/components/automations/AutomationsList";
import { triggerSchema } from "@/lib/automations/types";

export default async function AutomationsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const rows = await prisma.automation.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
  });
  return (
    <AutomationsList
      items={rows.map((row) => ({
        id: row.id,
        name: row.name,
        status: row.status,
        triggerType: triggerSchema.safeParse(row.trigger).data?.type ?? "response",
        steps: Array.isArray(row.steps) ? row.steps.length : 0,
        triggered: row.triggeredCount,
        updatedAt: row.updatedAt.toISOString(),
      }))}
    />
  );
}
