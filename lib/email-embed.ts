import { parseOptions } from "@/lib/question-options";
import { parseRatingConfig } from "@/lib/rating-options";

/** The survey's first question, when it can be answered with one click from an email. */
export type EmailQuestion = {
  title: string;
  type: "single_choice" | "rating";
  choices: { value: string; label: string }[];
};

/** Query parameter that carries the first answer from the email into the survey link. */
export const EMAIL_ANSWER_PARAM = "qa";

export function emailQuestionOf(
  question: { type: string; title: string; options: unknown } | null | undefined,
): EmailQuestion | null {
  if (!question) return null;
  const options = parseOptions(question.options);
  if (question.type === "single_choice") {
    const choices = options
      .filter((option) => !option.kind || option.kind === "choice")
      .map((option) => ({ value: option.value, label: option.label }));
    return choices.length > 0 ? { title: question.title, type: "single_choice", choices } : null;
  }
  if (question.type === "rating") {
    const { levels } = parseRatingConfig(options);
    const choices = levels.map((level, index) => {
      const numeric = Number(level.value);
      return { value: String(Number.isFinite(numeric) ? numeric : index + 1), label: level.label };
    });
    return choices.length > 0 ? { title: question.title, type: "rating", choices } : null;
  }
  return null;
}

/** The answer to apply to the first question for a `qa` value, or undefined when it is not valid. */
export function emailAnswerFor(question: EmailQuestion | null, raw: string | undefined) {
  if (!question || !raw) return undefined;
  if (!question.choices.some((choice) => choice.value === raw)) return undefined;
  if (question.type === "rating") {
    const numeric = Number(raw);
    return Number.isFinite(numeric) ? numeric : undefined;
  }
  return raw;
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * HTML for an email: the first question with one button per answer. Each button is a link to the
 * survey carrying that answer. Tables and inline styles only, so mail clients render it.
 */
export function buildEmailSnippet(shareUrl: string, question: EmailQuestion, color: string): string {
  const separator = shareUrl.includes("?") ? "&" : "?";
  const link = (value: string) => `${shareUrl}${separator}${EMAIL_ANSWER_PARAM}=${encodeURIComponent(value)}`;
  const button = (value: string, label: string, full: boolean) =>
    `<a href="${escapeHtml(link(value))}" target="_blank" style="display:${full ? "block" : "inline-block"};background:${escapeHtml(color)};color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;line-height:1.2;text-decoration:none;text-align:center;padding:12px 18px;border-radius:8px;">${escapeHtml(label)}</a>`;

  const rows =
    question.type === "rating"
      ? `<tr><td style="padding-top:16px;">${question.choices
          .map((choice) => `<span style="display:inline-block;margin:0 6px 8px 0;">${button(choice.value, choice.value, false)}</span>`)
          .join("")}</td></tr>`
      : question.choices
          .map((choice) => `<tr><td style="padding-top:10px;">${button(choice.value, choice.label, true)}</td></tr>`)
          .join("");

  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;width:100%;"><tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:18px;font-weight:bold;color:#111111;line-height:1.3;">${escapeHtml(question.title)}</td></tr>${rows}</table>`;
}
