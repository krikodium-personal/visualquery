"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/dashboard", label: "Encuestas", match: ["/dashboard", "/surveys"] },
  { href: "/automations", label: "Automatizaciones", match: ["/automations"] },
  { href: "/contacts", label: "Contactos", match: ["/contacts"] },
];

/** Main navigation of the survey builder (header). */
export function MainNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Navegación principal" className="flex items-center gap-1">
      {ITEMS.map((item) => {
        const active = item.match.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              active ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
