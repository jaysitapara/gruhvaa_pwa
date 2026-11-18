"use client";

import { useEffect } from "react";

/**
 * Moves the specular highlight on any `.glass` surface toward the finger / cursor,
 * like light catching iOS 26 Liquid Glass. One passive listener for the whole app.
 */
export function GlassPointer() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let last: HTMLElement | null = null;
    const onMove = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.(".glass") as HTMLElement | null;
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (last && last !== el) {
          last.style.removeProperty("--gx");
          last.style.removeProperty("--gy");
        }
        last = el;
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--gx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
        el.style.setProperty("--gy", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
