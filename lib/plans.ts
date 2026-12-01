/** Propuesta de planes. Precios en USD por mes; el anual equivale a ~2 meses gratis. */
export type PlanId = "free" | "pro" | "business" | "enterprise";

/** Prices and flags only; the wording of each plan lives in the marketing content (es/en). */
export type Plan = {
  id: PlanId;
  /** USD per month billed monthly; null = custom pricing. */
  monthly: number | null;
  /** USD per month billed yearly. */
  yearly: number | null;
  highlighted?: boolean;
  /** AI credits per calendar month; null = custom. */
  aiMonthly: number | null;
};

/** Extra responses are sold per 1,000 (marginal cost is ~US$0.00002 each; see pricing notes). */
export const EXTRA_RESPONSES_PRICE_PER_1000_USD = 1;
/** Extra AI credits: 2x their cost (1 credit = US$0.004 of model usage). */
export const EXTRA_AI_CREDITS_PRICE_PER_1000_USD = 8;

export const PLANS: Plan[] = [
  { id: "free", monthly: 0, yearly: 0, aiMonthly: 50 },
  { id: "pro", monthly: 12, yearly: 10, highlighted: true, aiMonthly: 700 },
  { id: "business", monthly: 32, yearly: 27, aiMonthly: 2200 },
  { id: "enterprise", monthly: null, yearly: null, aiMonthly: null },
];

export function yearlySavingsPercent(plan: Plan): number {
  if (!plan.monthly || !plan.yearly) return 0;
  return Math.round((1 - plan.yearly / plan.monthly) * 100);
}

/**
 * AI usage is metered in credits: 1 credit = 1,000 cost-weighted tokens (input + 5 x output, since
 * output costs 5x more), i.e. ~US$0.004 with claude-opus-5-5. A 10-question survey is ~11 credits.
 * Allowances: 50 -> ~US$0.20, 700 -> ~US$2.80 (~23% of Pro), 2200 -> ~US$8.80 (~27% of Business).
 * If you change a number, update the matching line in components/marketing/content.ts.
 *
 * Cada cuenta guarda su plan (User.plan). Sin cobros todavía: se cambia a mano en la base.
 */

/** Funciones que dependen del plan. El texto de cada una vive en FEATURE_LABELS. */
export type FeatureId =
  | "advancedQuestions"
  | "fullDesign"
  | "noBranding"
  | "answerEndings"
  | "collectorOptions"
  | "sharing"
  | "notifications"
  | "analysisTools"
  | "deleteResponses"
  | "automations"
  | "optionQuotas"
  | "customVariables"
  | "advancedFilters"
  | "responseFlow"
  | "testMode";

export type PlanLimits = {
  /** null = sin límite. */
  surveys: number | null;
  questionsPerSurvey: number | null;
  responsesPerMonth: number | null;
  collectorsPerSurvey: number | null;
  features: Record<FeatureId, boolean>;
};

const PRO_FEATURES: FeatureId[] = [
  "advancedQuestions",
  "fullDesign",
  "noBranding",
  "answerEndings",
  "collectorOptions",
  "sharing",
  "notifications",
  "analysisTools",
  "deleteResponses",
  "automations",
];
const BUSINESS_FEATURES: FeatureId[] = [
  ...PRO_FEATURES,
  "optionQuotas",
  "customVariables",
  "advancedFilters",
  "responseFlow",
  "testMode",
];

function featureSet(enabled: FeatureId[]): Record<FeatureId, boolean> {
  const all = [...BUSINESS_FEATURES];
  return Object.fromEntries(all.map((id) => [id, enabled.includes(id)])) as Record<FeatureId, boolean>;
}

/** Si cambias un número, actualiza también el texto del plan en components/marketing/content.ts. */
export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
  free: { surveys: 3, questionsPerSurvey: 10, responsesPerMonth: 100, collectorsPerSurvey: 1, features: featureSet([]) },
  pro: {
    surveys: null,
    questionsPerSurvey: null,
    responsesPerMonth: 2000,
    collectorsPerSurvey: 5,
    features: featureSet(PRO_FEATURES),
  },
  business: {
    surveys: null,
    questionsPerSurvey: null,
    responsesPerMonth: 20000,
    collectorsPerSurvey: null,
    features: featureSet(BUSINESS_FEATURES),
  },
  enterprise: {
    surveys: null,
    questionsPerSurvey: null,
    responsesPerMonth: null,
    collectorsPerSurvey: null,
    features: featureSet(BUSINESS_FEATURES),
  },
};

export function isPlanId(value: unknown): value is PlanId {
  return value === "free" || value === "pro" || value === "business" || value === "enterprise";
}

export function limitsOf(planId: PlanId): PlanLimits {
  return PLAN_LIMITS[planId];
}

export function planHas(planId: PlanId, feature: FeatureId): boolean {
  return PLAN_LIMITS[planId].features[feature];
}

/** Plan más barato que incluye la función. */
export function minPlanFor(feature: FeatureId): PlanId {
  return (["free", "pro", "business", "enterprise"] as const).find((id) => PLAN_LIMITS[id].features[feature]) ?? "enterprise";
}

export const PLAN_NAMES: Record<PlanId, string> = {
  free: "Gratis",
  pro: "Pro",
  business: "Business",
  enterprise: "Enterprise",
};

export const FEATURE_LABELS: Record<FeatureId, string> = {
  advancedQuestions: "Tipos de pregunta avanzados",
  fullDesign: "Diseño completo y pantallas de bienvenida y cierre",
  noBranding: "Encuestas sin el aviso de Questella",
  answerEndings: "Final y descalificación por respuesta",
  collectorOptions: "Contraseña, límite y fecha de cierre por enlace",
  sharing: "Vista previa para redes, código QR e incrustar",
  notifications: "Centro de notificaciones",
  analysisTools: "Filtros, comparar y vistas guardadas",
  deleteResponses: "Borrar respuestas",
  automations: "Automatizaciones",
  optionQuotas: "Cupos por opción",
  customVariables: "Variables personalizadas del enlace",
  advancedFilters: "Filtros por variable y por tiempo de respuesta",
  responseFlow: "Flujo de respuestas",
  testMode: "Modo test con puntaje",
};

/** Tipos de pregunta que requieren el plan Pro. */
export const ADVANCED_QUESTION_TYPES = ["ranking", "dropdown_matrix", "rating_matrix", "best_worst", "image_choice"] as const;

export function aiMonthlyLimit(planId: PlanId): number | null {
  return PLANS.find((plan) => plan.id === planId)?.aiMonthly ?? null;
}

/** Credits spent by one generation, from the token usage the API reported. */
export function aiCredits(inputTokens: number, outputTokens: number): number {
  return (inputTokens + 5 * outputTokens) / 1000;
}
