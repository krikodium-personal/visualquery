"use client";

import { PlansButton } from "@/components/account/PlansModal";

/** «Planes» header link: opens the plans modal. */
export function PlansLink() {
  return (
    <PlansButton className="text-sm text-muted-foreground hover:text-foreground">Planes</PlansButton>
  );
}
