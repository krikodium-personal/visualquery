"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { togglePublish } from "@/actions/surveys";
import { CollectorList, type CollectorRow } from "@/components/surveys/CollectorList";
import { SharingSettings, type SharingValues } from "@/components/surveys/SharingSettings";
import { Card, CardContent, CardTitle } from "@/components/ui/card";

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
  // While the change is saving the switch already shows where it is going.
  const shownOpen = isPending ? !published : published;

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
      <Card
        className={
          published
            ? undefined
            : "bg-amber-500/10 ring-amber-500/40 dark:bg-amber-500/10 dark:ring-amber-400/40"
        }
      >
        <CardContent className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <CardTitle className="text-base">
              {published
                ? "La encuesta está abierta"
                : status === "closed"
                  ? "La encuesta está cerrada"
                  : "La encuesta está en borrador"}
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              {published
                ? "Cualquiera con el link de un recopilador abierto puede responderla. Si la cierras, deja de aceptar respuestas en todos."
                : noQuestions
                  ? "Agrega al menos una pregunta antes de publicarla."
                  : "No está aceptando respuestas. Ábrela para compartir los links."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={published}
            aria-label={published ? "Cerrar la encuesta" : "Abrir la encuesta"}
            onClick={handleToggle}
            disabled={isPending || (!published && noQuestions)}
            className={`relative inline-flex h-10 w-36 shrink-0 items-center rounded-2xl px-3 text-sm font-bold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed ${
              isPending ? "opacity-80" : "disabled:opacity-60"
            } ${
              shownOpen
                ? "justify-start bg-emerald-500 text-white"
                : "justify-end bg-muted-foreground/40 text-foreground"
            }`}
          >
            <span
              aria-hidden="true"
              className={`absolute top-1 size-8 rounded-xl bg-white shadow-sm transition-all ${
                shownOpen ? "left-[calc(100%-2.25rem)]" : "left-1"
              }`}
            />
            <span className="relative">
              {isPending
                ? published
                  ? "Cerrando…"
                  : "Abriendo…"
                : published
                  ? "Abierta"
                  : "Cerrada"}
            </span>
          </button>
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
