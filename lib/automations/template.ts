/** Replaces {{name}} with the matching variable; unknown names are left empty. */
export function renderTemplate(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (_, name: string) => vars[name.toLowerCase()] ?? "");
}

/** Variables the editor offers for each trigger (shown as hints under the text boxes). */
export const TEMPLATE_VARS = ["survey", "answers", "respondent_email", "outcome", "contact_name", "contact_email", "ai"] as const;

export function formatAnswerValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(formatAnswerValue).join(", ");
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    if ("rating" in record) return String(record.rating);
    return Object.values(record).map(formatAnswerValue).filter(Boolean).join(" ");
  }
  return String(value);
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
