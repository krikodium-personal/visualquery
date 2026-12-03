import Link from "next/link";
import { getLang } from "@/lib/i18n";
import { getContent } from "@/components/marketing/content";
import { MarketingFooter } from "@/components/marketing/Sections";

export const legalH2 = "mt-6 text-xl font-semibold";
export const legalLink = "underline underline-offset-4 hover:text-foreground";

/** Simple table for legal pages (same look as the cookies page). */
export function LegalTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-3 py-2 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]} className="border-t align-top">
              {row.map((cell, i) => (
                <td key={i} className={i === 0 ? "px-3 py-2 font-medium" : "px-3 py-2"}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export async function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  const footer = getContent(await getLang()).footer;
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-6 py-12 leading-relaxed">
        <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
          ← Volver
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">Última actualización: {updated}</p>
        {children}
      </main>
      <MarketingFooter t={footer} />
    </div>
  );
}
