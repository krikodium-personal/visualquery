import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AiSurveyDialog } from "./ai-survey-dialog";
import { NewSurveyForm } from "./new-survey-form";
import { SurveyDashboardList } from "./survey-dashboard-list";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ grupo?: string }> }) {
  const session = await auth();
  const { grupo } = await searchParams;
  const groups = await prisma.surveyGroup.findMany({
    where: { ownerId: session!.user.id },
    orderBy: { name: "asc" },
    select: { id: true, name: true, _count: { select: { surveys: true } } },
  });
  const allSurveys = await prisma.survey.findMany({
    where: { ownerId: session!.user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      _count: { select: { responses: true } },
      // The dashboard links to the survey's first (oldest) public link.
      collectors: { orderBy: { createdAt: "asc" }, take: 1, select: { slug: true } },
    },
  });
  const selected = grupo === "sin" ? "none" : groups.some((group) => group.id === grupo) ? grupo! : "all";
  const surveys =
    selected === "all"
      ? allSurveys
      : allSurveys.filter((survey) => (selected === "none" ? survey.surveyGroupId === null : survey.surveyGroupId === selected));
  const groupOptions = groups.map((group) => ({ id: group.id, name: group.name }));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Tus encuestas</h1>
          <p className="text-muted-foreground">Crea una nueva o sigue editando una existente.</p>
        </div>
        <div className="flex items-center gap-2">
          <AiSurveyDialog />
          <NewSurveyForm />
        </div>
      </div>

      <SurveyDashboardList
        surveys={surveys.map((survey) => ({
          id: survey.id,
          title: survey.title,
          status: survey.status,
          slug: survey.collectors[0]?.slug ?? survey.slug,
          responseCount: survey._count.responses,
          updatedAt: survey.updatedAt.toISOString(),
          groupId: survey.surveyGroupId,
        }))}
        groups={groupOptions}
        groupCounts={Object.fromEntries(groups.map((group) => [group.id, group._count.surveys]))}
        total={allSurveys.length}
        ungrouped={allSurveys.filter((survey) => survey.surveyGroupId === null).length}
        selectedGroup={selected}
        emptyMessage={allSurveys.length === 0 ? "Todavía no creaste ninguna encuesta." : "No hay encuestas en este grupo."}
      />
    </div>
  );
}
