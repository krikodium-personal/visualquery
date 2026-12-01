"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { LockChip, usePlan } from "@/components/account/PlanProvider";
import { deleteResponses } from "@/actions/response-admin";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type {
  AnalysisAnswerValue,
  AnalysisQuestion,
  AnalysisResponse,
} from "@/lib/analysis";
import { answerKeyLabel, formatChoiceWithOther } from "@/lib/question-options";

export function IndividualResponses({
  surveyId,
  questions,
  responses,
  customVariables = [],
  collectorNames = new Map(),
}: {
  surveyId: string;
  questions: AnalysisQuestion[];
  responses: AnalysisResponse[];
  customVariables?: { name: string; label: string }[];
  collectorNames?: Map<string, string>;
}) {
  const { has } = usePlan();
  const ordered = useMemo(
    () =>
      [...responses].sort(
        (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
      ),
    [responses],
  );
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState<"one" | "all" | null>(null);
  const [pending, setPending] = useState(false);
  const current = ordered[index] ?? null;

  if (ordered.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          No hay respuestas individuales para mostrar.
        </CardContent>
      </Card>
    );
  }

  async function handleDelete() {
    const target = ordered[Math.min(index, ordered.length - 1)];
    const ids = confirmOpen === "all" ? ordered.map((r) => r.id) : target ? [target.id] : [];
    setPending(true);
    const result = await deleteResponses(surveyId, ids);
    setPending(false);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    toast.success(`${result.deleted} respuesta${result.deleted === 1 ? "" : "s"} eliminada${result.deleted === 1 ? "" : "s"}`);
    setConfirmOpen(null);
    setIndex(0);
    router.refresh();
  }

  const safeIndex = Math.min(index, ordered.length - 1);
  const response = ordered[safeIndex] ?? current!;
  const answersByQuestion = new Map(
    response.answers.map((answer) => [answer.questionId, answer.value]),
  );

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle className="text-base">Respuestas individuales</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            {safeIndex + 1} de {ordered.length}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="icon-sm"
            variant="outline"
            disabled={safeIndex <= 0}
            onClick={() => setIndex((value) => Math.max(0, value - 1))}
            aria-label="Respuesta anterior"
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            size="icon-sm"
            variant="outline"
            disabled={safeIndex >= ordered.length - 1}
            onClick={() => setIndex((value) => Math.min(ordered.length - 1, value + 1))}
            aria-label="Respuesta siguiente"
          >
            <ChevronRight className="size-4" />
          </Button>
          {has("deleteResponses") ? (
            <>
              <Button size="sm" variant="outline" onClick={() => setConfirmOpen("one")}>
                <Trash2 className="size-4" />
                Eliminar
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmOpen("all")}>
                Eliminar todas
              </Button>
            </>
          ) : (
            <LockChip feature="deleteResponses" />
          )}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge variant="secondary">
            {response.completedAt ? "Completada" : "Parcial"}
          </Badge>
          {response.collectorId && collectorNames.get(response.collectorId) ? (
            <Badge variant="outline">{collectorNames.get(response.collectorId)}</Badge>
          ) : null}
          <span className="text-muted-foreground">
            Inicio: {formatDateTime(response.startedAt)}
          </span>
          {response.completedAt ? (
            <span className="text-muted-foreground">
              Fin: {formatDateTime(response.completedAt)}
            </span>
          ) : null}
        </div>

        {customVariables.some((variable) => response.variables[variable.name]) ? (
          <div className="flex flex-wrap gap-2 text-sm">
            {customVariables
              .filter((variable) => response.variables[variable.name])
              .map((variable) => (
                <Badge key={variable.name} variant="outline">
                  {variable.label || variable.name}: {response.variables[variable.name]}
                </Badge>
              ))}
          </div>
        ) : null}

        <ul className="flex flex-col gap-3">
          {questions.map((question) => {
            const value = answersByQuestion.get(question.id) ?? null;
            return (
              <li key={question.id} className="rounded-lg border px-3 py-3">
                <p className="text-sm font-medium">
                  Q{question.index}. {question.title}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {value === null || value === ""
                    ? "Sin respuesta"
                    : formatAnswer(value, question)}
                </p>
              </li>
            );
          })}
        </ul>
      </CardContent>
      <Dialog open={confirmOpen !== null} onOpenChange={(next) => !pending && !next && setConfirmOpen(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {confirmOpen === "all" ? "¿Eliminar estas respuestas?" : "¿Eliminar esta respuesta?"}
            </DialogTitle>
            <DialogDescription>
              {confirmOpen === "all"
                ? `Se van a borrar permanentemente las ${ordered.length} respuestas que muestran los filtros actuales.`
                : "Se va a borrar permanentemente esta respuesta."}{" "}
              Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={pending} onClick={() => setConfirmOpen(null)}>
              Cancelar
            </Button>
            <Button variant="destructive" disabled={pending} onClick={handleDelete}>
              {pending ? "Eliminando…" : "Eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("es-AR");
  } catch {
    return iso;
  }
}

function formatAnswer(value: AnalysisAnswerValue, question: AnalysisQuestion): string {
  const labels = new Map(question.options.map((option) => [option.value, option.label]));
  if (value === null) return "Sin respuesta";
  if (typeof value === "string") return labels.get(value) ?? value;
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map((entry) => labels.get(entry) ?? entry).join(" · ");
  const withOther = formatChoiceWithOther(value, labels);
  if (withOther !== null) return withOther;
  return Object.entries(value)
    .map(([key, entry]) => `${answerKeyLabel(key, labels)}: ${labels.get(String(entry)) ?? entry}`)
    .join(" · ");
}
