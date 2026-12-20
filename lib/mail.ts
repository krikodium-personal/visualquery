import { getCloudflareContext } from "@opennextjs/cloudflare";

export const REMITENTE = { email: "no-reply@excelcius.me", name: "Questella" };

type EmailBinding = { send(message: { to: string; from: { email: string; name: string }; subject: string; text: string; html: string }): Promise<unknown> };

/**
 * Envía un mail con Cloudflare Email Service (binding EMAIL, ver wrangler.jsonc).
 * Fuera de Cloudflare (desarrollo) solo lo escribe en el log: nunca sale. No lanza: devuelve false si falla.
 */
export async function enviarCorreo(m: { to: string; subject: string; text: string; html: string }): Promise<boolean> {
  let binding: EmailBinding | undefined;
  try {
    binding = (getCloudflareContext().env as unknown as { EMAIL?: EmailBinding }).EMAIL;
  } catch {
    binding = undefined; // no estamos en un Worker
  }
  if (!binding) {
    if (process.env.NODE_ENV === "production") {
      console.error('[correo] Falta el binding "EMAIL" (ver wrangler.jsonc)');
      return false;
    }
    console.log(`[mail de desarrollo, no se envía] a ${m.to}: ${m.subject}\n${m.text}`);
    return true;
  }
  try {
    await binding.send({ ...m, from: REMITENTE });
    return true;
  } catch (error) {
    console.error("[correo] no se pudo enviar", error instanceof Error ? error.message : error);
    return false;
  }
}
