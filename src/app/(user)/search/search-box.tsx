"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";

export function SearchBox({ initial }: { initial: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const [pending, start] = useTransition();
  // When a suggestion is tapped the URL changes — show that term in the box.
  const [prevInitial, setPrevInitial] = useState(initial);
  if (prevInitial !== initial) {
    setPrevInitial(initial);
    setQ(initial);
  }
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (q.trim() === initial) return;
    const t = setTimeout(() => start(() => router.replace(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : "/search", { scroll: false })), 300);
    return () => clearTimeout(t);
  }, [q, initial, router]);

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" aria-hidden />
      <input
        ref={ref}
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search materials, codes, collections…"
        aria-label="Search"
        enterKeyHint="search"
        className="h-14 w-full rounded-md border border-rule bg-surface pl-12 pr-12 text-base placeholder:text-ink-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-accent/25"
      />
      <span className="absolute right-3 top-1/2 -translate-y-1/2">
        {pending ? (
          <Loader2 className="size-5 animate-spin text-ink-muted" />
        ) : q ? (
          <button type="button" onClick={() => setQ("")} className="rounded p-1 text-ink-muted hover:text-primary" aria-label="Clear search">
            <X className="size-5" />
          </button>
        ) : null}
      </span>
    </div>
  );
}
