"use client";

import { LockNotice, usePlan } from "@/components/account/PlanProvider";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarClock, Lock, Plus, Send, Trash2, UserPlus, Gauge } from "lucide-react";
import { createAutomation, deleteAutomation, setAutomationStatus } from "@/actions/automations";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { STATUS_LABELS, TRIGGER_LABELS } from "@/lib/automations/labels";
import type { Trigger } from "@/lib/automations/types";
import { cn } from "@/lib/utils";

export type AutomationItem = {
  id: string;
  name: string;
  status: string;
  triggerType: Trigger["type"];
  steps: number;
  triggered: number;
  updatedAt: string;
};

const TRIGGER_ICONS = { response: Send, limit_reached: Gauge, contact_added: UserPlus, scheduled: CalendarClock } as const;

export function AutomationsList({ items }: { items: AutomationItem[] }) {
  const router = useRouter();
  const { has } = usePlan();
  const [filter, setFilter] = useState<"all" | Trigger["type"]>("all");
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<AutomationItem | null>(null);
  const [pending, startTransition] = useTransition();

  const locked = !has("automations");
  const visible = items.filter((item) => filter === "all" || item.triggerType === filter);

  function create(type: Trigger["type"]) {
    startTransition(async () => {
      const result = await createAutomation(type);
      if (result.error || !result.id) return void toast.error(result.error ?? "No se pudo crear");
      router.push(`/automations/${result.id}`);
    });
  }

  function toggle(item: AutomationItem, on: boolean) {
    startTransition(async () => {
      const result = await setAutomationStatus(item.id, on ? "active" : "stopped");
      if (result.error) toast.error(result.error);
      else router.refresh();
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-8">
      {!has("automations") ? <LockNotice feature="automations">Disponible en Pro. Con el plan Gratis puedes ver esta sección, pero no crear ni activar automatizaciones.</LockNotice> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Automatizaciones</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Responde a lo que pasa en tus encuestas: envía correos, avisos y datos de forma automática.
          </p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus className="size-4" /> Crear automatización
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center">
          <p className="font-medium">Todavía no tienes automatizaciones</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Por ejemplo: cuando alguien responda, envíale un correo de agradecimiento y avisa a tu equipo en Slack.
          </p>
          <Button className="mt-4" onClick={() => setCreating(true)}>
            <Plus className="size-4" /> Crear automatización
          </Button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-[200px_1fr]">
          <nav className="flex flex-row gap-1 overflow-x-auto md:flex-col" aria-label="Filtrar por disparador">
            {([["all", "Todas"], ...Object.entries(TRIGGER_LABELS).map(([type, l]) => [type, l.title])] as [string, string][]).map(([type, label]) => {
              const count = type === "all" ? items.length : items.filter((i) => i.triggerType === type).length;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setFilter(type as typeof filter)}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm whitespace-nowrap hover:bg-muted",
                    filter === type && "bg-muted font-medium",
                  )}
                >
                  <span>{label}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
                </button>
              );
            })}
          </nav>

          <div className="overflow-hidden rounded-xl border">
            <div className="hidden grid-cols-[1fr_110px_90px_80px_40px] gap-3 border-b bg-muted/40 px-4 py-2 text-xs text-muted-foreground md:grid">
              <span>Nombre</span>
              <span>Estado</span>
              <span>Disparos</span>
              <span>Activa</span>
              <span />
            </div>
            {visible.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">No hay automatizaciones de este tipo.</p>
            ) : (
              visible.map((item) => {
                const Icon = TRIGGER_ICONS[item.triggerType];
                return (
                  <div key={item.id} className="grid grid-cols-[1fr_auto] items-center gap-3 border-b px-4 py-3 last:border-b-0 md:grid-cols-[1fr_110px_90px_80px_40px]">
                    <Link href={`/automations/${item.id}`} className="flex min-w-0 items-center gap-3">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted">
                        <Icon className="size-4 text-muted-foreground" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{item.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {TRIGGER_LABELS[item.triggerType].title} · {item.steps} {item.steps === 1 ? "paso" : "pasos"}
                        </span>
                      </span>
                    </Link>
                    <Badge variant={item.status === "active" ? "default" : "secondary"} className="justify-self-start">
                      {STATUS_LABELS[item.status] ?? item.status}
                    </Badge>
                    <span className="hidden text-sm tabular-nums md:block">{item.triggered}</span>
                    <Switch
                      checked={item.status === "active"}
                      disabled={pending}
                      onCheckedChange={(on) => toggle(item, on)}
                      aria-label={`Activar ${item.name}`}
                      className="hidden md:inline-flex"
                    />
                    <Button variant="ghost" size="icon" aria-label={`Eliminar ${item.name}`} onClick={() => setToDelete(item)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>¿Qué dispara esta automatización?</DialogTitle>
            <DialogDescription>Después eliges qué pasa: correos, esperas, webhooks, Slack o IA.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(TRIGGER_LABELS) as Trigger["type"][]).map((type) => {
              const Icon = TRIGGER_ICONS[type];
              return (
                <button
                  key={type}
                  type="button"
                  disabled={pending || locked}
                  aria-disabled={locked}
                  onClick={() => create(type)}
                  className={cn(
                    "flex flex-col items-start gap-2 rounded-xl border p-4 text-left disabled:opacity-60",
                    locked ? "cursor-not-allowed" : "hover:border-primary hover:bg-muted/40",
                  )}
                >
                  <span className="flex w-full items-center justify-between">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-muted">
                      <Icon className="size-4" />
                    </span>
                    {locked ? (
                      <span className="inline-flex items-center gap-1 rounded-full border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        <Lock className="size-3" aria-hidden /> Pro
                      </span>
                    ) : null}
                  </span>
                  <span className="text-sm font-medium">{TRIGGER_LABELS[type].title}</span>
                  <span className="text-xs text-muted-foreground">{TRIGGER_LABELS[type].text}</span>
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Eliminar esta automatización?</DialogTitle>
            <DialogDescription>
              «{toDelete?.name}» y su historial se borran. Las ejecuciones en espera no se completarán.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)}>Cancelar</Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const target = toDelete;
                  setToDelete(null);
                  if (!target) return;
                  const result = await deleteAutomation(target.id);
                  if (result.error) toast.error(result.error);
                  else router.refresh();
                })
              }
            >
              Eliminar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
