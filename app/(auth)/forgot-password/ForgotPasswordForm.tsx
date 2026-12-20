"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { requestPasswordReset } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BackHome } from "@/components/auth/BackHome";
import { Turnstile } from "@/components/auth/Turnstile";
import { BuilderThemeSwitch } from "@/components/theme/BuilderThemeSwitch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ForgotPasswordForm({ turnstile }: { turnstile: string }) {
  const [state, formAction, pending] = useActionState(requestPasswordReset, undefined);
  const [token, setToken] = useState<string | null>(null);

  return (
    <div className="relative flex flex-1 items-center justify-center p-6">
      <BackHome />
      <div className="absolute top-4 right-4">
        <BuilderThemeSwitch />
      </div>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>¿Olvidaste tu contraseña?</CardTitle>
          <CardDescription>Escribe tu email y te enviaremos un enlace para elegir una nueva.</CardDescription>
        </CardHeader>
        <CardContent>
          {state?.sent ? (
            <p className="text-sm" role="status">
              Si hay una cuenta con ese email, te enviamos un mail con los pasos. Revisa tu bandeja de entrada (y el spam).
              El enlace vale por 1 hora.
            </p>
          ) : (
            <form action={formAction} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" required autoComplete="email" />
              </div>
              <input type="hidden" name="turnstile" value={token ?? ""} />
              <Turnstile sitekey={turnstile} onToken={setToken} />
              {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
              <Button type="submit" disabled={pending || (Boolean(turnstile) && !token)} className="w-full">
                {pending ? "Enviando..." : "Enviar enlace"}
              </Button>
            </form>
          )}
          <p className="mt-4 text-center text-sm text-muted-foreground">
            <Link href="/login" className="underline underline-offset-4">
              Volver a iniciar sesión
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
