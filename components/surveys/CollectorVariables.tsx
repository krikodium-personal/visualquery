"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { LockNotice, usePlan } from "@/components/account/PlanProvider";
import { updateCollectorVariables } from "@/actions/collectors";
import type { CustomVariable } from "@/lib/custom-variables";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useConfirmDelete } from "@/components/ui/confirm-delete";
import { HelpHint } from "@/components/ui/help-hint";

/** Custom variables of one collector: URL parameters of its link saved with each response. */
export function CollectorVariables({
  collectorId,
  linkUrl,
  initial,
  onChange,
}: {
  collectorId: string;
  linkUrl: string;
  initial: CustomVariable[];
  /** Reports the variables as they are typed, so the shared link can follow them. */
  onChange?: (variables: CustomVariable[]) => void;
}) {
  const { has } = usePlan();
  const { confirm, dialog } = useConfirmDelete();
  const [isPending, startTransition] = useTransition();
  const [variables, setVariables] = useState<{ name: string; label: string; value: string }[]>(
    initial.map((variable) => ({ name: variable.name, label: variable.label ?? "", value: variable.value ?? "" })),
  );

  useEffect(() => {
    onChange?.(variables.map((variable) => ({ name: variable.name, label: variable.label, value: variable.value })));
  }, [variables, onChange]);

  const save = () =>
    startTransition(async () => {
      try {
        const result = await updateCollectorVariables(
          collectorId,
          variables
            .filter((variable) => variable.name.trim() !== "")
            .map((variable) => ({ name: variable.name.trim(), label: variable.label.trim(), value: variable.value.trim() })),
        );
        if (result.error) {
          toast.error(result.error);
          return;
        }
        toast.success("Variables guardadas");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "No se pudieron guardar las variables");
      }
    });

  const update = (index: number, patch: Partial<{ name: string; label: string; value: string }>) =>
    setVariables((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  const removeRow = async (index: number) => {
    const row = variables[index];
    // An empty row has nothing to lose; anything with content asks first.
    if (row?.name.trim() && !(await confirm({ title: `¿Eliminar la variable «${row.name.trim()}»?`, description: "Se deja de capturar con este link cuando guardes." }))) return;
    setVariables((current) => current.filter((_, i) => i !== index));
  };

  const firstRow = variables.find((variable) => variable.name.trim() !== "");
  const first = firstRow?.name.trim() ?? "campania";
  const firstValue = firstRow?.value.trim() || "mail1";

  return (
    <>
      {!has("customVariables") ? <LockNotice feature="customVariables" /> : null}
      <Card inert={!has("customVariables") || undefined} className={!has("customVariables") ? "opacity-50" : undefined}>
        <CardHeader>
          <CardTitle className="text-base">Variables personalizadas</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Datos que viajan en el link de este recopilador y se guardan con cada respuesta. Si le pones un valor a una
            variable, el link para compartir lo incluye solo, por ejemplo{" "}
            <code className="rounded bg-muted px-1">{`${linkUrl}?${first}=${firstValue}`}</code>. Aparecen en el
            análisis y en el CSV. Cada recopilador tiene las suyas.
          </p>
          {variables.map((variable, index) => (
            <div key={index} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`var-name-${index}`}>Nombre</Label>
                <Input
                  id={`var-name-${index}`}
                  value={variable.name}
                  maxLength={50}
                  placeholder="campania"
                  autoComplete="off"
                  onChange={(event) => update(index, { name: event.target.value.replace(/\s/g, "") })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5">
                  <Label htmlFor={`var-label-${index}`}>Etiqueta (opcional)</Label>
                  <HelpHint label="¿Qué es la etiqueta?">
                    Un nombre legible para mostrar esta variable en el análisis, en los filtros y en las respuestas
                    individuales (por ejemplo, «Campaña» en lugar de «campania»). Si la dejas vacía se usa el nombre. El
                    CSV usa siempre el nombre.
                  </HelpHint>
                </div>
                <Input
                  id={`var-label-${index}`}
                  value={variable.label}
                  maxLength={250}
                  placeholder="Campaña"
                  autoComplete="off"
                  onChange={(event) => update(index, { label: event.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5">
                  <Label htmlFor={`var-value-${index}`}>Valor (opcional)</Label>
                  <HelpHint label="¿Qué es el valor?">
                    Lo que viaja en el link de este recopilador. Si escribes «mail1» en la variable «campania», el link
                    queda …?campania=mail1 y cada respuesta que llegue por él se guarda con «mail1». Si lo dejas vacío,
                    el link no incluye la variable y puedes agregarla a mano.
                  </HelpHint>
                </div>
                <Input
                  id={`var-value-${index}`}
                  value={variable.value}
                  maxLength={250}
                  placeholder="mail1"
                  autoComplete="off"
                  onChange={(event) => update(index, { value: event.target.value })}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-destructive hover:text-destructive"
                aria-label="Quitar variable"
                onClick={() => void removeRow(index)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setVariables((current) => [...current, { name: "", label: "", value: "" }])}
            >
              <Plus className="size-4" /> Agregar variable
            </Button>
            <Button onClick={save} disabled={isPending}>
              {isPending ? "Guardando..." : "Guardar variables"}
            </Button>
          </div>
        </CardContent>
      </Card>
      {dialog}
    </>
  );
}
