"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FolderPlus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createSurveyGroup, deleteSurveyGroup, renameSurveyGroup } from "@/actions/survey-groups";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type GroupWithCount = { id: string; name: string; count: number };

const chip = "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors";

export function SurveyGroupBar({
  groups,
  total,
  ungrouped,
  selected,
  leftSlot,
}: {
  groups: GroupWithCount[];
  total: number;
  ungrouped: number;
  /** "all" | "none" | a group id */
  selected: string;
  /** Shown at the left, opposite the group filters (bulk actions). */
  leftSlot?: ReactNode;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"create" | "rename" | "delete" | null>(null);
  const [name, setName] = useState("");
  const [isPending, startTransition] = useTransition();
  const current = groups.find((group) => group.id === selected) ?? null;

  function openDialog(kind: "create" | "rename" | "delete") {
    setName(kind === "rename" ? (current?.name ?? "") : "");
    setDialog(kind);
  }

  function submit() {
    startTransition(async () => {
      if (dialog === "delete" && current) {
        const result = await deleteSurveyGroup(current.id);
        if (result.error) return void toast.error(result.error);
        toast.success("Grupo eliminado");
        setDialog(null);
        router.push("/dashboard");
        router.refresh();
        return;
      }
      const result = dialog === "rename" && current ? await renameSurveyGroup(current.id, name) : await createSurveyGroup(name);
      if (result.error) return void toast.error(result.error);
      toast.success(dialog === "rename" ? "Grupo renombrado" : "Grupo creado");
      setDialog(null);
      if (dialog === "create" && result.id) router.push(`/dashboard?grupo=${result.id}`);
      router.refresh();
    });
  }

  const chipLink = (href: string, label: string, count: number, active: boolean) => (
    <Link key={href} href={href} className={cn(chip, active ? "border-foreground bg-foreground text-background" : "hover:bg-muted/60")}>
      {label}
      <span className={cn("text-xs", active ? "opacity-80" : "text-muted-foreground")}>{count}</span>
    </Link>
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      {leftSlot}
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
      {chipLink("/dashboard", "Todas", total, selected === "all")}
      {groups.map((group) => chipLink(`/dashboard?grupo=${group.id}`, group.name, group.count, selected === group.id))}
      {groups.length > 0 ? chipLink("/dashboard?grupo=sin", "Sin grupo", ungrouped, selected === "none") : null}
      <Button type="button" variant="ghost" size="sm" className="gap-1.5" onClick={() => openDialog("create")}>
        <FolderPlus className="size-4" />
        Nuevo grupo
      </Button>
      {current ? (
        <span className="flex items-center gap-1">
          <Button type="button" variant="ghost" size="sm" className="gap-1.5" onClick={() => openDialog("rename")}>
            <Pencil className="size-3.5" />
            Renombrar
          </Button>
          <Button type="button" variant="ghost" size="sm" className="gap-1.5 text-destructive" onClick={() => openDialog("delete")}>
            <Trash2 className="size-3.5" />
            Eliminar grupo
          </Button>
        </span>
      ) : null}
      </div>

      <Dialog open={dialog !== null} onOpenChange={(next) => { if (!isPending && !next) setDialog(null); }}>
        <DialogContent className="sm:max-w-md" showCloseButton={!isPending}>
          {dialog === "delete" ? (
            <>
              <DialogHeader>
                <DialogTitle>¿Eliminar este grupo?</DialogTitle>
                <DialogDescription>
                  Se elimina el grupo «{current?.name}». Sus encuestas no se borran: quedan sin grupo.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button type="button" variant="outline" disabled={isPending} onClick={() => setDialog(null)}>Cancelar</Button>
                <Button type="button" variant="destructive" disabled={isPending} onClick={submit}>{isPending ? "Eliminando..." : "Eliminar grupo"}</Button>
              </DialogFooter>
            </>
          ) : (
            <form onSubmit={(event) => { event.preventDefault(); submit(); }} className="flex flex-col gap-3">
              <DialogHeader>
                <DialogTitle>{dialog === "rename" ? "Renombrar grupo" : "Nuevo grupo"}</DialogTitle>
                <DialogDescription>Agrupa tus encuestas, por ejemplo por cliente o por año.</DialogDescription>
              </DialogHeader>
              <Label htmlFor="survey-group-name">Nombre del grupo</Label>
              <Input id="survey-group-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={60} disabled={isPending} autoFocus />
              <DialogFooter>
                <Button type="button" variant="outline" disabled={isPending} onClick={() => setDialog(null)}>Cancelar</Button>
                <Button type="submit" disabled={isPending || name.trim() === ""}>{isPending ? "Guardando..." : dialog === "rename" ? "Guardar" : "Crear grupo"}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
