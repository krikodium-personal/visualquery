import { ArrowLeft } from "lucide-react";

/** «Volver» to the marketing site. The builder lives on app.questella.net, where «/» is the panel, so production links to the main domain. */
export function BackHome() {
  const href = process.env.NODE_ENV === "production" ? "https://questella.net/" : "/";
  return (
    <a
      href={href}
      className="absolute top-4 left-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" aria-hidden /> Volver
    </a>
  );
}
