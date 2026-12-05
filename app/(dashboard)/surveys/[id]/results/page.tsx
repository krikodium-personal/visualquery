import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseOptions } from "@/lib/question-options";
import { readAnswerValue, type AnalysisPayload } from "@/lib/analysis";
import { mergeCustomVariables, parseResponseVariables } from "@/lib/custom-variables";
import { parseAnalysisViews } from "@/lib/analysis-views";
import { SurveyResultsAnalysis } from "@/components/analysis/SurveyResultsAnalysis";
import type { QuestionType } from "@/lib/question-types";

export default async function SurveyResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();

  const survey = await prisma.survey.findFirst({
    where: { id, ownerId: session!.user.id },
    include: {
      questions: { orderBy: { createdAt: "asc" } },
      edges: true,
      collectors: { orderBy: { createdAt: "asc" }, select: { id: true, name: true, customVariables: true } },
      responses: {
        include: { answers: true },
        orderBy: { startedAt: "asc" },
      },
    },
  });

  if (!survey) notFound();

  const data: AnalysisPayload = {
    surveyTitle: survey.title,
    questions: survey.questions.map((question, index) => ({
      id: question.id,
      title: question.title,
      type: question.type as QuestionType,
      options: parseOptions(question.options),
      index: index + 1,
      isRoot: question.isRoot,
    })),
    edges: survey.edges.map((edge) => ({
      sourceQuestionId: edge.sourceQuestionId,
      targetQuestionId: edge.targetQuestionId,
      sourceOptionValue: edge.sourceOptionValue,
    })),
    collectors: survey.collectors.map((collector) => ({ id: collector.id, name: collector.name })),
    // Variables of all the links together; a response from a link without one just has it empty.
    customVariables: mergeCustomVariables(survey.collectors.map((collector) => collector.customVariables)).map((variable) => ({
      name: variable.name,
      label: variable.label ?? "",
    })),
    // Disqualified respondents are kept out of the results, like SurveyMonkey.
    responses: survey.responses
      .filter((response) => !response.disqualified)
      .map((response) => ({
      id: response.id,
      startedAt: response.startedAt.toISOString(),
      completedAt: response.completedAt?.toISOString() ?? null,
      collectorId: response.collectorId,
      variables: parseResponseVariables(response.variables),
      answers: response.answers.map((answer) => ({
        questionId: answer.questionId,
        value: readAnswerValue(answer.value),
      })),
    })),
  };

  return (
    <SurveyResultsAnalysis
      surveyId={survey.id}
      data={data}
      initialViews={parseAnalysisViews(survey.analysisViews)}
    />
  );
}
