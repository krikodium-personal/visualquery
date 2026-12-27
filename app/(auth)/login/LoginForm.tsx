"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { login } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { OAuthButtons } from "@/components/auth/OAuthButtons";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BackHome } from "@/components/auth/BackHome";
import { BuilderThemeSwitch } from "@/components/theme/BuilderThemeSwitch";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function LoginForm({ justReset }: { justReset: boolean }) {
  const [state, formAction, pending] = useActionState(login, undefined);
  const [showPassword, setShowPassword] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // Dev-only shortcut: the whole expression is compiled out of production builds,
  // so neither the button nor the values ever reach the deployed bundle.
  const devLogin =
    process.env.NODE_ENV === "development" &&
    process.env.NEXT_PUBLIC_DEV_LOGIN_EMAIL &&
    process.env.NEXT_PUBLIC_DEV_LOGIN_PASSWORD
      ? {
          email: process.env.NEXT_PUBLIC_DEV_LOGIN_EMAIL,
          password: process.env.NEXT_PUBLIC_DEV_LOGIN_PASSWORD,
        }
      : null;

  return (
    <div className="relative flex flex-1 items-center justify-center p-6">
      <BackHome />
      <div className="absolute top-4 right-4">
        <BuilderThemeSwitch />
      </div>
      <Card className="w-full max-w-sm">
        <CardHeader className="gap-3">
          <div className="flex flex-col items-center gap-2 text-center leading-tight">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/questella-logo.svg" alt="" width={74} height={96} className="h-24 w-auto" />
            <p className="text-3xl font-bold tracking-tight">Questella</p>
            <p className="text-sm tracking-wide text-muted-foreground">Ask. Connect. Discover</p>
          </div>
          <div className="space-y-1.5">
            <CardTitle>Iniciar sesión</CardTitle>
            <CardDescription>Entra para armar y gestionar tus encuestas.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <OAuthButtons verb="Continuar" />
          <form action={formAction} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" required autoComplete="email" ref={emailRef} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Contraseña</Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  className="pr-10"
                  ref={passwordRef}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 flex w-10 items-center justify-center"
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
            {justReset && !state?.error && (
              <p className="text-sm text-muted-foreground">Listo, cambiaste tu contraseña. Ingresa con la nueva.</p>
            )}
            {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
            <Link href="/forgot-password" className="-mt-2 self-end text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
              ¿Olvidaste tu contraseña?
            </Link>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? "Ingresando..." : "Ingresar"}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            ¿No tienes cuenta?{" "}
            <Link href="/signup" className="underline underline-offset-4">
              Crea una
            </Link>
          </p>
        </CardContent>
      </Card>
      {devLogin ? (
        <button
          type="button"
          aria-label="Completar los campos con la cuenta de desarrollo"
          title="Completar con la cuenta de desarrollo"
          onClick={() => {
            if (emailRef.current) emailRef.current.value = devLogin.email;
            if (passwordRef.current) passwordRef.current.value = devLogin.password;
          }}
          className="fixed right-6 bottom-6 size-10 rounded-full bg-black shadow-md transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        />
      ) : null}
    </div>
  );
}
