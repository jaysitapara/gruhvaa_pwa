"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/shared/logo";
import { setNavDirection } from "@/lib/motion/nav-direction";
import { CollapsingTitle, WordsIn } from "@/components/motion/scroll-motion";

export type Crumb = { label: string; href?: string };

/**
 * Native-style top bar. Mobile: compact sticky bar with back button; title condenses on scroll.
 * Desktop: breadcrumb row. Pages render their own large title below.
 */
export function AppBar({ title, back, crumbs, actions, showLogo }: { title?: string; back?: string; crumbs?: Crumb[]; actions?: React.ReactNode; showLogo?: boolean }) {
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const goBack = () => {
    setNavDirection("back");
    if (window.history.length > 1 && document.referrer.startsWith(window.location.origin)) router.back();
    else if (back) router.push(back);
    else router.push("/");
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b border-rule pt-[var(--safe-top)] transition-[background-color,box-shadow] duration-300",
        scrolled ? "glass glass-strong rounded-none" : "bg-bg",
      )}
    >
      <div className="container-app flex h-14 items-center gap-2 lg:h-16">
        {back ? (
          <button type="button" onClick={goBack} className="-ml-2 flex size-10 items-center justify-center rounded-md text-primary hover:bg-primary/5" aria-label="Back">
            <ChevronLeft className="size-6" strokeWidth={1.6} />
          </button>
        ) : showLogo ? (
          <Link href="/" className="text-primary lg:hidden" aria-label="Home">
            <Logo size="sm" />
          </Link>
        ) : null}

        <div className="min-w-0 flex-1">
          {crumbs && crumbs.length > 0 && (
            <nav aria-label="Breadcrumb" className="hidden lg:block">
              <ol className="flex items-center gap-1.5 text-sm text-ink-muted">
                {crumbs.map((c, i) => (
                  <li key={i} className="flex min-w-0 items-center gap-1.5">
                    {i > 0 && <span aria-hidden className="text-ink-muted/50">/</span>}
                    {c.href ? (
                      <Link href={c.href} className="truncate hover:text-primary">
                        {c.label}
                      </Link>
                    ) : (
                      <span className="truncate text-primary" aria-current="page">
                        {c.label}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          )}
          {/* The logo already names the screen on Home — never show a second title next to it. */}
          {title && !showLogo && (
            <p className="truncate font-display text-lg lg:hidden" aria-hidden>
              {title}
            </p>
          )}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
    </header>
  );
}

export function PageTitle({ eyebrow, title, description, children, className }: { eyebrow?: React.ReactNode; title: string; description?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("container-app pb-6 pt-3 lg:pb-8 lg:pt-6", className)}>
      <CollapsingTitle>
        {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
        <h1 className="text-[clamp(1.9rem,4.4vw,3rem)]">
          <WordsIn text={title} />
        </h1>
        {description && <div className="lede mt-3">{description}</div>}
      </CollapsingTitle>
      {children}
    </div>
  );
}
