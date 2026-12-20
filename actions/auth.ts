"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { signIn } from "@/lib/auth";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { after } from "next/server";
import { consumeResetToken, createResetRequest, passwordSchema } from "@/lib/password-reset";
import { enviarCorreo } from "@/lib/mail";
import { esHumano } from "@/lib/turnstile";

const signupSchema = z.object({
  name: z.string().min(1, "Ingresa tu nombre"),
  email: z.string().email("Email inválido"),
  password: passwordSchema,
});

export type ActionState = { error?: string } | undefined;

export async function signup(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signupSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const { name, email, password } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { error: "Ya existe una cuenta con ese email" };
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.create({ data: { name, email, passwordHash } });

  await signIn("credentials", { email, password, redirectTo: "/dashboard" });
}

export async function login(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  const email = formData.get("email");
  const password = formData.get("password");

  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo: "/dashboard",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return { error: "Email o contraseña incorrectos" };
    }
    throw err;
  }
}

/** Starts Google sign-in. Returns an error only when it is not configured here. */
export async function oauthSignIn(): Promise<ActionState> {
  if (!process.env.AUTH_GOOGLE_ID || !process.env.AUTH_GOOGLE_SECRET) {
    return { error: "El acceso con Google todavía no está disponible." };
  }
  await signIn("google", { redirectTo: "/dashboard" });
}

export type ResetRequestState = { error?: string; sent?: boolean } | undefined;

/** Pide el enlace de recuperación. La respuesta es siempre la misma, exista o no la cuenta. */
export async function requestPasswordReset(_prev: ResetRequestState, formData: FormData): Promise<ResetRequestState> {
  const parsed = z.string().email().max(254).safeParse(String(formData.get("email") ?? "").trim());
  if (!parsed.success) return { error: "Ingresa un email válido" };

  const h = await headers();
  const ip = h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await esHumano(formData.get("turnstile"), ip))) {
    return { error: "No pudimos comprobar que eres una persona. Recarga la página e inténtalo de nuevo." };
  }
  const host = h.get("host");
  const baseUrl =
    process.env.AUTH_URL ?? (process.env.NODE_ENV !== "production" && host ? `http://${host}` : null);
  if (!baseUrl) return { error: "No se pudo procesar el pedido. Inténtalo más tarde." };

  try {
    const send = await createResetRequest(parsed.data, ip, baseUrl.replace(/\/$/, ""));
    if (send) after(send);
  } catch (error) {
    console.error("[password-reset] error", error instanceof Error ? error.message : error);
  }
  return { sent: true };
}

/** Elige la contraseña nueva con el enlace del mail. */
export async function resetPassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const token = String(formData.get("token") ?? "");
  const password = formData.get("password");
  const confirm = formData.get("confirm");
  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Contraseña inválida" };
  if (password !== confirm) return { error: "Las contraseñas no coinciden" };

  const passwordHash = await bcrypt.hash(parsed.data, 10);
  const email = await consumeResetToken(token, passwordHash);
  if (!email) return { error: "El enlace no es válido o ya venció. Pide uno nuevo." };

  after(async () => {
    await enviarCorreo({
      to: email,
      subject: "Cambiaste tu contraseña de Questella",
      text: "Hola:\n\nLa contraseña de tu cuenta de Questella se cambió hace un momento y cerramos las sesiones abiertas. Si no fuiste tú, restablécela de nuevo cuanto antes.\n\nQuestella",
      html: `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.55;color:#111;max-width:560px"><p>Hola:</p><p>La contraseña de tu cuenta de Questella se cambió hace un momento y cerramos las sesiones abiertas.</p><p>Si no fuiste tú, restablécela de nuevo cuanto antes.</p><p>Questella</p></div>`,
    });
  });
  redirect("/login?reset=1");
}
