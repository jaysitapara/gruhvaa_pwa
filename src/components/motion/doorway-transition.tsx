"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArchMark } from "@/components/shared/logo";
import { installNavDirectionTracking, setNavDirection } from "@/lib/motion/nav-direction";

/**
 * "Walking through a doorway" — the Gruhvaa website's page loader, adapted for the app.
 * Runs for every in-app link (opt out with data-transition="none") and for programmatic
 * calls via `doorwayNavigate(href)`. Back/forward navigation only fades (see template.tsx).
 */
type Phase = "idle" | "cover" | "hold" | "reveal";

const COVER_MS = 350;
const REVEAL_MS = 350;
const MIN_HOLD_MS = 120;
const SAFETY_MS = 6000;
const EVENT = "gruhvaa:doorway";

export function doorwayNavigate(href: string, opts?: { replace?: boolean }) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { href, replace: !!opts?.replace } }));
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

export function DoorwayTransition() {
  const router = useRouter();
  const pathname = usePathname();
  const [phase, setPhase] = useState<Phase>("idle");
  const pathRef = useRef(pathname);
  const busy = useRef(false);
  const pending = useRef<{ coveredAt: number } | null>(null);
  const timers = useRef<number[]>([]);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  useEffect(() => {
    installNavDirectionTracking();
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, []);

  const reveal = useCallback(async () => {
    if (!pending.current) return;
    pending.current = null;
    await nextFrame();
    await nextFrame();
    setPhase("reveal");
    later(() => {
      setPhase("idle");
      busy.current = false;
    }, REVEAL_MS);
  }, []);

  // Route changed behind the arch → lift it.
  useEffect(() => {
    if (pathname === pathRef.current) return;
    pathRef.current = pathname;
    if (!pending.current) return;
    const wait = Math.max(0, pending.current.coveredAt + MIN_HOLD_MS - Date.now());
    if (wait) later(() => void reveal(), wait);
    else void reveal();
  }, [pathname, reveal]);

  const start = useCallback(
    (href: string, replace = false) => {
      if (busy.current) return;
      // Reduced motion: no arch, only the 120ms screen fade.
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        if (replace) router.replace(href);
        else router.push(href);
        return;
      }
      busy.current = true;
      setNavDirection("arch");
      router.prefetch(href);
      setPhase("cover");
      if ("vibrate" in navigator) navigator.vibrate?.(6);
      later(() => {
        pending.current = { coveredAt: Date.now() };
        setPhase("hold");
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        const url = new URL(href, window.location.href);
        if (url.pathname === window.location.pathname && url.search === window.location.search) {
          router.refresh();
          later(() => void reveal(), 400);
        } else if (replace) router.replace(href, { scroll: false });
        else router.push(href, { scroll: false });
        later(() => void reveal(), SAFETY_MS);
      }, COVER_MS);
    },
    [router, reveal],
  );

  // Programmatic trigger.
  useEffect(() => {
    const onEvent = (e: Event) => {
      const { href, replace } = (e as CustomEvent<{ href: string; replace: boolean }>).detail;
      start(href, replace);
    };
    window.addEventListener(EVENT, onEvent);
    return () => window.removeEventListener(EVENT, onEvent);
  }, [start]);

  // Every in-app link navigation walks through the doorway (back/forward = fade only).
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download") || link.dataset.transition === "none") return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      if (/^\/(api|share|uploads|icons)\//.test(url.pathname) || /\.[a-z0-9]{2,5}$/i.test(url.pathname)) return;
      e.preventDefault();
      start(url.pathname + url.search + url.hash);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [start]);

  return (
    <div className="page-transition" data-phase={phase} aria-hidden="true">
      <div className="page-transition__panel">
        <div className="page-transition__mark">
          <ArchMark width={56} height={84} strokeWidth={6} color="var(--brand-bg)" />
        </div>
      </div>
    </div>
  );
}
