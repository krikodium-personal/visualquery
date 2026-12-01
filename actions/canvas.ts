"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { QUESTION_TYPE_VALUES } from "@/lib/question-types";
import { featureLockedMessage, getUserLimits } from "@/lib/entitlements";
import { ADVANCED_QUESTION_TYPES, PLAN_NAMES, minPlanFor, type FeatureId } from "@/lib/plans";

const ADVANCED_TYPES: readonly string[] = ADVANCED_QUESTION_TYPES;

function hasQuota(options: unknown): boolean {
  return Array.isArray(options) && options.some((o) => o && typeof o === "object" && (o as { quota?: unknown }).quota != null);
}

async function requireSurveyOwnership(surveyId: string) {
  const session = await auth();
  if (!session?.user) throw new Error("No autenticado");
  const survey = await prisma.survey.findFirst({
    where: { id: surveyId, ownerId: session.user.id },
  });
  if (!survey) throw new Error("Encuesta no encontrada");
  return survey;
}

const DATA_IMAGE_PATTERN = /^data:image\/(png|jpeg|webp|gif);base64,[a-zA-Z0-9+/=\s]+$/;

const optionalOptionImage = z
  .string()
  .trim()
  .max(2_800_000, "La imagen de la opción supera el tamaño máximo permitido")
  .refine(
    (value) =>
      value === "" ||
      (/^https?:\/\//.test(value) && value.length <= 2000) ||
      DATA_IMAGE_PATTERN.test(value),
    "La imagen de la opción tiene que ser un archivo subido o una URL http(s)",
  )
  .transform((value) => (value === "" ? undefined : value))
  .optional();

const optionSchema = z.object({
  value: z.string().min(1),
  label: z.string().min(1),
  imageUrl: optionalOptionImage,
  imageFocusX: z.number().min(0).max(100).optional(),
  imageFocusY: z.number().min(0).max(100).optional(),
  imageZoom: z.number().min(1).max(4).optional(),
  kind: z
    .enum([
      "row",
      "column",
      "choice",
      "scale_left",
      "scale_center",
      "scale_right",
      "other",
      "none",
      "rating_shape",
      "rating_color",
      "rating_labels",
      "rating_split",
    ])
    .optional(),
  columnValue: z.string().optional(),
  // «Otra» / comment field settings (dropdown): only meaningful on the option of kind "other".
  otherMode: z.enum(["option", "comment"]).optional(),
  otherMultiline: z.boolean().optional(),
  otherSize: z.number().int().min(5).max(100).optional(),
  otherValidation: z
    .enum(["any", "text_length", "integer", "decimal", "date_us", "date_intl", "email"])
    .optional(),
  otherMinLength: z.number().int().min(0).max(2000).optional(),
  otherMaxLength: z.number().int().min(1).max(2000).optional(),
  otherErrorMessage: z.string().max(300).optional(),
  otherInvalidMessage: z.string().max(300).optional(),
  // Logic: answering this option ends the survey or disqualifies the respondent.
  action: z.enum(["end", "disqualify"]).optional(),
  // Quota: max completed responses that may pick this option; absent = unlimited.
  quota: z.number().int().positive().max(1_000_000).optional(),
  isCorrect: z.boolean().optional(),
  points: z.number().int().nonnegative().optional(),
});

const questionPayloadSchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  type: z.enum(QUESTION_TYPE_VALUES),
  options: z.array(optionSchema).optional(),
  positionX: z.number(),
  positionY: z.number(),
  isRoot: z.boolean(),
  required: z.boolean(),
  scoringEnabled: z.boolean(),
  minSelections: z.number().int().positive().nullable(),
  maxSelections: z.number().int().positive().nullable(),
  selectionErrorMessage: z.string().max(500).nullable(),
  requiredErrorMessage: z.string().max(500).nullable(),
  description: z.string().max(1000).nullable(),
  randomizeOptions: z.boolean(),
  orderMode: z.string().max(20).nullable(),
  keepLastOption: z.boolean(),
}).refine(
  (question) =>
    question.type === "multi_choice" ||
    question.type === "image_choice" ||
    question.type === "dropdown_matrix" ||
    (question.minSelections === null &&
      question.maxSelections === null &&
      question.selectionErrorMessage === null),
  { message: "Los límites de selección sólo se admiten en preguntas con casillas" },
).refine(
  (question) =>
    question.minSelections === null ||
    question.maxSelections === null ||
    question.minSelections <= question.maxSelections,
  { message: "El mínimo de selecciones no puede superar el máximo" },
).refine(
  (question) =>
    question.maxSelections === null || question.maxSelections <= (question.options?.length ?? 0),
  { message: "El máximo de selecciones no puede superar la cantidad de opciones" },
).refine(
  (question) =>
    !question.scoringEnabled ||
    question.type === "single_choice" ||
    question.type === "multi_choice" ||
    question.type === "dropdown" ||
    question.type === "image_choice",
  { message: "El modo test sólo se admite en preguntas con opciones seleccionables" },
);

const edgePayloadSchema = z.object({
  sourceQuestionId: z.string(),
  targetQuestionId: z.string(),
  sourceOptionValue: z.string().nullable(),
});

