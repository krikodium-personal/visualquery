"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Entry = { dirty: boolean; save: () => Promise<boolean> };

type Guard = {
  register: (entry: Entry | null) => void;
  /** Goes to `href`, asking first when the current section has unsaved changes. */
  navigate: (href: string) => void;
};

const GuardContext = createContext<Guard | null>(null);

/**
 * Lets a survey section (design, questions…) declare unsaved changes so that leaving it through the
 * section steps or the back arrow asks whether to save or discard them first.
 */
export function UnsavedChangesProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const entryRef = useRef<Entry | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const register = useCallback((entry: Entry | null) => {
    entryRef.current = entry;
  }, []);

  const navigate = useCallback(
    (href: string) => {
      if (entryRef.current?.dirty) setTarget(href);
      else router.push(href);
    },
    [router],
  );

  async function saveAndGo() {
    const href = target;
    if (!href || !entryRef.current) return;
    setSaving(true);
    const ok = await entryRef.current.save().catch(() => false);
    setSaving(false);
    // On failure the section already showed its own error: stay here with the dialog closed.
    setTarget(null);
    if (ok) router.push(href);
  }

  function discardAndGo() {
    const href = target;
    entryRef.current = null;
    setTarget(null);
    if (href) router.push(href);
  }

  return (
    <GuardContext.Provider value={{ register, navigate }}>
      {children}
      <Dialog open={target !== null} onOpenChange={(open) => (!open && !saving ? setTarget(null) : undefined)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tienes cambios sin guardar</DialogTitle>
            <DialogDescription>¿Quieres guardarlos antes de cambiar de sección o descartarlos?</DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:flex-row-reverse">
            <Button onClick={saveAndGo} disabled={saving}>
              {saving ? "Guardando..." : "Guardar y continuar"}
            </Button>
            <Button variant="outline" onClick={discardAndGo} disabled={saving}>
              Descartar
            </Button>
            <Button variant="ghost" onClick={() => setTarget(null)} disabled={saving}>
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </GuardContext.Provider>
  );
}

/** Navigation that respects unsaved changes; plain `router.push` outside a survey editor. */
export function useGuardedNavigate() {
  const guard = useContext(GuardContext);
  const router = useRouter();
  return guard ? guard.navigate : (href: string) => router.push(href);
}

/** A section calls this with its current state. `save` resolves true when everything was saved. */
export function useUnsavedGuard(dirty: boolean, save: () => Promise<boolean>) {
  const guard = useContext(GuardContext);
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    if (!guard) return;
    guard.register({ dirty, save: () => saveRef.current() });
    return () => guard.register(null);
  }, [guard, dirty]);
}
