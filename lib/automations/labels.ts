import type { Step, Trigger } from "@/lib/automations/types";

export const TRIGGER_LABELS: Record<Trigger["type"], { title: string; text: string }> = {
  response: { title: "Respuesta a una encuesta", text: "Se activa cuando alguien termina una encuesta o queda descalificado." },
  limit_reached: { title: "Límite del recopilador", text: "Se activa cuando un recopilador alcanza su límite de respuestas." },
  contact_added: { title: "Contacto nuevo en un grupo", text: "Se activa cuando un contacto se agrega a un grupo." },
  scheduled: { title: "Programada", text: "Se ejecuta en una fecha y hora, una vez o de forma recurrente." },
};

export const STEP_LABELS: Record<Step["type"], string> = {
  delay: "Esperar",
  email: "Enviar correo",
  webhook: "Webhook",
  integration: "Enviar a integración",
  ai: "Acción agéntica",
};

export const STATUS_LABELS: Record<string, string> = { draft: "Borrador", active: "Activa", stopped: "Detenida" };
export const RUN_STATUS_LABELS: Record<string, string> = {
  running: "En curso",
  waiting: "Esperando",
  succeeded: "Completada",
  failed: "Con error",
};

export const RECURRENCE_LABELS = { none: "Una sola vez", daily: "Cada día", weekly: "Cada semana", monthly: "Cada mes" } as const;

export function formatDelay(minutes: number): string {
  if (minutes % 1440 === 0) return `${minutes / 1440} día${minutes === 1440 ? "" : "s"}`;
  if (minutes % 60 === 0) return `${minutes / 60} hora${minutes === 60 ? "" : "s"}`;
  return `${minutes} min`;
}

export const AI_GOAL_LABELS: Record<string, { title: string; text: string }> = {
  summarize: { title: "Resumir respuestas", text: "Convierte una respuesta larga en una lectura rápida." },
  route: { title: "Derivar respuestas", text: "Decide a dónde se envía cada respuesta." },
  extract: { title: "Extraer datos clave", text: "Saca los datos que necesitas de respuestas escritas." },
  score: { title: "Puntuar respuestas", text: "Califica cada respuesta según tus criterios." },
  sentiment: { title: "Analizar sentimiento", text: "Entiende el ánimo y el tono de cada respuesta." },
  reply: { title: "Redactar respuestas", text: "Escribe una respuesta personalizada para cada persona." },
};