const applyPayloadSchema = z.object({
  questions: z.array(questionPayloadSchema),
  edges: z.array(edgePayloadSchema),
});

/**
 * Persists the whole local canvas graph in one shot (the editor only calls
 * this on an explicit "Aplicar cambios" click, not on every interaction).
 * Questions are diffed against the DB (create/update/delete); edges are
 * simply replaced wholesale since the graph is always small.
 */
export async function applyCanvasChanges(
  surveyId: string,
  payload: z.infer<typeof applyPayloadSchema>,
): Promise<{ questionIdMap: Record<string, string> }> {
  const survey = await requireSurveyOwnership(surveyId);
  const { questions, edges } = applyPayloadSchema.parse(payload);

  const existing = await prisma.question.findMany({
    where: { surveyId },
    select: { id: true, type: true, scoringEnabled: true, options: true },
  });
  const existingIds = new Set(existing.map((q) => q.id));
  const incomingIds = new Set(questions.map((q) => q.id));

  // Límites del plan: solo se bloquea lo que se agrega; quitar cosas siempre se puede.
  const { plan, limits } = await getUserLimits(survey.ownerId);
  const before = new Map(existing.map((q) => [q.id, q]));
  if (limits.questionsPerSurvey !== null && questions.length > limits.questionsPerSurvey && questions.length > existing.length) {
    throw new Error(
      `El plan ${PLAN_NAMES[plan]} permite hasta ${limits.questionsPerSurvey} preguntas por encuesta. Pasa a ${PLAN_NAMES[minPlanFor("advancedQuestions")]} para tener más.`,
    );
  }
  const locked = (feature: FeatureId) => {
    throw new Error(featureLockedMessage(feature));
  };
  for (const q of questions) {
    const old = before.get(q.id);
    if (!limits.features.advancedQuestions && ADVANCED_TYPES.includes(q.type) && old?.type !== q.type) locked("advancedQuestions");
    if (!limits.features.testMode && q.scoringEnabled && !old?.scoringEnabled) locked("testMode");
    if (!limits.features.optionQuotas && hasQuota(q.options) && !hasQuota(old?.options)) locked("optionQuotas");
  }

  const toDelete = [...existingIds].filter((id) => !incomingIds.has(id));
  const toCreate = questions.filter((q) => !existingIds.has(q.id));
  const toUpdate = questions.filter((q) => existingIds.has(q.id));

  const questionIdMap: Record<string, string> = {};

  await prisma.$transaction(
    async (tx) => {
      if (toDelete.length > 0) {
        await tx.question.deleteMany({ where: { id: { in: toDelete } } });
      }

      for (const q of toUpdate) {
        await tx.question.update({
          where: { id: q.id },
          data: {
            title: q.title,
            type: q.type,
            options: q.options ?? undefined,
            positionX: q.positionX,
            positionY: q.positionY,
            required: q.required,
            scoringEnabled: q.scoringEnabled,
            minSelections: q.minSelections,
            maxSelections: q.maxSelections,
            selectionErrorMessage: q.selectionErrorMessage,
            requiredErrorMessage: q.requiredErrorMessage,
            description: q.description,
            randomizeOptions: q.randomizeOptions,
            orderMode: q.orderMode,
            keepLastOption: q.keepLastOption,
          },
        });
      }

      for (const q of toCreate) {
        const created = await tx.question.create({
          data: {
            surveyId,
            title: q.title,
            type: q.type,
            options: q.options ?? undefined,
            positionX: q.positionX,
            positionY: q.positionY,
            isRoot: q.isRoot,
            required: q.required,
            scoringEnabled: q.scoringEnabled,
            minSelections: q.minSelections,
            maxSelections: q.maxSelections,
            selectionErrorMessage: q.selectionErrorMessage,
            requiredErrorMessage: q.requiredErrorMessage,
            description: q.description,
            randomizeOptions: q.randomizeOptions,
            orderMode: q.orderMode,
            keepLastOption: q.keepLastOption,
          },
        });
        questionIdMap[q.id] = created.id;
      }

      await tx.edge.deleteMany({ where: { surveyId } });
      if (edges.length > 0) {
        await tx.edge.createMany({
          data: edges.map((e) => ({
            surveyId,
            sourceQuestionId: questionIdMap[e.sourceQuestionId] ?? e.sourceQuestionId,
            targetQuestionId: questionIdMap[e.targetQuestionId] ?? e.targetQuestionId,
            sourceOptionValue: e.sourceOptionValue,
          })),
        });
      }
    },
    {
      // Neon cold starts + concurrent autosaves need more than the 2s default.
      maxWait: 15_000,
      timeout: 30_000,
    },
  );

  revalidatePath(`/surveys/${surveyId}/questions`);
  revalidatePath(`/surveys/${surveyId}/results`);
  revalidatePath("/dashboard");

  // Deleting cards can leave a group empty; an empty group has no box to show.
  await prisma.questionGroup.deleteMany({ where: { surveyId, questions: { none: {} } } });

  return { questionIdMap };
}
