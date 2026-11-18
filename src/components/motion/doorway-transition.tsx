"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArchMark } from "@/components/shared/logo";
import { installNavDirectionTracking, setNavDirection } from "@/lib/motion/nav-direction";

/**
 * "Walking through a doorway" — the Gruhvaa website's page loader, adapted for the app.
 * Runs for links marked data-transition="arch" (entering a library, signing in) and for
 * programmatic calls via `doorwayNavigate(href)`.
 */
type Phase = "idle" | "cover" | "hold" | "reveal";

const COVER_MS = 350;
const REVEAL_MS = 350;
const MIN_HOLD_MS = 160;
const SAFETY_MS = 8000;
const EVENT = "gruhvaa:doorway";
/** All redirections use the screen fade; set false to bring back the green doorway arch. */
const FADE_ONLY = true;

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
      // Fade-only navigation: skip the arch overlay.
      if (FADE_ONLY || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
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

  // Intercept clicks on links marked data-transition="arch".
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[data-transition='arch']") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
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
