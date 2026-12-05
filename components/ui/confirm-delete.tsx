"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type ConfirmOptions = {
  title: string;
  description?: string;
  /** Text of the red button; "Eliminar" by default. */
  confirmLabel?: string;
};

/**
 * House rule: nothing is deleted without asking first. Call `confirm(...)` from the delete button and
 * render `dialog` once in the component:
 *
 *   const { confirm, dialog } = useConfirmDelete();
 *   const ok = await confirm({ title: "¿Eliminar este contacto?" });
 *   if (ok) ...delete
 */
export function useConfirmDelete() {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ ...options, resolve })),
    [],
  );

  const close = (ok: boolean) => {
    state?.resolve(ok);
    setState(null);
  };

  const dialog = (
    <Dialog open={state !== null} onOpenChange={(open) => (!open ? close(false) : undefined)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{state?.title}</DialogTitle>
          {state?.description ? <DialogDescription>{state.description}</DialogDescription> : null}
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)}>
            Cancelar
          </Button>
          <Button variant="destructive" onClick={() => close(true)}>
            {state?.confirmLabel ?? "Eliminar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return { confirm, dialog };
}
