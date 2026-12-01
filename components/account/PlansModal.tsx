"use client";

import { createContext, useContext, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PricingPlans } from "@/components/pricing/PricingPlans";
import type { Content } from "@/components/marketing/content";
import { usePlan } from "@/components/account/PlanProvider";

const PlansModalContext = createContext<() => void>(() => {});

/** Opens the plans modal from anywhere inside the dashboard. */
export function usePlansModal() {
  return useContext(PlansModalContext);
}

export function PlansModalProvider({ t, children }: { t: Content["pricing"]; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const { plan } = usePlan();
  return (
    <PlansModalContext.Provider value={() => setOpen(true)}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-6xl">
          <DialogHeader>
            <DialogTitle className="text-xl">{t.title}</DialogTitle>
            <DialogDescription>{t.intro}</DialogDescription>
          </DialogHeader>
          <PricingPlans loggedIn t={t} currentPlan={plan} />
        </DialogContent>
      </Dialog>
    </PlansModalContext.Provider>
  );
}

/** Link-styled button that opens the plans modal. */
export function PlansButton({ className, children }: { className?: string; children: React.ReactNode }) {
  const open = usePlansModal();
  return (
    <button type="button" onClick={open} className={className}>
      {children}
    </button>
  );
}
