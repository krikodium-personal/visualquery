import { Suspense } from "react";
import { CollectorDetailLoader } from "@/components/surveys/CollectorDetailLoader";
import { CollectorModal } from "@/components/surveys/CollectorModal";
import { CollectorDetailSkeleton } from "@/components/surveys/CollectorDetailSkeleton";

export default async function CollectorModalPage({
  params,
}: {
  params: Promise<{ id: string; collectorId: string }>;
}) {
  const { id, collectorId } = await params;
  // The modal frame shows at once; the collector's data streams in behind the skeleton.
  return (
    <CollectorModal>
      <Suspense fallback={<CollectorDetailSkeleton />}>
        <CollectorDetailLoader surveyId={id} collectorId={collectorId} inModal />
      </Suspense>
    </CollectorModal>
  );
}
