"use client";

import { useEffect, useLayoutEffect } from "react";
import { usePathname } from "next/navigation";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Every screen opens at the top — including Back/Forward and cached screens.
 * (Filtering/searching within a screen changes only the query string, so it keeps its position.)
 */
export function ScrollToTop() {
  const pathname = usePathname();

  useEffect(() => {
    // Stop the browser from restoring old scroll positions on Back/Forward.
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
  }, []);

  useIsoLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  return null;
}
