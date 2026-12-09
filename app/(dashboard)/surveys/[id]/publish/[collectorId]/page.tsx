import { CollectorDetailLoader } from "@/components/surveys/CollectorDetailLoader";

export default async function CollectorPage({
  params,
}: {
  params: Promise<{ id: string; collectorId: string }>;
}) {
  const { id, collectorId } = await params;
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-8">
      <CollectorDetailLoader surveyId={id} collectorId={collectorId} />
    </div>
  );
}
