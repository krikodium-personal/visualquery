"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowLeft, ArrowUp, CalendarClock, Clock, Gauge, Mail, Pencil, Plug, Plus, Send, Sparkles, Trash2, UserPlus, Webhook } from "lucide-react";
import { saveAutomation, setAutomationStatus } from "@/actions/automations";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AI_GOAL_LABELS, RECURRENCE_LABELS, RUN_STATUS_LABELS, STATUS_LABELS, STEP_LABELS, TRIGGER_LABELS, formatDelay } from "@/lib/automations/labels";
import { COMING_SOON_INTEGRATIONS, INTEGRATIONS, INTEGRATION_IDS, activationProblems, type IntegrationId, type LogEntry, type Step, type StepType, type Trigger } from "@/lib/automations/types";
import { cn } from "@/lib/utils";
import { useConfirmDelete } from "@/components/ui/confirm-delete";

export type EditorData = {
  id: string;
  name: string;
  status: string;
  trigger: Trigger;
  steps: Step[];
  surveys: { id: string; title: string; questions: { id: string; title: string }[]; collectors: { id: string; name: string }[] }[];
  groups: { id: string; name: string }[];
  runs: { id: string; status: string; createdAt: string; resumeAt: string | null; error: string | null; log: LogEntry[] }[];
};

const TRIGGER_ICONS = { response: Send, limit_reached: Gauge, contact_added: UserPlus, scheduled: CalendarClock } as const;
const STEP_ICONS = { delay: Clock, email: Mail, webhook: Webhook, integration: Plug, ai: Sparkles } as const;
const GOAL_ORDER = ["summarize", "route", "extract", "score", "sentiment", "reply"] as const;
const EMPTY = "__empty";

type Option = { value: string; label: string };

