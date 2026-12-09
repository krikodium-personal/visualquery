import { EmbedLoader } from "@/components/surveys/EmbedLoader";

export default async function CollectorEmbedPage({
  params,
}: {
  params: Promise<{ id: string; collectorId: string }>;
}) {
  const { id, collectorId } = await params;
  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-8">
      <EmbedLoader surveyId={id} collectorId={collectorId} />
    </div>
  );
}
