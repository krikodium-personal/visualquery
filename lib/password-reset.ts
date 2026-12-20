import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { enviarCorreo } from "@/lib/mail";

/** Mismas reglas que el registro. */
export const passwordSchema = z.string().min(8, "La contraseña debe tener al menos 8 caracteres");

export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hora
const WINDOW_MS = 60 * 60 * 1000;
export const MAX_REQUESTS_PER_IP = 5;
export const MAX_REQUESTS_PER_EMAIL = 3;

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

/** Hash del token: es lo único que se guarda. El token en claro solo viaja en el mail. */
export function hashToken(token: string) {
  return sha256(`reset:${token}`);
}

/** Hash con sal del secreto de la app, para limitar por IP/email sin guardar datos personales. */
function hashIdentifier(value: string) {
  return sha256(`${process.env.AUTH_SECRET ?? ""}:${value}`);
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export type ResetTokenState = "valid" | "invalid";

export async function checkResetToken(token: string): Promise<ResetTokenState> {
  if (!token || token.length > 200) return "invalid";
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) return "invalid";
  return "valid";
}

const escapar = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const wrap = (inner: string) =>
  `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.55;color:#111;max-width:560px">${inner}<p>Questella</p></div>`;
const boton = (href: string, label: string) =>
  `<p><a href="${escapar(href)}" style="display:inline-block;background:#111;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">${label}</a></p>`;

function resetEmail(link: string) {
  const subject = "Restablece tu contraseña de Questella";
  const text =
    "Hola:\n\nRecibimos un pedido para restablecer la contraseña de tu cuenta de Questella. Abre este enlace para elegir una nueva:\n\n" +
    `${link}\n\nEl enlace vale 1 hora y se puede usar una sola vez. Al usarlo, se cerrarán las sesiones abiertas de tu cuenta.\n\n` +
    "Si no lo pediste tú, ignora este mensaje: tu contraseña no va a cambiar.\n\nQuestella";
  const html = wrap(
    `<p>Hola:</p><p>Recibimos un pedido para restablecer la contraseña de tu cuenta de Questella.</p>${boton(link, "Elegir una contraseña nueva")}` +
      `<p style="font-size:13px;color:#555">Si el botón no funciona, copia este enlace en tu navegador:<br>${escapar(link)}</p>` +
      `<p>El enlace vale 1 hora y se puede usar una sola vez. Al usarlo, se cerrarán las sesiones abiertas de tu cuenta.</p>` +
      `<p>Si no lo pediste tú, ignora este mensaje: tu contraseña no va a cambiar.</p>`,
  );
  return { subject, text, html };
}

/** Para quien pidió restablecer pero su cuenta ingresa solo con Google (no hay contraseña que cambiar). */
function googleOnlyEmail(loginLink: string) {
  const subject = "Tu cuenta de Questella ingresa con Google";
  const text =
    "Hola:\n\nPediste restablecer la contraseña, pero tu cuenta de Questella no tiene una: ingresa con Google. " +
    `En la pantalla de ingreso elige «Continuar con Google» y usa esta misma dirección de email:\n\n${loginLink}\n\n` +
    "Si no lo pediste tú, ignora este mensaje.\n\nQuestella";
  const html = wrap(
    `<p>Hola:</p><p>Pediste restablecer la contraseña, pero tu cuenta de Questella no tiene una: ingresa con Google.</p>` +
      `<p>En la pantalla de ingreso elige «Continuar con Google» y usa esta misma dirección de email.</p>${boton(loginLink, "Ir a ingresar")}` +
      `<p>Si no lo pediste tú, ignora este mensaje.</p>`,
  );
  return { subject, text, html };
}

/**
 * Pide un enlace de recuperación. Nunca revela si el email existe: el que llama responde siempre lo mismo.
 * Devuelve una función para enviar el mail (si corresponde), pensada para correr después de responder y así
 * no diferenciar por tiempo entre emails existentes e inexistentes.
 */
export async function createResetRequest(emailInput: string, ip: string, baseUrl: string): Promise<(() => Promise<void>) | null> {
  const email = normalizeEmail(emailInput);
  const ipHash = hashIdentifier(`ip:${ip}`);
  const emailHash = hashIdentifier(`email:${email}`);
  const since = new Date(Date.now() - WINDOW_MS);

  const [byIp, byEmail] = await Promise.all([
    prisma.passwordResetAttempt.count({ where: { ipHash, createdAt: { gte: since } } }),
    prisma.passwordResetAttempt.count({ where: { emailHash, createdAt: { gte: since } } }),
  ]);
  if (byIp >= MAX_REQUESTS_PER_IP || byEmail >= MAX_REQUESTS_PER_EMAIL) return null;

  // Solo se cuentan los pedidos aceptados (existan o no): así quien insiste no puede dejar fuera a la cuenta por más de una hora.
  await prisma.passwordResetAttempt.create({ data: { ipHash, emailHash } });
  await prisma.passwordResetAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * WINDOW_MS) } } });

  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true, email: true, hasPassword: true },
  });
  if (!user) return null;

  if (!user.hasPassword) {
    const mail = googleOnlyEmail(`${baseUrl}/login`);
    return async () => {
      await enviarCorreo({ to: user.email, ...mail });
    };
  }

  const token = randomBytes(32).toString("base64url");
  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }), // el enlace nuevo invalida los anteriores
    prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS) },
    }),
  ]);
  await prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - WINDOW_MS) } } });

  const link = `${baseUrl}/reset-password?token=${token}`;
  const mail = resetEmail(link);
  return async () => {
    await enviarCorreo({ to: user.email, ...mail });
  };
}

/** Consume el token (un solo uso) y guarda la contraseña. Devuelve el email de la cuenta, o null si el enlace no sirve. */
export async function consumeResetToken(token: string, passwordHash: string): Promise<string | null> {
  if (!token || token.length > 200) return null;
  const row = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { email: true } } },
  });
  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) return null;

  const now = new Date();
  const ok = await prisma.$transaction(async (tx) => {
    // Condición atómica: si dos pedidos llegan a la vez, solo uno gana.
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: row.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (claimed.count !== 1) return false;
    await tx.user.update({ where: { id: row.userId }, data: { passwordHash, passwordChangedAt: now } });
    await tx.passwordResetToken.deleteMany({ where: { userId: row.userId, id: { not: row.id } } });
    return true;
  });
  return ok ? row.user.email : null;
}
