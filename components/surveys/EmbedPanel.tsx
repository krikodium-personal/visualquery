"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CircleHelp,
  ClipboardCheck,
  Copy,
  Heart,
  MessageSquare,
  Pencil,
  Star,
  ThumbsUp,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { LockNotice, usePlan } from "@/components/account/PlanProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { buildEmailSnippet, type EmailQuestion } from "@/lib/email-embed";
import { variablesQuery, type CustomVariable } from "@/lib/custom-variables";
import {
  DEFAULT_EMBED,
  EMBED_ICONS,
  EMBED_RESIZE_MESSAGE,
  buildEmbedSnippet,
  embedSrc,
  type EmbedConfig,
  type EmbedIcon,
  type EmbedMode,
} from "@/lib/embed";

const MODES: { value: EmbedMode; label: string; hint: string }[] = [
  { value: "standard", label: "En la página", hint: "La encuesta queda dentro de la página, en el lugar donde pegues el código." },
  { value: "popup", label: "Ventana emergente", hint: "Un botón que abre la encuesta en una ventana al centro." },
  { value: "slider", label: "Panel lateral", hint: "Un botón que desliza la encuesta desde un costado." },
  { value: "popover", label: "Burbuja de chat", hint: "Una burbuja fija en la esquina que abre la encuesta como un chat." },
  { value: "email", label: "En un email", hint: "Pega la primera pregunta en un correo: cada respuesta es un botón que abre la encuesta ya contestada." },
];

const ICON_COMPONENTS: Record<EmbedIcon, { Icon: LucideIcon; label: string }> = {
  chat: { Icon: MessageSquare, label: "Chat" },
  clipboard: { Icon: ClipboardCheck, label: "Formulario" },
  star: { Icon: Star, label: "Estrella" },
  pencil: { Icon: Pencil, label: "Lápiz" },
  thumbs: { Icon: ThumbsUp, label: "Me gusta" },
  heart: { Icon: Heart, label: "Corazón" },
  help: { Icon: CircleHelp, label: "Pregunta" },
};

const selectClass =
  "h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

