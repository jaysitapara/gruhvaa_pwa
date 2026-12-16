"use client";

import { useEffect, useState } from "react";
import { useBranding } from "@/components/shared/branding-provider";

const KEY = "gv-splash";
/** Total time from first paint until the arch starts lifting (ms). */
const HOLD_MS = 3200; // lamp is lit at 3.0s (2.4s + 0.6s)
const LEAVE_MS = 280; // reveal fade: 280ms ease
/** Minimum time after the app becomes interactive before the splash leaves. */
const SETTLE_MS = 1100;

/**
 * Animated launch screen. Pure CSS animations (see globals.css → .gv-splash) so it starts
 * on the very first paint — before JavaScript loads — with nothing undrawn showing.
 * React only removes it afterwards. Shown once per session, never in /admin.
 */
export function SplashScreen() {
  const b = useBranding();
  const [phase, setPhase] = useState<"show" | "leave" | "gone">("show");

  useEffect(() => {
    if (document.documentElement.dataset.splash !== "show") {
      setPhase("gone");
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Count from when the splash was first painted, so slow hydration doesn't add waiting
    // but the CSS animation always gets to finish.
    const startedAt = Number(document.documentElement.dataset.splashAt) || Date.now();
    // The screen underneath plays its entrance (cards rising/zooming in) once the app is
    // interactive. Always give it time to finish *behind* the splash, so what's revealed
    // is a settled, still screen — never cards mid-zoom.
    const wait = Math.max(reduce ? 0 : SETTLE_MS, (reduce ? 400 : HOLD_MS) - (Date.now() - startedAt));
    const t1 = setTimeout(() => setPhase("leave"), wait);
    const t2 = setTimeout(() => {
      setPhase("gone");
      document.documentElement.dataset.splash = "done";
    }, wait + LEAVE_MS);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (phase === "gone") return null;

  return (
    <div className="gv-splash" data-phase={phase} aria-hidden="true">
      <svg className="gv-splash__mark" viewBox="0 50 200 200" width="200" height="200" fill="none">
        <line className="gv-splash__ground" x1="100" y1="245" x2="10" y2="245" pathLength={1} />
        <line className="gv-splash__ground" x1="100" y1="245" x2="190" y2="245" pathLength={1} />
        {/* Logo mark ×1.5 (viewBox 12 12 76 114 → here); butt caps, ends extended by half the stroke = square caps once drawn */}
        <path className="gv-splash__door" d="M145 158.25 V132 A45 45 0 0 0 55 132 V240 H145 V183 H106.75" pathLength={1} />
        <circle className="gv-splash__ring" cx="100" cy="213" r="10.1" />
        <circle className="gv-splash__lamp" cx="100" cy="213" r="7.875" />
      </svg>
      <div className="gv-splash__text">
        <p className="gv-splash__name">{b.brandName}</p>
        {b.tagline && <p className="gv-splash__tag">{b.tagline}</p>}
      </div>
    </div>
  );
}

/**
 * Runs in <head> before first paint. Shows the splash once per session (never in /admin),
 * so the app screen is never visible before the launch animation.
 */
export const SPLASH_BOOT_SCRIPT = `(function(){var d=document.documentElement;try{if(location.pathname.indexOf("/admin")===0||sessionStorage.getItem("${KEY}")==="1"){d.dataset.splash="done"}else{sessionStorage.setItem("${KEY}","1");d.dataset.splash="show";d.dataset.splashAt=String(Date.now())}}catch(e){d.dataset.splash="done"}})();`;
