"use client";

import Link from "next/link";
import { createContext, useContext } from "react";
import { Lock } from "lucide-react";
import {
  FEATURE_LABELS,
  PLAN_NAMES,
  PLAN_LIMITS,
  minPlanFor,
  type FeatureId,
  type PlanId,
  type PlanLimits,
} from "@/lib/plans";

const PlanContext = createContext<PlanId>("enterprise");

/** Plan de la cuenta para los componentes de cliente (lo carga el layout del panel). */
export function PlanProvider({ plan, children }: { plan: PlanId; children: React.ReactNode }) {
  return <PlanContext.Provider value={plan}>{children}</PlanContext.Provider>;
}

export function usePlan(): { plan: PlanId; limits: PlanLimits; has: (feature: FeatureId) => boolean } {
  const plan = useContext(PlanContext);
  const limits = PLAN_LIMITS[plan];
  return { plan, limits, has: (feature) => limits.features[feature] };
}

/** Texto corto «Disponible en Pro» de una función. */
export function availableIn(feature: FeatureId): string {
  return `Disponible en ${PLAN_NAMES[minPlanFor(feature)]}`;
}

/** Candado chico para poner junto a un control bloqueado. */
export function LockChip({ feature }: { feature: FeatureId }) {
  return (
    <Link
      href="/precios"
      className="inline-flex items-center gap-1 rounded-full border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
      title={`${FEATURE_LABELS[feature]}: ${availableIn(feature).toLowerCase()}`}
    >
      <Lock className="size-3" aria-hidden />
      {PLAN_NAMES[minPlanFor(feature)]}
    </Link>
  );
}

/** Aviso a ancho completo para una sección o pantalla que el plan no incluye. */
export function LockNotice({ feature, children }: { feature: FeatureId; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed bg-muted/30 px-4 py-3 text-sm">
      <Lock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <p className="min-w-0 flex-1 text-muted-foreground">
        <span className="font-medium text-foreground">{FEATURE_LABELS[feature]}.</span>{" "}
        {children ?? `${availableIn(feature)}.`}
      </p>
      <Link href="/precios" className="shrink-0 text-sm font-medium underline underline-offset-4">
        Ver planes
      </Link>
    </div>
  );
}
