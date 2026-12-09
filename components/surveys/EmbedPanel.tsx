"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Copy } from "lucide-react";
import { toast } from "sonner";
import { LockNotice, usePlan } from "@/components/account/PlanProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { variablesQuery, type CustomVariable } from "@/lib/custom-variables";
import {
  DEFAULT_EMBED,
  EMBED_RESIZE_MESSAGE,
  buildEmbedSnippet,
  embedSrc,
  type EmbedConfig,
} from "@/lib/embed";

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
  inModal?: boolean;
}) {
  const { has } = usePlan();
  const [config, setConfig] = useState<EmbedConfig>(DEFAULT_EMBED);
  const [autoHeightPx, setAutoHeightPx] = useState<number | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);

  const shareUrl = `${origin}/s/${slug}${variablesQuery(customVariables)}`;
  const src = embedSrc(shareUrl, config);
  const snippet = buildEmbedSnippet(shareUrl, config, `questella-${slug}`);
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
            <CardTitle className="text-base">Ajustes</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Vista previa</CardTitle>
          </CardHeader>
          <CardContent>
            {canPreview ? (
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
            <CardTitle className="text-base">Código para pegar</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Pégalo en el HTML de tu página, donde quieras que aparezca la encuesta.
            </p>
            <textarea
              readOnly
              rows={config.heightMode === "auto" ? 7 : 4}
              className="w-full rounded-md border bg-muted/30 p-3 font-mono text-xs leading-relaxed"
              value={snippet}
            />
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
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
