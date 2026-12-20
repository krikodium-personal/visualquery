/** Clave pública del widget de Turnstile (vacía = sin verificación, p. ej. en desarrollo). */
export const turnstileSitekey = () => process.env.TURNSTILE_SITEKEY ?? "";

/**
 * Verifica el token de Cloudflare Turnstile con la clave secreta. Sin secreto configurado no se exige (desarrollo).
 * Devuelve true si puede seguir.
 */
export async function esHumano(token: unknown, ip?: string): Promise<boolean> {
  const secreto = process.env.TURNSTILE_SECRET;
  if (!secreto) return true;
  if (typeof token !== "string" || !token || token.length > 4096) return false;
  try {
    const cuerpo = new URLSearchParams({ secret: secreto, response: token });
    if (ip && ip !== "unknown") cuerpo.set("remoteip", ip);
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: cuerpo });
    const j = (await r.json()) as { success?: boolean };
    return j.success === true;
  } catch (error) {
    console.error("[turnstile]", error instanceof Error ? error.message : error);
    return false;
  }
}
