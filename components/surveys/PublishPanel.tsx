"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { togglePublish } from "@/actions/surveys";
import { CollectorList, type CollectorRow } from "@/components/surveys/CollectorList";
import { SharingSettings, type SharingValues } from "@/components/surveys/SharingSettings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** Publicación: survey on/off, its collectors (links) and the settings they all share. */
export function PublishPanel({
  surveyId,
  status,
  questionCount,
  origin,
  collectors,
  surveyTitle,
  sharing,
}: {
  surveyId: string;
  status: "draft" | "published" | "closed";
  questionCount: number;
  origin: string;
  collectors: CollectorRow[];
  surveyTitle: string;
  sharing: SharingValues;
}) {
  const [isPending, startTransition] = useTransition();

  const published = status === "published";
  const noQuestions = questionCount === 0;

  const handleToggle = () =>
    startTransition(async () => {
      try {
        await togglePublish(surveyId);
        toast.success(published ? "Encuesta cerrada" : "Encuesta abierta");
      } catch {
        toast.error("No se pudo cambiar el estado");
      }
    });

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {published
              ? "La encuesta está abierta"
              : status === "closed"
                ? "La encuesta está cerrada"
                : "La encuesta está en borrador"}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            {published
              ? "Cualquiera con el link de un recopilador abierto puede responderla. Si la cierras, deja de aceptar respuestas en todos."
              : noQuestions
                ? "Agrega al menos una pregunta antes de publicarla."
                : "No está aceptando respuestas. Ábrela para compartir los links."}
          </p>
          <div>
            <Button onClick={handleToggle} disabled={isPending || (!published && noQuestions)}>
              {isPending ? "Guardando..." : published ? "Cerrar" : "Abrir"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <CollectorList
        surveyId={surveyId}
        origin={origin}
        collectors={collectors}
        surveyOpen={published}
      />

      <SharingSettings surveyId={surveyId} surveyTitle={surveyTitle} initial={sharing} />
    </div>
  );
}
