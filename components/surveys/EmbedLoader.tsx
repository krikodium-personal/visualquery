import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseCustomVariables } from "@/lib/custom-variables";
import { findRootQuestion } from "@/lib/flow-engine";
import { emailQuestionOf } from "@/lib/email-embed";
import { EmbedPanel } from "@/components/surveys/EmbedPanel";

/** Loads one collector for the embed screen; shared by the full page and the modal route. */
export async function EmbedLoader({
  surveyId,
  collectorId,
  inModal = false,
}: {
  surveyId: string;
  collectorId: string;
  inModal?: boolean;
}) {
  const session = await auth();
  const collector = await prisma.collector.findFirst({
    where: { id: collectorId, surveyId, survey: { ownerId: session!.user.id } },
    include: {
      survey: {
        select: {
          status: true,
          questions: { orderBy: { createdAt: "asc" }, select: { id: true, isRoot: true, type: true, title: true, options: true } },
          edges: { select: { targetQuestionId: true } },
        },
      },
    },
  });
  if (!collector) notFound();
  const emailQuestion = emailQuestionOf(findRootQuestion(collector.survey.questions, collector.survey.edges));

  const headerList = await headers();
  const host = headerList.get("host") ?? "localhost:3000";
  const proto = headerList.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");

  return (
    <EmbedPanel
      inModal={inModal}
      surveyId={surveyId}
      collectorId={collector.id}
      collectorName={collector.name}
      slug={collector.slug}
      origin={`${proto}://${host.replace(/^app\./, "")}`}
      surveyOpen={collector.survey.status === "published"}
      collectorOpen={collector.status === "open"}
      customVariables={parseCustomVariables(collector.customVariables)}
      emailQuestion={emailQuestion}
    />
  );
}
