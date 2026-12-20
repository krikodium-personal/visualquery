import { turnstileSitekey } from "@/lib/turnstile";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

export const dynamic = "force-dynamic"; // la clave de Turnstile se lee del entorno en cada pedido

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm turnstile={turnstileSitekey()} />;
}
