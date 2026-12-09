"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, FolderPlus } from "lucide-react";
import { toast } from "sonner";
import {
  createSurveyGroup,
  getSurveyAlertSettings,
  moveSurveyToGroup,
  saveSurveyAlertSettings,
  transferSurvey,
  type SurveyAlertSettings,
} from "@/actions/survey-groups";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export type SurveyGroupOption = { id: string; name: string };

const ALERT_OPTIONS: { key: keyof SurveyAlertSettings; label: string; hint: string }[] = [
  { key: "onResponse", label: "Cada respuesta nueva", hint: "Un aviso cada vez que alguien completa la encuesta." },
  { key: "daily", label: "Resumen diario", hint: "Un solo aviso al día con el total de respuestas nuevas." },
  { key: "weekly", label: "Resumen semanal", hint: "Un solo aviso por semana con el total." },
  { key: "onLimit", label: "Límite de respuestas", hint: "Cuando un recopilador alcanza su límite de respuestas." },
];

export function AlertsDialog({ surveyId, open, onOpenChange }: { surveyId: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [settings, setSettings] = useState<SurveyAlertSettings | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void getSurveyAlertSettings(surveyId).then((value) => {
      if (!cancelled) setSettings(value);
    });
    return () => {
      cancelled = true;
      setSettings(null);
    };
  }, [open, surveyId]);

  function save() {
    if (!settings) return;
    startTransition(async () => {
      const result = await saveSurveyAlertSettings(surveyId, settings);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Notificaciones guardadas");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!isPending) onOpenChange(next); }}>
      <DialogContent className="sm:max-w-md" showCloseButton={!isPending}>
        <DialogHeader>
          <DialogTitle>Administrar notificaciones</DialogTitle>
          <DialogDescription>Elige cuándo avisarte de las respuestas de esta encuesta. Los avisos aparecen en la campana del encabezado.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          {settings
            ? ALERT_OPTIONS.map((option) => (
                <div key={option.key} className="flex items-start justify-between gap-4">
                  <div className="flex flex-col gap-0.5">
                    <Label htmlFor={`alert-${option.key}`}>{option.label}</Label>
                    <p className="text-xs text-muted-foreground">{option.hint}</p>
                  </div>
                  <Switch
                    id={`alert-${option.key}`}
                    checked={settings[option.key]}
                    onCheckedChange={(checked) => setSettings({ ...settings, [option.key]: checked })}
                  />
                </div>
              ))
            : ALERT_OPTIONS.map((option) => <Skeleton key={option.key} className="h-10 w-full" />)}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={isPending} onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="button" disabled={!settings || isPending} onClick={save}>{isPending ? "Guardando..." : "Guardar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function MoveToGroupDialog({
  surveyId,
  groupId,
  groups,
  open,
  onOpenChange,
}: {
  surveyId: string;
  groupId: string | null;
  groups: SurveyGroupOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [newName, setNewName] = useState("");
  const [isPending, startTransition] = useTransition();

  function move(target: string | null) {
    startTransition(async () => {
      const result = await moveSurveyToGroup(surveyId, target);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(target ? "Encuesta movida al grupo" : "Encuesta sacada del grupo");
      onOpenChange(false);
      router.refresh();
    });
  }

  function createAndMove() {
    startTransition(async () => {
      const created = await createSurveyGroup(newName);
      if (created.error || !created.id) {
        toast.error(created.error ?? "No se pudo crear el grupo");
        return;
      }
      const result = await moveSurveyToGroup(surveyId, created.id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Grupo creado y encuesta movida");
      setNewName("");
      onOpenChange(false);
      router.refresh();
    });
  }

  const option = "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-sm hover:bg-muted/50 disabled:cursor-wait disabled:opacity-50";

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!isPending) onOpenChange(next); }}>
      <DialogContent className="sm:max-w-md" showCloseButton={!isPending}>
        <DialogHeader>
          <DialogTitle>Mover a un grupo</DialogTitle>
          <DialogDescription>
            {groups.length > 0 ? "Elige el grupo donde guardar esta encuesta." : "Todavía no tienes grupos de encuestas. Crea el primero para guardarla ahí."}
          </DialogDescription>
        </DialogHeader>
        {groups.length > 0 ? (
          <div className="flex max-h-64 flex-col gap-2 overflow-y-auto" aria-busy={isPending}>
            {groupId ? (
              <button type="button" className={option} disabled={isPending} onClick={() => move(null)}>
                Sin grupo
              </button>
            ) : null}
            {groups.map((group) => (
              <button key={group.id} type="button" className={cn(option, group.id === groupId && "border-foreground/40")} disabled={isPending || group.id === groupId} onClick={() => move(group.id)}>
                <span className="truncate">{group.name}</span>
                {group.id === groupId ? <Check className="size-4 shrink-0" aria-label="Grupo actual" /> : null}
              </button>
            ))}
          </div>
        ) : null}
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            createAndMove();
          }}
        >
          <Label htmlFor={`new-group-${surveyId}`}>{groups.length > 0 ? "O crea un grupo nuevo" : "Nombre del grupo"}</Label>
          <div className="flex gap-2">
            <Input id={`new-group-${surveyId}`} value={newName} onChange={(event) => setNewName(event.target.value)} maxLength={60} placeholder="Ej. Clientes 2026" disabled={isPending} />
            <Button type="submit" disabled={isPending || newName.trim() === ""} className="shrink-0 gap-1.5">
              <FolderPlus className="size-4" />
              Crear y mover
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TransferDialog({ surveyId, title, open, onOpenChange }: { surveyId: string; title: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function submit() {
    setError("");
    startTransition(async () => {
      const result = await transferSurvey(surveyId, email);
      if (result.error) {
        setError(result.error);
        return;
      }
      toast.success("Encuesta transferida");
      setEmail("");
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!isPending) onOpenChange(next); }}>
      <DialogContent className="sm:max-w-md" showCloseButton={!isPending}>
        <DialogHeader>
          <DialogTitle>¿Transferir esta encuesta?</DialogTitle>
          <DialogDescription>
            «{title}» pasará a ser de otro usuario de la plataforma, con sus preguntas, recopiladores y respuestas. Tú dejarás de verla y no podrás deshacerlo.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Label htmlFor={`transfer-email-${surveyId}`}>Email del nuevo propietario</Label>
          <Input id={`transfer-email-${surveyId}`} type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="persona@ejemplo.com" disabled={isPending} autoComplete="off" />
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" disabled={isPending} onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" variant="destructive" disabled={isPending || email.trim() === ""}>{isPending ? "Transfiriendo..." : "Transferir"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
