"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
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

  const goBack = () => {
    setNavDirection("back");
    if (window.history.length > 1 && document.referrer.startsWith(window.location.origin)) router.back();
    else if (back) router.push(back);
    else router.push("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-bg pt-[var(--safe-top)]">
      <div className="container-app flex min-h-[76px] items-center gap-2">
        {back ? (
          <button type="button" onClick={goBack} className="-ml-2 flex size-10 items-center justify-center rounded-md text-ink hover:bg-primary/5" aria-label="Back">
            <ChevronLeft className="size-6" strokeWidth={1.6} />
          </button>
        ) : showLogo ? (
          <Link href="/" className="text-ink lg:hidden" aria-label="Home">
            <Logo size="md" />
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
                      <Link href={c.href} className="truncate hover:text-ink">
                        {c.label}
                      </Link>
                    ) : (
                      <span className="truncate text-ink" aria-current="page">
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
        <h1 className="text-[clamp(2.6rem,5.2vw,4.4rem)]">
          <WordsIn text={title} />
        </h1>
        {description && <div className="lede mt-3">{description}</div>}
      </CollapsingTitle>
      {children}
    </div>
  );
}
