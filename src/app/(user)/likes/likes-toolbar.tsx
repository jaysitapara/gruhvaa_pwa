"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

export function LikesToolbar({ modules, activeModule, q }: { modules: { _id: string; name: string; count: number }[]; activeModule: string; q: string }) {
  const router = useRouter();
  const [term, setTerm] = useState(q);
  const [, start] = useTransition();

  const go = (mod: string, query: string) => {
    const sp = new URLSearchParams();
    if (mod) sp.set("module", mod);
    if (query) sp.set("q", query);
    start(() => router.replace(`/likes${sp.size ? `?${sp}` : ""}`, { scroll: false }));
  };

  useEffect(() => {
    if (term === q) return;
    const t = setTimeout(() => go(activeModule, term.trim()), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term]);

  return (
    <div className="space-y-3">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
        <input
          type="search"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Search saved items"
          aria-label="Search saved items"
          className="h-11 w-full rounded-md border-[1.5px] border-[rgba(31,59,51,0.32)] bg-white pl-9 pr-3 text-sm placeholder:text-[#7a8680] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent"
        />
      </div>
      {modules.length > 1 && (
        <div className="scrollbar-none -mx-[var(--gutter)] overflow-x-auto px-[var(--gutter)]">
          <div className="flex w-max gap-2">
            {[{ _id: "", name: "All", count: modules.reduce((n, m) => n + m.count, 0) }, ...modules].map((m) => (
              <button
                key={m._id || "all"}
                onClick={() => go(m._id, term.trim())}
                aria-pressed={activeModule === m._id}
                className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm transition-[background-color,color,border-color] duration-200 ease-[ease]", activeModule === m._id ? "border-primary bg-primary text-on-primary" : "border-rule bg-transparent text-ink hover:border-ink-muted")}
              >
                {m.name}
                <span className="text-xs opacity-60">{m.count}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
