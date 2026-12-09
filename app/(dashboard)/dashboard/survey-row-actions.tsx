"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { AlertsDialog, MoveToGroupDialog, TransferDialog, type SurveyGroupOption } from "./survey-row-dialogs";
import { deleteSurvey, duplicateSurvey } from "@/actions/surveys";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function SurveyRowActions({
  surveyId,
  title,
  status,
  slug,
  groupId,
  groups,
}: {
  groupId: string | null;
  groups: SurveyGroupOption[];
  surveyId: string;
  title: string;
  status: "draft" | "published" | "closed";
  slug: string;
}) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function copyShareLink() {
    const url = `${window.location.origin.replace("//app.", "//")}/s/${slug}`;
    void navigator.clipboard.writeText(url);
    toast.success("Link de la encuesta copiado");
  }

  function handleDuplicate() {
    startTransition(async () => {
      try {
        const newId = await duplicateSurvey(surveyId);
        toast.success("Copia creada");
        router.push(`/surveys/${newId}/design`);
        router.refresh();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "No se pudo copiar");
      }
    });
  }

  function handleDelete() {
    startTransition(async () => {
      try {
        await deleteSurvey(surveyId);
        toast.success("Encuesta eliminada");
        setDeleteOpen(false);
        router.refresh();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "No se pudo eliminar");
      }
    });
  }

  return (
    <>
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Opciones de ${title}`}
              className="shrink-0"
            />
          }
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-64 p-1" sideOffset={6}>
          <DropdownMenuItem
            className="cursor-pointer px-2 py-2"
            onClick={() => router.push(`/surveys/${surveyId}/design`)}
          >
            Editar encuesta
          </DropdownMenuItem>
          <DropdownMenuItem
            className="cursor-pointer px-2 py-2"
            onClick={() => {
              window.open(
                `/surveys/${surveyId}/preview`,
                "_blank",
                "noopener,noreferrer",
              );
            }}
          >
            Vista previa
          </DropdownMenuItem>
          <DropdownMenuItem
            className="cursor-pointer px-2 py-2"
            onClick={() => router.push(`/surveys/${surveyId}/publish`)}
          >
            Envía tu encuesta
          </DropdownMenuItem>
          <DropdownMenuItem
            className="cursor-pointer px-2 py-2"
            onClick={() => router.push(`/surveys/${surveyId}/results`)}
          >
            Analiza los resultados
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          <DropdownMenuItem
            className="cursor-pointer px-2 py-2"
            onClick={() => {
              setMenuOpen(false);
              setAlertsOpen(true);
            }}
          >
            Administrar notificaciones
          </DropdownMenuItem>
          <DropdownMenuItem
            className="cursor-pointer px-2 py-2"
            onClick={() => {
              setMenuOpen(false);
              setMoveOpen(true);
            }}
          >
            Mover a un grupo
          </DropdownMenuItem>
          <DropdownMenuItem
            className="cursor-pointer px-2 py-2"
            onClick={() => {
              setMenuOpen(false);
              setTransferOpen(true);
            }}
          >
            Transferir
          </DropdownMenuItem>
          <DropdownMenuItem
            className="cursor-pointer px-2 py-2"
            onClick={() => {
              if (status === "published") copyShareLink();
              else {
                router.push(`/surveys/${surveyId}/publish`);
                toast.message("Abre la encuesta para compartir el link público");
              }
            }}
          >
            <span className="flex w-full items-center justify-between gap-2">
              Compartir
              <Lock className="size-3.5 opacity-70" />
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="cursor-pointer px-2 py-2"
            disabled={isPending}
            onClick={handleDuplicate}
          >
            Hacer una copia
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            className="cursor-pointer px-2 py-2"
            onClick={() => {
              setMenuOpen(false);
              setDeleteOpen(true);
            }}
          >
            Eliminar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertsDialog surveyId={surveyId} open={alertsOpen} onOpenChange={setAlertsOpen} />
      <MoveToGroupDialog surveyId={surveyId} groupId={groupId} groups={groups} open={moveOpen} onOpenChange={setMoveOpen} />
      <TransferDialog surveyId={surveyId} title={title} open={transferOpen} onOpenChange={setTransferOpen} />

      <Dialog
        open={deleteOpen}
        onOpenChange={(next) => {
          if (!isPending) setDeleteOpen(next);
        }}
      >
        <DialogContent showCloseButton={!isPending} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>¿Eliminar esta encuesta?</DialogTitle>
            <DialogDescription>
              Se va a borrar permanentemente «{title}», con sus preguntas y respuestas. Esta
              acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setDeleteOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              onClick={handleDelete}
            >
              {isPending ? "Eliminando…" : "Eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
