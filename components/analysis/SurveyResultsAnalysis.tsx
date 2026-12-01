"use client";

import { useMemo, useState } from "react";
import { Download, GitBranch, ListTree, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LockNotice, usePlan } from "@/components/account/PlanProvider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AnalysisRulesPanel } from "@/components/analysis/AnalysisRulesPanel";
import { AnalysisViewsBar } from "@/components/analysis/AnalysisViewsBar";
import { CompareResults } from "@/components/analysis/CompareResults";
import { IndividualResponses } from "@/components/analysis/IndividualResponses";
import { QuestionResultCard } from "@/components/analysis/QuestionResultCard";
import { ResponseFlowChart } from "@/components/analysis/ResponseFlowChart";
import { buildResponsesCsv, downloadCsv } from "@/lib/export-csv";
import type { AnalysisPayload } from "@/lib/analysis";
import {
  activeCompare,
  activeRuleChips,
  activeShow,
  applyFilterRules,
  countActiveRules,
  deleteParameter,
  EMPTY_RULES,
  visibleQuestions,
  type AnalysisRulesState,
} from "@/lib/analysis-rules";
import type { AnalysisView } from "@/lib/analysis-views";

export function SurveyResultsAnalysis({
  surveyId,
  data,
  initialViews,
}: {
  surveyId: string;
  data: AnalysisPayload;
  initialViews: AnalysisView[];
}) {
  const { has } = usePlan();
  const [rules, setRules] = useState<AnalysisRulesState>(() => structuredClone(EMPTY_RULES));
  const [views, setViews] = useState<AnalysisView[]>(initialViews);
  const [activeViewId, setActiveViewId] = useState<string | null>(null);
  const [tab, setTab] = useState("summary");

  // Which collector (link) the responses came through; "all" shows everything.
  const [collectorFilter, setCollectorFilter] = useState<string>("all");
  const hasOrphanResponses = data.responses.some((r) => r.collectorId === null);
  const collectorResponses = useMemo(
    () =>
      collectorFilter === "all"
        ? data.responses
        : data.responses.filter((r) =>
            collectorFilter === "none" ? r.collectorId === null : r.collectorId === collectorFilter,
          ),
    [data.responses, collectorFilter],
  );

  const filteredResponses = useMemo(
    () => applyFilterRules(collectorResponses, rules.filters),
    [collectorResponses, rules.filters],
  );

  const compare = activeCompare(rules);
  const show = activeShow(rules);

  const questionsShown = useMemo(
    () => visibleQuestions(data.questions, show),
    [data.questions, show],
  );

  const activeCount = countActiveRules(rules);
  const chips = activeRuleChips(rules, data.questions);
  const totalResponses = collectorResponses.length;
  const filteredCount = filteredResponses.length;
  const completedResponses = filteredResponses.filter((r) => r.completedAt).length;
  const completionRate =
    filteredCount === 0 ? 0 : Math.round((completedResponses / filteredCount) * 100);
  const compareOn = Boolean(compare);

  function clearRules() {
    setRules(structuredClone(EMPTY_RULES));
    setActiveViewId(null);
    if (tab === "compare") setTab("summary");
  }

  function removeChip(id: string, kind: "filter" | "compare" | "show") {
    setActiveViewId(null);
    setRules((current) => deleteParameter(current, kind, id));
    if (kind === "compare" && tab === "compare") setTab("summary");
  }

  function exportCsv() {
    const csv = buildResponsesCsv(
      questionsShown,
      filteredResponses,
      data.customVariables.map((variable) => variable.name),
      new Map(data.collectors.map((collector) => [collector.id, collector.name])),
    );
    const slug = data.surveyTitle
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    downloadCsv(`${slug || "encuesta"}-respuestas.csv`, csv);
  }

  function applyView(view: AnalysisView) {
    setRules(structuredClone(view.rules));
    setActiveViewId(view.id);
    if (activeCompare(view.rules)) setTab("compare");
    else if (tab === "compare") setTab("summary");
  }

  function updateRules(next: AnalysisRulesState) {
    setActiveViewId(null);
    setRules(next);
    if (activeCompare(next)) setTab("compare");
    else if (tab === "compare") setTab("summary");
  }

  return (
    <div className="flex w-full flex-col gap-6 px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Análisis</h2>
          <p className="text-sm text-muted-foreground">{data.surveyTitle}</p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(value) => setTab(String(value))}>
        <TabsList variant="line">
          <TabsTrigger value="summary" className="gap-1.5 px-3">
            <ListTree className="size-3.5" />
            Resumen por pregunta
          </TabsTrigger>
          <TabsTrigger value="individual" className="gap-1.5 px-3">
            <Users className="size-3.5" />
            Respuestas individuales
          </TabsTrigger>
          <TabsTrigger value="flow" className="gap-1.5 px-3">
            <GitBranch className="size-3.5" />
            Flujo
          </TabsTrigger>
          {compareOn ? (
            <TabsTrigger value="compare" className="gap-1.5 px-3">
              Comparar
            </TabsTrigger>
          ) : null}
        </TabsList>

        <div className="mt-4 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-4 lg:sticky lg:top-4">
          {!has("analysisTools") ? <LockNotice feature="analysisTools" /> : null}
          {has("analysisTools") ? (
          <>
          <AnalysisRulesPanel
            open
            inline
            onOpenChange={() => {}}
            questions={data.questions}
            customVariables={data.customVariables}
            value={rules}
            onChange={updateRules}
          />
          <AnalysisViewsBar
        surveyId={surveyId}
        views={views}
        rules={rules}
        activeViewId={activeViewId}
        onViewsChange={setViews}
        onApplyView={applyView}
      />
          </>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-wrap justify-end gap-2">
          {data.collectors.length > 1 || hasOrphanResponses ? (
            <select
              aria-label="Filtrar por recopilador"
              className="h-9 rounded-md border bg-background px-2 text-sm"
              value={collectorFilter}
              onChange={(event) => setCollectorFilter(event.target.value)}
            >
              <option value="all">Todos los recopiladores</option>
              {data.collectors.map((collector) => (
                <option key={collector.id} value={collector.id}>
                  {collector.name}
                </option>
              ))}
              {hasOrphanResponses ? <option value="none">Recopilador eliminado</option> : null}
            </select>
          ) : null}
          <Button variant="outline" className="gap-1.5" onClick={exportCsv}>
            <Download className="size-4" />
            Exportar CSV
          </Button>
        </div>


      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Respuestas
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{filteredCount}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Completadas
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{completedResponses}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Tasa de finalización
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{completionRate}%</CardContent>
        </Card>
      </div>

      {activeCount > 0 ? (
        <div className="rounded-xl border border-blue-300 bg-blue-50 px-4 py-3 dark:border-blue-800 dark:bg-blue-950/40">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Parámetros activos · {filteredCount} de {totalResponses} encuestados
            {show
              ? ` · ${questionsShown.length} de ${data.questions.length} preguntas`
              : ""}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {chips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => removeChip(chip.id, chip.kind)}
                className="inline-flex max-w-full items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-xs hover:bg-muted"
                title="Quitar parámetro"
              >
                <span className="truncate">{chip.label}</span>
                <X className="size-3 shrink-0 opacity-60" />
              </button>
            ))}
            <Button variant="ghost" size="xs" onClick={clearRules}>
              Limpiar parámetros
            </Button>
          </div>
        </div>
      ) : null}

        <TabsContent value="summary" className="mt-4">
          {questionsShown.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                {data.questions.length === 0
                  ? "Esta encuesta todavía no tiene preguntas."
                  : "La regla Mostrar no deja ninguna pregunta visible."}
              </CardContent>
            </Card>
          ) : (
            <div className="flex flex-col gap-4">
              {questionsShown.map((question) => (
                <QuestionResultCard
                  key={question.id}
                  question={question}
                  responses={filteredResponses}
                />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="individual" className="mt-4">
          <IndividualResponses
            surveyId={surveyId}
            questions={questionsShown}
            responses={filteredResponses}
            customVariables={data.customVariables}
            collectorNames={new Map(data.collectors.map((collector) => [collector.id, collector.name]))}
          />
        </TabsContent>

        <TabsContent value="flow" className="mt-4">
          {has("responseFlow") ? (
            <ResponseFlowChart
              questions={questionsShown}
              edges={data.edges}
              responses={filteredResponses}
            />
          ) : (
            <LockNotice feature="responseFlow">Muestra por dónde avanzó cada persona. Disponible en Business.</LockNotice>
          )}
        </TabsContent>

        {compare ? (
          <TabsContent value="compare" className="mt-4">
            <CompareResults
              questions={questionsShown}
              responses={filteredResponses}
              compare={compare}
            />
          </TabsContent>
        ) : null}
        </div>
        </div>
      </Tabs>

    </div>
  );
}