/** Website embed: settings on the left, live preview and the code to paste below. */
export function EmbedPanel({
  surveyId,
  collectorId,
  collectorName,
  slug,
  origin,
  surveyOpen,
  collectorOpen,
  customVariables,
  emailQuestion,
  inModal = false,
}: {
  surveyId: string;
  collectorId: string;
  collectorName: string;
  slug: string;
  origin: string;
  surveyOpen: boolean;
  collectorOpen: boolean;
  customVariables: CustomVariable[];
  /** First question when it can be answered from an email; null otherwise. */
  emailQuestion: EmailQuestion | null;
  inModal?: boolean;
}) {
  const { has } = usePlan();
  const [config, setConfig] = useState<EmbedConfig>(DEFAULT_EMBED);
  const [autoHeightPx, setAutoHeightPx] = useState<number | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);

  const shareUrl = `${origin}/s/${slug}${variablesQuery(customVariables)}`;
  const src = embedSrc(shareUrl, config);
  const snippet =
    config.mode === "email"
      ? emailQuestion
        ? buildEmailSnippet(shareUrl, emailQuestion, config.buttonColor)
        : ""
      : buildEmbedSnippet(shareUrl, config, `questella-${slug}`, origin);
  const canPreview = surveyOpen && collectorOpen;

  const update = (patch: Partial<EmbedConfig>) => setConfig((current) => ({ ...current, ...patch }));

  // In automatic mode the preview follows the survey's height just like the pasted script does.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow) return;
      if (event.data?.type === EMBED_RESIZE_MESSAGE && typeof event.data.height === "number") {
        setAutoHeightPx(event.data.height);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const previewHeight =
    config.heightMode === "fixed" ? Math.max(200, config.height) : (autoHeightPx ?? 600);

  const numberField = (value: number, onChange: (value: number) => void, label: string) => (
    <Input
      type="number"
      min={1}
      aria-label={label}
      className="w-24"
      value={Number.isFinite(value) ? value : ""}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      {inModal ? null : (
        <Link
          href={`/surveys/${surveyId}/publish/${collectorId}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Volver al recopilador
        </Link>
      )}
      <div>
        <h2 className="text-lg font-medium">Insertar en un sitio</h2>
        <p className="text-sm text-muted-foreground">
          Muestra «{collectorName}» dentro de tu página web. Ajusta cómo se ve y copia el código.
        </p>
      </div>

      {!has("sharing") ? (
        <LockNotice feature="sharing">Disponible en Pro. Con el plan Gratis compartes el enlace.</LockNotice>
      ) : null}
      <div
        className={`flex flex-col gap-4 ${!has("sharing") ? "opacity-50" : ""}`}
        inert={!has("sharing") || undefined}
      >
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cómo se muestra</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div role="radiogroup" aria-label="Modo del embed" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {MODES.map((mode) => (
                <button
                  key={mode.value}
                  type="button"
                  role="radio"
                  aria-checked={config.mode === mode.value}
                  onClick={() => update({ mode: mode.value })}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                    config.mode === mode.value
                      ? "border-primary bg-primary/10"
                      : "border-input hover:bg-muted"
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {MODES.find((mode) => mode.value === config.mode)?.hint}
            </p>

            {config.mode === "email" ? (
              emailQuestion ? (
                <div className="flex flex-col gap-3">
                  <p className="text-sm">
                    Se muestra la primera pregunta: <span className="font-medium">«{emailQuestion.title}»</span>
                  </p>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="embed-email-color">Color de los botones</Label>
                    <input
                      id="embed-email-color"
                      type="color"
                      value={config.buttonColor}
                      onChange={(event) => update({ buttonColor: event.target.value })}
                      className="h-8 w-16 cursor-pointer rounded-lg border border-input bg-transparent p-1"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    La respuesta del botón queda registrada al hacer clic, aunque la persona no termine la encuesta.
                  </p>
                </div>
              ) : (
                <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                  Este modo necesita que la primera pregunta sea de opción múltiple o de valoración con estrellas.
                  Cambia el tipo de la primera pregunta en el editor para usarlo.
                </p>
              )
            ) : config.mode === "standard" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label>Ancho</Label>
                  <div className="flex gap-2">
                    {numberField(config.width, (width) => update({ width }), "Ancho")}
                    <select
                      className={selectClass}
                      aria-label="Unidad del ancho"
                      value={config.widthUnit}
                      onChange={(event) => update({ widthUnit: event.target.value as EmbedConfig["widthUnit"] })}
                    >
                      <option value="%">%</option>
                      <option value="px">px</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Alto</Label>
                  <div className="flex gap-2">
                    <select
                      className={selectClass}
                      aria-label="Tipo de alto"
                      value={config.heightMode}
                      onChange={(event) => update({ heightMode: event.target.value as EmbedConfig["heightMode"] })}
                    >
                      <option value="auto">Automático</option>
                      <option value="fixed">Fijo</option>
                    </select>
                    {config.heightMode === "fixed" ? (
                      <>
                        {numberField(config.height, (height) => update({ height }), "Alto en píxeles")}
                        <span className="self-center text-sm text-muted-foreground">px</span>
                      </>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {config.heightMode === "auto"
                      ? "El marco crece o se achica según la pregunta. Agrega un script corto junto al iframe."
                      : "El marco mantiene siempre el mismo alto y la encuesta se desplaza dentro."}
                  </p>
                </div>
                <label className="flex items-center gap-2.5 text-sm sm:col-span-2">
                  <Switch checked={config.rounded} onCheckedChange={(rounded) => update({ rounded })} />
                  Esquinas redondeadas
                </label>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {config.mode !== "popover" ? (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="embed-button-text">Texto del botón</Label>
                    <Input
                      id="embed-button-text"
                      maxLength={40}
                      value={config.buttonText}
                      onChange={(event) => update({ buttonText: event.target.value })}
                    />
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="embed-bubble-text">Texto (opcional)</Label>
                      <Input
                        id="embed-bubble-text"
                        maxLength={30}
                        placeholder="Solo el ícono si lo dejas vacío"
                        value={config.bubbleText}
                        onChange={(event) => update({ bubbleText: event.target.value })}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5 sm:col-span-2">
                      <Label>Ícono</Label>
                      <div role="radiogroup" aria-label="Ícono de la burbuja" className="flex flex-wrap gap-2">
                        {EMBED_ICONS.map((key) => {
                          const { Icon, label } = ICON_COMPONENTS[key];
                          return (
                            <button
                              key={key}
                              type="button"
                              role="radio"
                              aria-checked={config.bubbleIcon === key}
                              aria-label={label}
                              title={label}
                              onClick={() => update({ bubbleIcon: key })}
                              className={`flex size-10 items-center justify-center rounded-lg border transition-colors ${
                                config.bubbleIcon === key ? "border-primary bg-primary/10" : "border-input hover:bg-muted"
                              }`}
                            >
                              <Icon className="size-5" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="embed-button-color">Color</Label>
                  <input
                    id="embed-button-color"
                    type="color"
                    value={config.buttonColor}
                    onChange={(event) => update({ buttonColor: event.target.value })}
                    className="h-8 w-16 cursor-pointer rounded-lg border border-input bg-transparent p-1"
                  />
                </div>
                {config.mode !== "popover" ? (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="embed-button-radius">Esquinas del botón ({config.buttonRadius} px)</Label>
                    <input
                      id="embed-button-radius"
                      type="range"
                      min={0}
                      max={30}
                      value={config.buttonRadius}
                      onChange={(event) => update({ buttonRadius: Number(event.target.value) })}
                    />
                  </div>
                ) : null}
                {config.mode === "popup" ? (
                  <div className="flex flex-col gap-1.5">
                    <Label>Tamaño de la ventana</Label>
                    <select
                      className={selectClass}
                      aria-label="Tamaño de la ventana"
                      value={config.popupSize}
                      onChange={(event) => update({ popupSize: event.target.value as EmbedConfig["popupSize"] })}
                    >
                      <option value="small">Pequeña</option>
                      <option value="medium">Mediana</option>
                      <option value="large">Grande</option>
                    </select>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <Label>Posición</Label>
                    <select
                      className={selectClass}
                      aria-label="Posición"
                      value={config.side}
                      onChange={(event) => update({ side: event.target.value as EmbedConfig["side"] })}
                    >
                      <option value="right">Derecha</option>
                      <option value="left">Izquierda</option>
                    </select>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Vista previa</CardTitle>
          </CardHeader>
          <CardContent>
            {config.mode === "email" ? (
              emailQuestion ? (
                <iframe
                  key={snippet}
                  title="Vista previa del email"
                  className="h-[340px] w-full rounded-lg border bg-white"
                  srcDoc={`<!doctype html><html><body style="margin:0;background:#f4f4f5;padding:24px"><div style="max-width:560px;margin:0 auto;background:#fff;padding:24px;border-radius:8px;font-family:Arial,sans-serif;color:#333"><p style="margin:0 0 16px">Hola, ¿nos cuentas qué te pareció?</p>${snippet}</div></body></html>`}
                />
              ) : (
                <p className="text-sm text-muted-foreground">Sin vista previa para esta encuesta.</p>
              )
            ) : canPreview && config.mode !== "standard" ? (
              <div>
                <iframe
                  key={snippet}
                  title="Vista previa del embed"
                  className="h-[520px] w-full rounded-lg border bg-white"
                  srcDoc={`<!doctype html><html><body style="font-family:system-ui,sans-serif;margin:24px;color:#555">${
                    config.mode === "popover" ? "" : "<p>Tu página web.</p>"
                  }${snippet}<p style="margin-top:24px;font-size:13px">${
                    config.mode === "popover"
                      ? "Pulsa la burbuja para ver la encuesta."
                      : "Pulsa el botón para ver la encuesta."
                  }</p></body></html>`}
                />
              </div>
            ) : canPreview ? (
              <div className="overflow-auto rounded-lg border bg-muted/30 p-3">
                <iframe
                  key={src}
                  ref={frameRef}
                  src={src}
                  title="Vista previa del embed"
                  className="bg-background"
                  style={{
                    width: `${config.width}${config.widthUnit}`,
                    maxWidth: "100%",
                    border: 0,
                    borderRadius: config.rounded ? 12 : 0,
                    height: previewHeight,
                  }}
                />
              </div>
            ) : (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                Abre la encuesta y este recopilador para ver la vista previa. Mientras estén cerrados, el
                link no acepta respuestas.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{config.mode === "email" ? "HTML para pegar en el email" : "Código para pegar"}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              {config.mode === "email"
                ? "Pégalo en el editor HTML de tu herramienta de correo (Mailchimp, HubSpot…), donde quieras mostrar la pregunta."
                : "Pégalo en el HTML de tu página, donde quieras que aparezca la encuesta."}
            </p>
            <textarea
              readOnly
              rows={config.mode === "standard" && config.heightMode === "auto" ? 7 : config.mode === "email" ? 8 : 4}
              className="w-full rounded-md border bg-muted/30 p-3 font-mono text-xs leading-relaxed"
              value={snippet}
            />
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                disabled={!snippet}
                onClick={async () => {
                  await navigator.clipboard.writeText(snippet);
                  toast.success("Código copiado");
                }}
              >
                <Copy className="size-3.5" />
                Copiar código
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
