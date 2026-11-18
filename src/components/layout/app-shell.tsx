"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { setNavDirection } from "@/lib/motion/nav-direction";
import { Heart, Home, Search, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/shared/logo";
import { useLikes } from "@/components/user/likes-provider";
import { useBranding } from "@/components/shared/branding-provider";

type NavModule = { name: string; slug: string; icon: string };

const TABS = [
  { href: "/", label: "Home", icon: Home, match: (p: string) => p === "/" || p.startsWith("/m/") || p.startsWith("/item/") },
  { href: "/search", label: "Search", icon: Search, match: (p: string) => p.startsWith("/search") },
  { href: "/likes", label: "My Likes", icon: Heart, match: (p: string) => p.startsWith("/likes") },
  { href: "/profile", label: "Profile", icon: UserRound, match: (p: string) => p.startsWith("/profile") },
];

export function AppShell({ user, modules, children }: { user: { name: string }; modules: NavModule[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const { count } = useLikes();
  const b = useBranding();
  const swipe = useEdgeSwipeBack(pathname);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      {/* ── Desktop / large-tablet sidebar ── */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-rule bg-bg lg:flex">
        <div className="px-6 pb-6 pt-7">
          <Link href="/" aria-label={`${b.appName}, home`} className="text-primary">
            <Logo size="md" showTag />
          </Link>
        </div>
        <nav aria-label="Main" className="px-3" data-nav="tab">
          <ul className="space-y-0.5">
            {TABS.map((t) => {
              const active = t.match(pathname);
              return (
                <li key={t.href}>
                  <Link
                    href={t.href}
                    className={cn("relative flex items-center gap-3 rounded-md px-3 py-2.5 text-[0.95rem] transition-colors", active ? "text-primary" : "text-ink-muted hover:bg-primary/[0.04] hover:text-primary")}
                    aria-current={active ? "page" : undefined}
                  >
                    {active && <motion.span layoutId="side-active" className="absolute inset-0 rounded-md bg-primary/[0.07]" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                    <t.icon className="relative size-[18px]" strokeWidth={1.7} aria-hidden />
                    <span className="relative">{t.label}</span>
                    {t.href === "/likes" && count > 0 && <span className="relative ml-auto rounded-sm bg-accent/15 px-1.5 text-xs font-medium text-accent-ink">{count}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {modules.length > 0 && (
          <div className="mt-7 min-h-0 flex-1 overflow-y-auto px-3 pb-4">
            <p className="eyebrow px-3 pb-2">Libraries</p>
            <ul className="space-y-0.5">
              {modules.map((m) => {
                const active = pathname.startsWith(`/m/${m.slug}`);
                return (
                  <li key={m.slug}>
                    <Link
                      href={`/m/${m.slug}`}
                      className={cn("flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors", active ? "bg-primary text-on-primary" : "text-primary/80 hover:bg-primary/[0.04] hover:text-primary")}
                    >
                      <span className="truncate">{m.name}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <div className="mt-auto border-t border-rule px-6 py-4 text-xs text-ink-muted">
          Signed in as <span className="font-medium text-primary">{user.name}</span>
        </div>
      </aside>

      {/* ── Content ── */}
      <div className="relative min-w-0 overflow-x-clip pb-safe-nav lg:pb-10" onTouchStart={swipe.onTouchStart} onTouchMove={swipe.onTouchMove} onTouchEnd={swipe.onTouchEnd} onTouchCancel={swipe.onTouchEnd}>
        <motion.div style={{ x: swipe.x }}>{children}</motion.div>
        {/* shadow cast by the screen being swiped away, like iOS */}
        <motion.div aria-hidden className="pointer-events-none fixed inset-y-0 left-0 z-30 w-3 bg-gradient-to-l from-primary-deep/15 to-transparent lg:hidden" style={{ x: swipe.shadowX, opacity: swipe.shadowOpacity }} />
      </div>

      {/* ── Mobile / tablet: floating Liquid Glass tab bar (iOS 26 style) ── */}
      <GlassTabBar pathname={pathname} count={count} />
    </div>
  );
}

/** True when the touch started inside something that scrolls sideways (rails, chips, galleries). */
function inHorizontalScroller(el: Element | null) {
  for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) {
    if (n instanceof HTMLElement) {
      if (n.dataset.noSwipe !== undefined) return true;
      if (n.matches("input, textarea, select, [contenteditable='true'], [role='slider']")) return true;
      const ox = getComputedStyle(n).overflowX;
      if ((ox === "auto" || ox === "scroll") && n.scrollWidth > n.clientWidth + 2) return true;
    }
  }
  return false;
}

/**
 * iOS-style interactive pop: swipe left → right anywhere on the screen to go back.
 * Ignored on the home screen, inside sideways-scrolling areas, and for mostly vertical drags.
 */
function useEdgeSwipeBack(pathname: string) {
  const router = useRouter();
  const x = useMotionValue(0);
  const shadowX = useTransform(x, (v) => v - 12);
  const shadowOpacity = useTransform(x, [0, 40, 400], [0, 1, 0.3]);
  const start = useRef<{ x: number; y: number; t: number; active: boolean; decided: boolean } | null>(null);

  return {
    x,
    shadowX,
    shadowOpacity,
    onTouchStart(e: React.TouchEvent) {
      if (e.touches.length !== 1 || pathname === "/" || inHorizontalScroller(e.target as Element)) return;
      const t = e.touches[0];
      start.current = { x: t.clientX, y: t.clientY, t: Date.now(), active: false, decided: false };
    },
    onTouchMove(e: React.TouchEvent) {
      const s = start.current;
      if (!s) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (!s.decided) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        s.decided = true;
        // Must be a clearly horizontal, left-to-right drag.
        s.active = dx > 0 && Math.abs(dx) > Math.abs(dy) * 1.4;
        if (!s.active) {
          start.current = null;
          return;
        }
        s.x = t.clientX; // start following from here, without a jump
        s.t = Date.now();
      }
      x.set(Math.max(0, t.clientX - s.x));
    },
    onTouchEnd() {
      const s = start.current;
      start.current = null;
      if (!s?.active) return;
      const dx = x.get();
      const velocity = dx / Math.max(1, Date.now() - s.t);
      if (dx > window.innerWidth * 0.3 || (velocity > 0.5 && dx > 40)) {
        if ("vibrate" in navigator) navigator.vibrate?.(5);
        animate(x, window.innerWidth, { type: "tween", ease: [0.22, 1, 0.36, 1], duration: 0.2 }).then(() => {
          setNavDirection("back");
          if (window.history.length > 1) router.back();
          else router.push(pathname.split("/").slice(0, -1).join("/") || "/");
          requestAnimationFrame(() => x.set(0));
        });
      } else {
        animate(x, 0, { type: "spring", stiffness: 500, damping: 40 });
      }
    },
  };
}

/**
 * Floating glass tab bar. The selected-tab "droplet" glides between tabs with a
 * liquid stretch, and the whole bar condenses while you scroll down (expands on scroll up),
 * like iOS 26.
 */
function GlassTabBar({ pathname, count }: { pathname: string; count: number }) {
  return (
    <nav aria-label="Main" data-nav="tab" className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-[calc(var(--safe-bottom)+10px)] lg:hidden">
      <ul className="glass glass-strong pointer-events-auto relative grid w-full max-w-sm grid-cols-4 rounded-full p-1.5">
        {TABS.map((t) => {
          const active = t.match(pathname);
          return (
            <li key={t.href} className="relative">
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "glass-press relative z-10 flex h-[54px] flex-col items-center justify-center gap-0.5 rounded-full text-[0.66rem] font-semibold tracking-wide transition-colors duration-300",
                  active ? "text-primary" : "text-primary/70",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="glass-tab"
                    className="glass glass-clear absolute inset-0 -z-10 rounded-full"
                    // low damping → the droplet overshoots and "wobbles" into place like liquid
                    transition={{ type: "spring", stiffness: 380, damping: 24, mass: 0.9 }}
                    style={{ ["--glass-tint" as string]: "color-mix(in srgb, var(--brand-accent) 16%, transparent)" }}
                  />
                )}
                <span className="relative">
                  <t.icon className="size-[22px]" strokeWidth={2.3} fill={active && t.href === "/likes" ? "currentColor" : "none"} aria-hidden />
                  {t.href === "/likes" && count > 0 && (
                    <motion.span
                      key={count}
                      initial={{ scale: 0.4 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 600, damping: 14 }}
                      className="absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-accent px-1 text-center text-[0.6rem] leading-4 text-surface"
                    >
                      {count > 99 ? "99+" : count}
                    </motion.span>
                  )}
                </span>
                <span>{t.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
