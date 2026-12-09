import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseCustomVariables } from "@/lib/custom-variables";
import { CollectorDetail } from "@/components/surveys/CollectorDetail";

/** Loads one collector and renders its detail; shared by the full page and the modal route. */
export async function CollectorDetailLoader({
  surveyId,
  collectorId,
  inModal = false,
}: {
  surveyId: string;
  collectorId: string;
  inModal?: boolean;
}) {
  const id = surveyId;
  const session = await auth();

  const collector = await prisma.collector.findFirst({
    where: { id: collectorId, surveyId: id, survey: { ownerId: session!.user.id } },
    include: {
      survey: { select: { title: true, status: true } },
      _count: { select: { responses: true } },
    },
  });
  if (!collector) notFound();

  const headerList = await headers();
  const host = headerList.get("host") ?? "localhost:3000";
  const proto = headerList.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");

  return (
    <CollectorDetail
      inModal={inModal}
      surveyId={id}
      surveyTitle={collector.survey.title}
      surveyOpen={collector.survey.status === "published"}
      origin={`${proto}://${host.replace(/^app\./, "")}`}
      collector={{
        id: collector.id,
        name: collector.name,
        slug: collector.slug,
        open: collector.status === "open",
        responseCount: collector._count.responses,
        accessPassword: collector.accessPassword,
        responseLimit: collector.responseLimit,
        cutoffAt: collector.cutoffAt?.toISOString() ?? null,
        endRedirectUrl: collector.endRedirectUrl,
        disqualifyMessage: collector.disqualifyMessage,
        disqualifyRedirectUrl: collector.disqualifyRedirectUrl,
        customVariables: parseCustomVariables(collector.customVariables),
      }}
    />
  );
}
