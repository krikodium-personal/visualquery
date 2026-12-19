import type { Metadata } from "next";
import Link from "next/link";
import { getLang } from "@/lib/i18n";
import { getContent } from "@/components/marketing/content";
import { CookieSettingsLink } from "@/components/cookies/CookieConsent";
import { MarketingFooter } from "@/components/marketing/Sections";

export const metadata: Metadata = {
  title: "Política de cookies · Questella",
  description: "Qué cookies usa Questella, para qué sirven y cómo elegir cuáles aceptar.",
  alternates: { canonical: "/cookies" },
};

const OWN = [
  ["questella.session-token", "Mantiene tu sesión abierta.", "Necesaria", "Sesión (se renueva mientras uses la plataforma)"],
  ["questella.csrf-token", "Protege los formularios de inicio de sesión contra falsificaciones.", "Necesaria", "Sesión"],
  ["questella.callback-url", "Recuerda a qué página volver después de iniciar sesión.", "Necesaria", "Sesión"],
  ["questella-cookies", "Guarda tu elección sobre las cookies. Vive en el almacenamiento local del navegador, no en una cookie.", "Necesaria", "Hasta que la borres"],
];

const THIRD = [
  ["Google Tag Manager (Google)", "Carga las herramientas de medición que configuramos. No se carga hasta que aceptas.", "Medición", "Según cada etiqueta"],
  ["_ga, _ga_* (Google Analytics, si está activo en Tag Manager)", "Distingue visitantes y sesiones para medir el uso del sitio y la plataforma.", "Medición", "Hasta 2 años"],
];

const BROWSERS = [
  ["Chrome", "https://support.google.com/chrome/answer/95647"],
  ["Firefox", "https://support.mozilla.org/es/kb/habilitar-y-deshabilitar-cookies-sitios-web-rastrear-preferencias"],
  ["Safari", "https://support.apple.com/es-es/guide/safari/sfri11471/mac"],
  ["Edge", "https://support.microsoft.com/es-es/microsoft-edge/eliminar-las-cookies-en-microsoft-edge-63947406-40ac-c3b8-57b9-2a946a29ae09"],
];

function CookieTable({ head, rows }: { head: string[]; rows: string[][] }) {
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
                <td key={i} className={i === 0 ? "px-3 py-2 font-mono text-xs" : "px-3 py-2"}>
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

export default async function CookiesPage() {
  const footer = getContent(await getLang()).footer;
  const link = "underline underline-offset-4 hover:text-foreground";
  const h2 = "mt-6 text-xl font-semibold";
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-6 py-12 leading-relaxed">
        <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
          ← Volver
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Política de cookies</h1>
        <p>
          Esta política se aplica a questella.net y app.questella.net. Las encuestas públicas que se responden desde un enlace
          (questella.net/s/…) no muestran el aviso de cookies ni cargan herramientas de medición.
        </p>

        <h2 className={h2}>1. Qué son las cookies</h2>
        <p>
          Las cookies son archivos pequeños que un sitio guarda en tu navegador para recordar tu actividad en él. Sirven para
          que el sitio funcione, para recordar tus preferencias y para medir cómo se usa. Las cookies se asocian a un
          navegador, no a tu identidad: no nos permiten deducir por sí solas datos personales.
        </p>

        <h2 className={h2}>2. Qué tipos de cookies hay</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Por permanencia:</strong> de sesión (se borran al cerrar el navegador) y persistentes (quedan hasta que
            vencen o las borras).
          </li>
          <li>
            <strong>Por titular:</strong> propias (las instala Questella) y de terceros (las instala otra empresa, como
            Google).
          </li>
          <li>
            <strong>Por finalidad:</strong> necesarias (sin ellas el servicio no funciona) y de medición (estadísticas de uso).
            No usamos cookies de publicidad.
          </li>
        </ul>

        <h2 className={h2}>3. Qué cookies usamos</h2>
        <h3 className="font-semibold">Cookies propias</h3>
        <CookieTable head={["Nombre", "Para qué sirve", "Tipo", "Duración"]} rows={OWN} />
        <h3 className="mt-2 font-semibold">Cookies de terceros</h3>
        <CookieTable head={["Nombre", "Para qué sirve", "Tipo", "Duración"]} rows={THIRD} />
        <p className="text-sm text-muted-foreground">
          Las cookies de medición solo se instalan si aceptas. Si eliges «Solo necesarias», Google Tag Manager no se carga y
          las señales de consentimiento de Google quedan en «denegado».
        </p>

        <h2 className={h2}>4. Cómo elegir y cómo desactivarlas</h2>
        <p>
          Al entrar te preguntamos si aceptas todas las cookies o solo las necesarias; las dos opciones son igual de fáciles.
          Guardamos tu respuesta en el almacenamiento local del navegador. Puedes cambiarla cuando quieras con{" "}
          <CookieSettingsLink className={link}>Configurar cookies</CookieSettingsLink>.
        </p>
        <p>
          También puedes bloquear o borrar cookies desde tu navegador, aunque las necesarias son imprescindibles para iniciar
          sesión. Guías de los principales navegadores:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          {BROWSERS.map(([name, href]) => (
            <li key={name}>
              <a href={href} target="_blank" rel="noopener noreferrer" className={link}>
                {name}
              </a>
            </li>
          ))}
        </ul>

        <h2 className={h2}>5. Cambios en esta política</h2>
        <p>
          Podemos actualizar esta política por cambios legales o en las herramientas que usamos. Cuando el cambio sea
          importante, lo avisaremos en el sitio o por email a las cuentas registradas.
        </p>
      </main>
      <MarketingFooter t={footer} />
    </div>
  );
}
