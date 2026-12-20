import type { Metadata } from "next";
import Link from "next/link";
import { checkResetToken } from "@/lib/password-reset";
import { BackHome } from "@/components/auth/BackHome";
import { BuilderThemeSwitch } from "@/components/theme/BuilderThemeSwitch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ResetPasswordForm } from "./ResetPasswordForm";

// El token viaja en la URL: que no se filtre por referer ni se indexe.
export const metadata: Metadata = { title: "Nueva contraseña", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? "";
  const valid = (await checkResetToken(token)) === "valid";

  return (
    <div className="relative flex flex-1 items-center justify-center p-6">
      <BackHome />
      <div className="absolute top-4 right-4">
        <BuilderThemeSwitch />
      </div>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{valid ? "Elige tu contraseña nueva" : "Enlace no válido"}</CardTitle>
          <CardDescription>
            {valid ? "Al guardarla se cerrarán las sesiones abiertas en otros dispositivos." : "El enlace no es válido o ya venció."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {valid ? (
            <ResetPasswordForm token={token} />
          ) : (
            <Link href="/forgot-password" className="text-sm underline underline-offset-4">
              Pedir un enlace nuevo
            </Link>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
