"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

const KEY = "questella-cookies";
const EVENT = "questella:cookies";
const GTM_ID = "GTM-PBWW6XW5";

type Choice = "all" | "necessary" | null;

type DataLayerWindow = Window & { dataLayer?: unknown[]; questellaGtm?: boolean };

/** Pushes like gtag() does: Tag Manager only understands real `arguments` objects. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function gtag(..._args: unknown[]) {
  const w = window as DataLayerWindow;
  w.dataLayer = w.dataLayer || [];
  // eslint-disable-next-line prefer-rest-params
  w.dataLayer.push(arguments);
}

/** Tag Manager only runs on the real site (or with ?gtm_debug), never on localhost or previews. */
function gtmAllowed() {
  return /(^|\.)questella\.net$/.test(location.hostname) || /[?&]gtm_debug=/.test(location.search);
}

/**
 * Google Consent Mode v2: everything starts denied (except what the site needs), the saved choice
 * updates it, and Tag Manager itself is only loaded once the visitor has accepted.
 */
function applyConsent(accepted: boolean) {
  const w = window as DataLayerWindow;
  w.dataLayer = w.dataLayer || [];
  const value = accepted ? "granted" : "denied";
  const flags = { ad_storage: value, ad_user_data: value, ad_personalization: value, analytics_storage: value };
  if (!w.dataLayer.some((entry) => (entry as ArrayLike<unknown>)[0] === "consent")) {
    gtag("consent", "default", { ...flags, ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied", functionality_storage: "granted", security_storage: "granted" });
    gtag("set", "ads_data_redaction", true);
  }
  gtag("consent", "update", flags);
  if (!accepted || w.questellaGtm || !gtmAllowed()) return;
  w.questellaGtm = true;
  w.dataLayer.push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
  document.head.appendChild(script);
}

function read(): Choice {
  try {
    const value = localStorage.getItem(KEY);
    return value === "all" || value === "necessary" ? value : null;
  } catch {
    return null;
  }
}

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

/** Asks the cookie consent dialog to open again (used by «Configurar cookies» links). */
export function openCookieSettings() {
  window.dispatchEvent(new CustomEvent(`${EVENT}:open`));
}

/**
 * Cookie notice. The choice lives in localStorage (not in a cookie). Google Tag Manager is only
 * loaded after the visitor accepts; public survey pages (/s/…) never show the notice nor load it.
 */
export function CookieConsent() {
  const pathname = usePathname();
  // undefined on the server: nothing renders until the browser has read the saved choice.
  const choice = useSyncExternalStore<Choice | undefined>(subscribe, read, () => undefined);
  const [reopened, setReopened] = useState(false);
  const isSurvey = pathname.startsWith("/s/");

  // Listen for «Configurar cookies» links.
  useEffect(() => {
    const open = () => setReopened(true);
    window.addEventListener(`${EVENT}:open`, open);
    return () => window.removeEventListener(`${EVENT}:open`, open);
  }, []);

  // Apply the saved choice (Consent Mode update + load Tag Manager when accepted).
  useEffect(() => {
    if (isSurvey || choice === undefined || choice === null) return;
    applyConsent(choice === "all");
  }, [choice, isSurvey]);

  if (isSurvey || choice === undefined) return null;

  function choose(value: "all" | "necessary") {
    const previous = read();
    try {
      localStorage.setItem(KEY, value);
    } catch {
      /* without storage the question is asked again next time */
    }
    setReopened(false);
    const w = window as DataLayerWindow;
    (w.dataLayer = w.dataLayer || []).push({ event: "cookie_consent", consent: value === "all" ? "accepted" : "rejected" });
    window.dispatchEvent(new Event(EVENT));
    // Tag Manager cannot be unloaded: reload so it stops running after a withdrawal.
    if (previous === "all" && value === "necessary") window.location.reload();
  }

  return (
    <>
      {choice === null || reopened ? (
        <div
          role="dialog"
          aria-live="polite"
          aria-label="Aviso de cookies"
          className="fixed bottom-4 left-4 z-[100] w-[min(440px,calc(100vw-2rem))] rounded-2xl border bg-popover p-5 text-sm text-popover-foreground shadow-xl"
        >
          <p className="mb-4 leading-relaxed">
            Usamos cookies necesarias para que Questella funcione. Si aceptas, también cargamos herramientas de medición
            para mejorar el producto.{" "}
            <Link href="/cookies" className="underline underline-offset-4 hover:text-foreground">
              Política de cookies
            </Link>
          </p>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => choose("necessary")}>
              Solo necesarias
            </Button>
            <Button className="flex-1" onClick={() => choose("all")}>
              Aceptar
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}

/** Footer link that reopens the dialog. */
export function CookieSettingsLink({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <button type="button" onClick={openCookieSettings} className={className}>
      {children}
    </button>
  );
}
