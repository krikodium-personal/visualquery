import { ArrowLeft } from "lucide-react";

/** «Volver» to the marketing site (same host as the builder). */
export function BackHome() {
  const href = "/";
  return (
    <a
      href={href}
      className="absolute top-4 left-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" aria-hidden /> Volver
    </a>
  );
}
