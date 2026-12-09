import { Suspense } from "react";
import { CollectorDetailSkeleton } from "@/components/surveys/CollectorDetailSkeleton";
import { CollectorModal } from "@/components/surveys/CollectorModal";
import { EmbedLoader } from "@/components/surveys/EmbedLoader";

export default async function CollectorEmbedModalPage({
  params,
}: {
  params: Promise<{ id: string; collectorId: string }>;
}) {
  const { id, collectorId } = await params;
  return (
    <CollectorModal>
      <Suspense fallback={<CollectorDetailSkeleton />}>
        <EmbedLoader surveyId={id} collectorId={collectorId} inModal />
      </Suspense>
    </CollectorModal>
  );
}
