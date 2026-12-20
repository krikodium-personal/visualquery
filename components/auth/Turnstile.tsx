"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef } from "react";

declare global {
  interface Window {
    turnstile?: { render: (el: HTMLElement, o: Record<string, unknown>) => string; remove: (id?: string) => void };
  }
}

/** Widget de Cloudflare Turnstile. Entrega el token por `onToken` (null si vence o falla). Sin clave no dibuja nada. */
export function Turnstile({ sitekey, onToken }: { sitekey: string; onToken: (token: string | null) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useRef<string | undefined>(undefined);
  const notify = useRef(onToken);
  useEffect(() => {
    notify.current = onToken;
  }, [onToken]);

  const draw = useCallback(() => {
    if (!sitekey || !box.current || !window.turnstile || id.current) return;
    id.current = window.turnstile.render(box.current, {
      sitekey,
      language: "es",
      callback: (t: string) => notify.current(t),
      "expired-callback": () => notify.current(null),
      "error-callback": () => notify.current(null),
    });
  }, [sitekey]);

  useEffect(() => {
    draw();
    return () => {
      if (id.current) window.turnstile?.remove(id.current);
      id.current = undefined;
    };
  }, [draw]);

  if (!sitekey) return null;
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onLoad={draw} />
      <div ref={box} className="flex justify-center" />
    </>
  );
}