/** Select over a list of options; "" is allowed as a value (encoded for the underlying select). */
function Pick({ value, onChange, options, placeholder = "Elegir…", id }: { value: string; onChange: (v: string) => void; options: Option[]; placeholder?: string; id?: string }) {
  const current = options.find((o) => o.value === value);
  return (
    <Select value={value || EMPTY} onValueChange={(v) => onChange(v === EMPTY ? "" : (v as string))}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue>{() => current?.label ?? placeholder}</SelectValue>
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {options.map((o) => (
          <SelectItem key={o.value || EMPTY} value={o.value || EMPTY}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : "");

function newStep(type: StepType): Step {
  const id = crypto.randomUUID();
  if (type === "delay") return { id, type, minutes: 60 };
  if (type === "email") return { id, type, to: "owner", groupId: "", subject: "", body: "", fromName: "", replyTo: "", includeAnswers: false, onlyIfAi: "" };
  if (type === "webhook") return { id, type, url: "", includeAnswers: true, onlyIfAi: "" };
  if (type === "integration") return { id, type, provider: "slack", url: "", text: "", onlyIfAi: "" };
  return { id, type: "ai", detail: "", prompt: "" };
}

function stepSummary(step: Step, data: EditorData): string {
  if (step.type === "delay") return formatDelay(step.minutes);
  if (step.type === "email") {
    const to = { owner: "a ti", respondent: "a quien respondió", contact: "al contacto", group: `al grupo ${data.groups.find((g) => g.id === step.groupId)?.name ?? ""}`.trim() }[step.to];
    return `${step.subject || "Sin asunto"} · ${to}`;
  }
  if (step.type === "webhook") return step.url ? new URL(step.url, "https://x").host : "Sin URL";
  if (step.type === "integration") return `${INTEGRATIONS[step.provider].label}${step.url ? "" : " · sin conectar"}`;
  if (!step.goal) return "Elige un objetivo";
  return step.goal === "custom" ? step.prompt || "Objetivo propio" : AI_GOAL_LABELS[step.goal].title;
}

function triggerSummary(t: Trigger, data: EditorData): string {
  if (t.type === "response") {
    const survey = data.surveys.find((s) => s.id === t.surveyId)?.title;
    return survey ? `${survey} · ${{ any: "cualquier resultado", completed: "completadas", disqualified: "descalificadas" }[t.outcome]}` : "Elige una encuesta";
  }
  if (t.type === "limit_reached") return data.surveys.find((s) => s.id === t.surveyId)?.title ?? "Elige una encuesta";
  if (t.type === "contact_added") return data.groups.find((g) => g.id === t.groupId)?.name ?? "Elige un grupo";
  return t.at ? `${new Date(t.at).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" })} · ${RECURRENCE_LABELS[t.recurrence]}` : "Elige fecha y hora";
}

export function AutomationEditor({ data }: { data: EditorData }) {
  const router = useRouter();
  const [name, setName] = useState(data.name);
  const [trigger, setTrigger] = useState<Trigger>(data.trigger);
  const [steps, setSteps] = useState<Step[]>(data.steps);
  const [saved, setSaved] = useState(() => JSON.stringify([data.name, data.trigger, data.steps]));
  const { confirm, dialog: confirmDialog } = useConfirmDelete();
  const [selected, setSelected] = useState<string>("trigger");
  const [tab, setTab] = useState<"flow" | "history">("flow");
  const [pending, startTransition] = useTransition();

  const dirty = JSON.stringify([name, trigger, steps]) !== saved;
  const problems = useMemo(() => activationProblems(trigger, steps), [trigger, steps]);
  const active = data.status === "active";
  const selectedStep = steps.find((s) => s.id === selected);

  const patchStep = (id: string, patch: Partial<Step>) => setSteps((all) => all.map((s) => (s.id === id ? ({ ...s, ...patch } as Step) : s)));
  const addStep = (type: StepType, at: number) => {
    const step = newStep(type);
    setSteps((all) => [...all.slice(0, at), step, ...all.slice(at)]);
    setSelected(step.id);
  };
  const moveStep = (id: string, delta: number) =>
    setSteps((all) => {
      const i = all.findIndex((s) => s.id === id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= all.length) return all;
      const copy = [...all];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });

  async function persist(): Promise<boolean> {
    const result = await saveAutomation(data.id, { name, trigger, steps });
    if (result.error) {
      toast.error(result.error);
      return false;
    }
    setSaved(JSON.stringify([name, trigger, steps]));
    return true;
  }

  const save = () =>
    startTransition(async () => {
      if (await persist()) {
        toast.success("Guardado");
        router.refresh();
      }
    });

  const activate = () =>
    startTransition(async () => {
      if (!(await persist())) return;
      const result = await setAutomationStatus(data.id, "active");
      if (result.error) return void toast.error(result.error);
      toast.success("Automatización activada");
      router.refresh();
    });

  const stop = () =>
    startTransition(async () => {
      const result = await setAutomationStatus(data.id, "stopped");
      if (result.error) return void toast.error(result.error);
      toast.success("Automatización detenida");
      router.refresh();
    });

  const TriggerIcon = TRIGGER_ICONS[trigger.type];
  const survey = "surveyId" in trigger ? data.surveys.find((s) => s.id === trigger.surveyId) : undefined;
  const groupOptions: Option[] = data.groups.map((g) => ({ value: g.id, label: g.name }));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/automations" aria-label="Volver a automatizaciones" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-5" />
        </Link>
        <Input value={name} onChange={(e) => setName(e.target.value)} aria-label="Nombre de la automatización" className="h-9 max-w-sm flex-1 font-medium" />
        <Badge variant={active ? "default" : "secondary"}>{STATUS_LABELS[data.status] ?? data.status}</Badge>
        <div className="ml-auto flex items-center gap-2">
          {active ? (
            <Button variant="outline" onClick={stop} disabled={pending}>Detener</Button>
          ) : null}
          <Button variant={active ? "default" : "outline"} onClick={save} disabled={pending || !dirty}>Guardar</Button>
          {!active ? (
            <Button onClick={activate} disabled={pending || problems.length > 0} title={problems[0]}>Activar</Button>
          ) : null}
        </div>
      </div>

      {!active && problems.length > 0 ? (
        <p className="text-xs text-muted-foreground">Para activarla: {problems[0]}{problems.length > 1 ? ` (y ${problems.length - 1} más)` : ""}</p>
      ) : null}

      <div className="flex gap-1 border-b text-sm">
        {([["flow", "Flujo"], ["history", `Historial (${data.runs.length})`]] as const).map(([key, label]) => (
          <button key={key} type="button" onClick={() => setTab(key)} className={cn("-mb-px border-b-2 px-3 py-2", tab === key ? "border-primary font-medium" : "border-transparent text-muted-foreground")}>
            {label}
          </button>
        ))}
      </div>

      {tab === "history" ? (
        <History runs={data.runs} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="flex flex-col items-center rounded-xl border bg-muted/20 px-4 py-8" style={{ backgroundImage: "radial-gradient(var(--border) 1px, transparent 1px)", backgroundSize: "18px 18px" }}>
            <NodeCard selected={selected === "trigger"} onClick={() => setSelected("trigger")} icon={<TriggerIcon className="size-4" />} title={TRIGGER_LABELS[trigger.type].title} summary={triggerSummary(trigger, data)} tone="trigger" />
            {steps.map((step, i) => {
              const Icon = STEP_ICONS[step.type];
              return (
                <div key={step.id} className="flex w-full flex-col items-center">
                  <Connector onAdd={(type) => addStep(type, i)} />
                  <NodeCard selected={selected === step.id} onClick={() => setSelected(step.id)} icon={<Icon className="size-4" />} title={STEP_LABELS[step.type]} summary={stepSummary(step, data)} />
                </div>
              );
            })}
            <Connector onAdd={(type) => addStep(type, steps.length)} />
            <div className="rounded-full border bg-background px-4 py-1.5 text-xs text-muted-foreground">Fin de la automatización</div>
          </div>

          <aside className="flex flex-col gap-4 rounded-xl border p-4 lg:sticky lg:top-4 lg:self-start">
            {selected === "trigger" ? (
              <>
                <h2 className="font-semibold">{TRIGGER_LABELS[trigger.type].title}</h2>
                <p className="text-xs text-muted-foreground">{TRIGGER_LABELS[trigger.type].text}</p>
                {(trigger.type === "response" || trigger.type === "limit_reached") && (
                  <Field label="Encuesta" htmlFor="t-survey">
                    <Pick id="t-survey" value={trigger.surveyId} options={data.surveys.map((s) => ({ value: s.id, label: s.title }))} onChange={(surveyId) => setTrigger({ ...trigger, surveyId, collectorId: "", ...(trigger.type === "response" ? { questionId: "" } : {}) } as Trigger)} />
                  </Field>
                )}
                {trigger.type === "response" && (
                  <>
                    <Field label="Resultado">
                      <Pick value={trigger.outcome} options={[{ value: "any", label: "Cualquiera" }, { value: "completed", label: "Completadas" }, { value: "disqualified", label: "Descalificadas" }]} onChange={(outcome) => setTrigger({ ...trigger, outcome: outcome as "any" })} />
                    </Field>
                    <Field label="Enlace">
                      <Pick value={trigger.collectorId} options={[{ value: "", label: "Todos los recopiladores" }, ...(survey?.collectors.map((c) => ({ value: c.id, label: c.name })) ?? [])]} onChange={(collectorId) => setTrigger({ ...trigger, collectorId })} />
                    </Field>
                    <Field label="Solo si una respuesta contiene" hint="Opcional: filtra por lo que respondieron en una pregunta.">
                      <Pick value={trigger.questionId} placeholder="Sin condición" options={[{ value: "", label: "Sin condición" }, ...(survey?.questions.map((q) => ({ value: q.id, label: q.title })) ?? [])]} onChange={(questionId) => setTrigger({ ...trigger, questionId })} />
                      {trigger.questionId ? <Input className="mt-1.5" placeholder="Texto, por ejemplo: Mala" value={trigger.answerContains} onChange={(e) => setTrigger({ ...trigger, answerContains: e.target.value })} /> : null}
                    </Field>
                  </>
                )}
                {trigger.type === "limit_reached" && (
                  <Field label="Enlace">
                    <Pick value={trigger.collectorId} options={[{ value: "", label: "Cualquier recopilador con límite" }, ...(survey?.collectors.map((c) => ({ value: c.id, label: c.name })) ?? [])]} onChange={(collectorId) => setTrigger({ ...trigger, collectorId })} />
                  </Field>
                )}
                {trigger.type === "contact_added" && (
                  <Field label="Grupo de contactos" htmlFor="t-group" hint={groupOptions.length === 0 ? "Aún no tienes grupos: créalos en Contactos." : undefined}>
                    <Pick id="t-group" value={trigger.groupId} options={groupOptions} onChange={(groupId) => setTrigger({ ...trigger, groupId })} />
                  </Field>
                )}
                {trigger.type === "scheduled" && (
                  <>
                    <Field label="Fecha y hora" htmlFor="t-at" hint="En la zona horaria de tu dispositivo.">
                      <Input id="t-at" type="datetime-local" value={toLocalInput(trigger.at)} onChange={(e) => setTrigger({ ...trigger, at: fromLocalInput(e.target.value) })} />
                    </Field>
                    <Field label="Repetición">
                      <Pick value={trigger.recurrence} options={Object.entries(RECURRENCE_LABELS).map(([value, label]) => ({ value, label }))} onChange={(recurrence) => setTrigger({ ...trigger, recurrence: recurrence as "none" })} />
                    </Field>
                    {trigger.recurrence !== "none" && (
                      <Field label="Termina" htmlFor="t-until" hint="Déjalo vacío para que no termine.">
                        <Input id="t-until" type="datetime-local" value={toLocalInput(trigger.until)} onChange={(e) => setTrigger({ ...trigger, until: fromLocalInput(e.target.value) })} />
                      </Field>
                    )}
                    <Field label="Grupo de contactos" hint="A quién llega un correo con destinatario «grupo».">
                      <Pick value={trigger.groupId} placeholder="Ninguno" options={[{ value: "", label: "Ninguno" }, ...groupOptions]} onChange={(groupId) => setTrigger({ ...trigger, groupId })} />
                    </Field>
                  </>
                )}
              </>
            ) : selectedStep ? (
              <StepPanel step={selectedStep} trigger={trigger} groupOptions={groupOptions} hasAiBefore={steps.slice(0, steps.findIndex((s) => s.id === selectedStep.id)).some((s) => s.type === "ai")} onPatch={(patch) => patchStep(selectedStep.id, patch)} onMove={(d) => moveStep(selectedStep.id, d)} onDelete={async () => { if (!(await confirm({ title: "¿Eliminar este paso?", description: "Se pierde su configuración cuando guardes la automatización." }))) return; setSteps((all) => all.filter((s) => s.id !== selectedStep.id)); setSelected("trigger"); }} />
            ) : (
              <p className="text-sm text-muted-foreground">Elige un paso para editarlo.</p>
            )}
          </aside>
        </div>
      )}
      {confirmDialog}
    </div>
  );
}

function NodeCard({ selected, onClick, icon, title, summary, tone }: { selected: boolean; onClick: () => void; icon: React.ReactNode; title: string; summary: string; tone?: "trigger" }) {
  return (
    <button type="button" onClick={onClick} className={cn("flex w-full max-w-sm items-center gap-3 rounded-xl border bg-card p-3 text-left shadow-xs transition-colors hover:border-primary/60", selected && "border-primary ring-2 ring-primary/20")}>
      <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", tone === "trigger" ? "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300" : "bg-muted")}>{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{summary}</span>
      </span>
    </button>
  );
}

function Connector({ onAdd }: { onAdd: (type: StepType) => void }) {
  return (
    <div className="flex flex-col items-center">
      <div className="h-5 w-px bg-border" />
      <DropdownMenu>
        <DropdownMenuTrigger render={<button type="button" aria-label="Agregar un paso" className="flex size-7 items-center justify-center rounded-full border bg-background text-muted-foreground hover:border-primary hover:text-foreground" />}>
          <Plus className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="min-w-52">
          {(Object.keys(STEP_LABELS) as StepType[]).map((type) => {
            const Icon = STEP_ICONS[type];
            return (
              <DropdownMenuItem key={type} className="cursor-pointer gap-2" onClick={() => onAdd(type)}>
                <Icon className="size-4 text-muted-foreground" />
                {STEP_LABELS[type]}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      <div className="h-5 w-px bg-border" />
    </div>
  );
}

const VARS_HINT = "Puedes usar {{survey}}, {{answers}}, {{respondent_email}}, {{outcome}}, {{contact_name}}, {{contact_email}} y {{ai}}.";

function StepPanel({ step, trigger, groupOptions, hasAiBefore, onPatch, onMove, onDelete }: { step: Step; trigger: Trigger; groupOptions: Option[]; hasAiBefore: boolean; onPatch: (patch: Partial<Step>) => void; onMove: (delta: number) => void; onDelete: () => void }) {
  const set = onPatch as (patch: Record<string, unknown>) => void;
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">{STEP_LABELS[step.type]}</h2>
        <div className="flex">
          <Button variant="ghost" size="icon" aria-label="Subir paso" onClick={() => onMove(-1)}><ArrowUp className="size-4" /></Button>
          <Button variant="ghost" size="icon" aria-label="Bajar paso" onClick={() => onMove(1)}><ArrowDown className="size-4" /></Button>
          <Button variant="ghost" size="icon" aria-label="Eliminar paso" onClick={onDelete}><Trash2 className="size-4" /></Button>
        </div>
      </div>

      {step.type === "delay" && (() => {
        const unit = step.minutes % 1440 === 0 ? 1440 : step.minutes % 60 === 0 ? 60 : 1;
        return (
          <Field label="Esperar" hint="El siguiente paso se ejecuta después de este tiempo (se revisa cada 5 minutos).">
            <div className="flex gap-2">
              <Input type="number" min={1} className="w-24" value={step.minutes / unit} onChange={(e) => set({ minutes: Math.max(1, Math.round(Number(e.target.value) || 1)) * unit })} />
              <Pick value={String(unit)} options={[{ value: "1", label: "minutos" }, { value: "60", label: "horas" }, { value: "1440", label: "días" }]} onChange={(u) => set({ minutes: (step.minutes / unit) * Number(u) })} />
            </div>
          </Field>
        );
      })()}

      {step.type === "email" && (
        <>
          <Field label="Enviar a">
            <Pick value={step.to} options={[
              { value: "owner", label: "Mí (aviso interno)" },
              ...(trigger.type === "response" ? [{ value: "respondent", label: "Quien respondió (si dejó su email)" }] : []),
              ...(trigger.type === "contact_added" ? [{ value: "contact", label: "El contacto agregado" }] : []),
              { value: "group", label: "Un grupo de contactos" },
            ]} onChange={(to) => set({ to })} />
          </Field>
          {step.to === "group" && (
            <Field label="Grupo">
              <Pick value={step.groupId} placeholder={trigger.type === "scheduled" && trigger.groupId ? "El del disparador" : "Elegir…"} options={groupOptions} onChange={(groupId) => set({ groupId })} />
            </Field>
          )}
          <Field label="Asunto" htmlFor="s-subject"><Input id="s-subject" value={step.subject} onChange={(e) => set({ subject: e.target.value })} /></Field>
          <Field label="Mensaje" htmlFor="s-body" hint={VARS_HINT}><Textarea id="s-body" rows={6} value={step.body} onChange={(e) => set({ body: e.target.value })} /></Field>
          {trigger.type === "response" && (
            <label className="flex items-center justify-between gap-3 text-sm">Incluir todas las respuestas
              <Switch checked={step.includeAnswers} onCheckedChange={(includeAnswers) => set({ includeAnswers })} />
            </label>
          )}
          <Field label="Nombre del remitente" htmlFor="s-from"><Input id="s-from" value={step.fromName} onChange={(e) => set({ fromName: e.target.value })} /></Field>
          <Field label="Responder a" htmlFor="s-reply" hint="Si lo dejas vacío, las respuestas no llegan a ningún buzón."><Input id="s-reply" type="email" value={step.replyTo} onChange={(e) => set({ replyTo: e.target.value })} /></Field>
        </>
      )}

      {step.type === "webhook" && (
        <>
          <Field label="URL" htmlFor="s-url" hint="Recibe un POST con JSON. Debe ser https."><Input id="s-url" type="url" placeholder="https://…" value={step.url} onChange={(e) => set({ url: e.target.value })} /></Field>
          {trigger.type === "response" && (
            <label className="flex items-center justify-between gap-3 text-sm">Incluir las respuestas
              <Switch checked={step.includeAnswers} onCheckedChange={(includeAnswers) => set({ includeAnswers })} />
            </label>
          )}
        </>
      )}

      {step.type === "integration" && (
        <>
          <Field label="Conectar una integración">
            <div className="flex flex-wrap gap-2">
              {INTEGRATION_IDS.map((id) => (
                <button key={id} type="button" onClick={() => set({ provider: id as IntegrationId, url: "" })} className={cn("rounded-lg border px-3 py-2 text-sm hover:border-primary", step.provider === id && "border-primary bg-primary/5 font-medium")}>
                  {INTEGRATIONS[id].label}
                </button>
              ))}
              {COMING_SOON_INTEGRATIONS.map((name) => (
                <span key={name} title="Próximamente" className="cursor-not-allowed rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground/60">{name}</span>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Las apps en gris llegan pronto. Zapier y Make te permiten conectar cientos más.</p>
          </Field>
          <Field label={`URL de ${INTEGRATIONS[step.provider].label}`} htmlFor="s-int-url" hint={INTEGRATIONS[step.provider].hint}>
            <Input id="s-int-url" type="url" placeholder="https://…" value={step.url} onChange={(e) => set({ url: e.target.value })} />
          </Field>
          {INTEGRATIONS[step.provider].message ? (
            <Field label="Mensaje" htmlFor="s-int-text" hint={VARS_HINT}><Textarea id="s-int-text" rows={5} value={step.text} onChange={(e) => set({ text: e.target.value })} /></Field>
          ) : (
            <p className="text-xs text-muted-foreground">Se envían al flujo los datos completos: encuesta, respuestas, resultado y, si hay, lo que decidió la IA.</p>
          )}
        </>
      )}

      {step.type === "ai" && (
        <AiPanel step={step} set={set} />
      )}

      {hasAiBefore && "onlyIfAi" in step ? (
        <Field label="Ejecutar solo si la IA responde" htmlFor="s-onlyif" hint="Opcional. Compara con el resultado de la acción agéntica anterior, por ejemplo una categoría.">
          <Input id="s-onlyif" value={step.onlyIfAi} placeholder="Siempre" onChange={(e) => set({ onlyIfAi: e.target.value })} />
        </Field>
      ) : null}
    </>
  );
}

function AiPanel({ step, set }: { step: Extract<Step, { type: "ai" }>; set: (patch: Record<string, unknown>) => void }) {
  const goal = step.goal;
  if (!goal) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium">¿Cuál es tu objetivo?</p>
        <div className="grid grid-cols-2 gap-2">
          {GOAL_ORDER.map((g) => (
            <button key={g} type="button" onClick={() => set({ goal: g })} className="flex flex-col gap-1 rounded-lg border p-3 text-left hover:border-primary hover:bg-muted/40">
              <span className="text-sm font-medium">{AI_GOAL_LABELS[g].title}</span>
              <span className="text-xs text-muted-foreground">{AI_GOAL_LABELS[g].text}</span>
            </button>
          ))}
        </div>
        <div className="text-center text-xs text-muted-foreground">o</div>
        <Button variant="outline" onClick={() => set({ goal: "custom" })}><Pencil className="size-4" /> Crear tu propio objetivo</Button>
      </div>
    );
  }
  const detailField = {
    route: { label: "Categorías", hint: "Separadas por comas, por ejemplo: ventas, soporte, otro. El resultado será una de ellas.", placeholder: "ventas, soporte, otro" },
    extract: { label: "Qué datos extraer", hint: "Por ejemplo: nombre de la empresa, presupuesto, fecha deseada.", placeholder: "nombre de la empresa, presupuesto" },
    score: { label: "Criterios de puntaje", hint: "El resultado será un número del 1 al 10 con su motivo.", placeholder: "Interés en comprar y urgencia" },
    reply: { label: "Tono e indicaciones (opcional)", hint: "", placeholder: "Cercano, breve, ofrece una llamada" },
  }[goal as "route"];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2 rounded-lg border bg-muted/30 p-3">
        <div>
          <p className="text-sm font-medium">{goal === "custom" ? "Tu propio objetivo" : AI_GOAL_LABELS[goal].title}</p>
          {goal !== "custom" ? <p className="text-xs text-muted-foreground">{AI_GOAL_LABELS[goal].text}</p> : null}
        </div>
        <Button variant="ghost" size="sm" onClick={() => set({ goal: undefined })}>Cambiar</Button>
      </div>
      {goal === "custom" ? (
        <Field label="Describe el objetivo" htmlFor="s-ai" hint="El agente recibe las respuestas. {{ai}} guarda su resultado para los pasos siguientes.">
          <Textarea id="s-ai" rows={6} placeholder="Resume la respuesta y sugiere una acción." value={step.prompt} onChange={(e) => set({ prompt: e.target.value })} />
        </Field>
      ) : detailField ? (
        <Field label={detailField.label} htmlFor="s-ai-detail" hint={detailField.hint || undefined}>
          <Textarea id="s-ai-detail" rows={3} placeholder={detailField.placeholder} value={step.detail} onChange={(e) => set({ detail: e.target.value })} />
        </Field>
      ) : null}
      <p className="text-xs text-muted-foreground">El resultado queda disponible como {"{{ai}}"} en los pasos siguientes. Consume créditos de IA de tu plan.</p>
    </div>
  );
}

function History({ runs }: { runs: EditorData["runs"] }) {
  if (runs.length === 0) return <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Todavía no se ejecutó. Aquí verás cada ejecución y lo que hizo cada paso.</p>;
  return (
    <div className="overflow-hidden rounded-xl border">
      {runs.map((run) => (
        <details key={run.id} className="border-b last:border-b-0">
          <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm">
            <span>{new Date(run.createdAt).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" })}</span>
            <span className="flex items-center gap-2">
              {run.status === "waiting" && run.resumeAt ? <span className="text-xs text-muted-foreground">continúa {new Date(run.resumeAt).toLocaleString("es", { dateStyle: "short", timeStyle: "short" })}</span> : null}
              <Badge variant={run.status === "failed" ? "destructive" : "secondary"}>{RUN_STATUS_LABELS[run.status] ?? run.status}</Badge>
            </span>
          </summary>
          <ul className="flex flex-col gap-1 bg-muted/30 px-4 py-3 text-xs">
            {run.log.map((entry, i) => (
              <li key={i} className="flex gap-2">
                <span className={cn("font-medium", entry.status === "error" && "text-destructive")}>{STEP_LABELS[entry.type as StepType] ?? entry.type}</span>
                <span className="text-muted-foreground">{entry.detail ?? ""}</span>
              </li>
            ))}
            {run.log.length === 0 ? <li className="text-muted-foreground">Sin registro.</li> : null}
            {run.error ? <li className="text-destructive">{run.error}</li> : null}
          </ul>
        </details>
      ))}
    </div>
  );
}
