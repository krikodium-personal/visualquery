import { z } from "zod";

/** Custom variable: a URL parameter captured with each response. */
export const customVariableSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "El nombre es obligatorio")
    .max(50, "El nombre admite hasta 50 caracteres")
    .regex(/^[A-Za-z0-9_-]+$/, "Usa letras, números, guion o guion bajo, sin espacios"),
  label: z.string().trim().max(250).optional(),
  /** Fixed value this collector's link carries (…?name=value); empty means the link does not include it. */
  value: z.string().trim().max(250).optional(),
});

export type CustomVariable = z.infer<typeof customVariableSchema>;

export const MAX_CUSTOM_VARIABLES = 20;
export const MAX_VARIABLE_VALUE_LENGTH = 250;

/** Names that the public link already uses for something else. */
export const RESERVED_VARIABLE_NAMES = ["embed"];

export function parseCustomVariables(value: unknown): CustomVariable[] {
  const parsed = z.array(customVariableSchema).safeParse(value);
  return parsed.success ? parsed.data : [];
}

export function parseResponseVariables(value: unknown): Record<string, string> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const result: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string") result[key] = entry;
  }
  return result;
}

/** Keeps only the defined variables present in the link, trimmed and length-capped. */
export function pickVariableValues(
  definitions: CustomVariable[],
  source: Record<string, string | string[] | undefined>,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const definition of definitions) {
    const raw = source[definition.name];
    const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
    if (value) result[definition.name] = value.slice(0, MAX_VARIABLE_VALUE_LENGTH);
  }
  return result;
}

/** Variables of several collectors merged by name (the first definition of a name wins). */
export function mergeCustomVariables(lists: unknown[]): CustomVariable[] {
  const merged = new Map<string, CustomVariable>();
  for (const list of lists) {
    for (const variable of parseCustomVariables(list)) {
      if (!merged.has(variable.name)) merged.set(variable.name, variable);
    }
  }
  return [...merged.values()];
}

/** Validates a variable list typed by the user; returns an error message or the clean list. */
export function validateCustomVariables(variables: unknown): { error: string } | { variables: CustomVariable[] } {
  const result = z
    .array(customVariableSchema)
    .max(MAX_CUSTOM_VARIABLES, `Hasta ${MAX_CUSTOM_VARIABLES} variables`)
    .safeParse(variables);
  if (!result.success) return { error: result.error.issues[0].message };
  const names = result.data.map((variable) => variable.name.toLowerCase());
  if (new Set(names).size !== names.length) return { error: "Hay nombres de variable repetidos" };
  if (names.some((name) => RESERVED_VARIABLE_NAMES.includes(name))) {
    return { error: `«${RESERVED_VARIABLE_NAMES.join(", ")}» ya lo usa el link público` };
  }
  return {
    variables: result.data.map((variable) => ({
      name: variable.name,
      label: variable.label || undefined,
      value: variable.value || undefined,
    })),
  };
}

/** "?name=value&…" for the variables that have a value, or "" when none does. */
export function variablesQuery(variables: CustomVariable[]): string {
  const pairs = variables
    .filter((variable) => variable.name.trim() !== "" && variable.value?.trim())
    .map((variable) => `${encodeURIComponent(variable.name.trim())}=${encodeURIComponent(variable.value!.trim())}`);
  return pairs.length > 0 ? `?${pairs.join("&")}` : "";
}
