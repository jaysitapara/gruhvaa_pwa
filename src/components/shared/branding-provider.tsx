"use client";

import { createContext, useContext } from "react";
import type { ResolvedBranding } from "@/services/branding";

const BrandingContext = createContext<ResolvedBranding | null>(null);

export function BrandingProvider({ value, children }: { value: ResolvedBranding; children: React.ReactNode }) {
  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
}

export function useBranding() {
  const ctx = useContext(BrandingContext);
  if (!ctx) throw new Error("useBranding must be used within BrandingProvider");
  return ctx;
}
