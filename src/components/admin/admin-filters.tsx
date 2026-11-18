"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search } from "lucide-react";
import { NativeSelect } from "@/components/ui/form-controls";

type Select = { name: string; label: string; options: { value: string; label: string }[] };

/** URL-driven search + select filters for admin list pages. */
export function AdminFilters({ selects = [], searchPlaceholder = "Search" }: { selects?: Select[]; searchPlaceholder?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [pending, start] = useTransition();

  const push = (key: string, value: string) => {
    const next = new URLSearchParams(sp.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    start(() => router.replace(`${pathname}?${next}`, { scroll: false }));
  };

  useEffect(() => {
    if (q === (sp.get("q") ?? "")) return;
    const t = setTimeout(() => push("q", q.trim()), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="mb-5 flex flex-col gap-2 sm:flex-row">
      <div className="relative flex-1">
        {pending ? <Loader2 className="absolute left-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-ink-muted" /> : <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} className="h-10 w-full rounded-md border border-rule bg-surface pl-9 pr-3 text-sm focus:border-primary focus:outline-none" />
      </div>
      {selects.map((s) => (
        <div key={s.name} className="sm:w-56">
          <NativeSelect aria-label={s.label} value={sp.get(s.name) ?? ""} onChange={(e) => push(s.name, e.target.value)} className="h-10 text-sm">
            <option value="">{s.label}</option>
            {s.options.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </NativeSelect>
        </div>
      ))}
    </div>
  );
}

export function Pager({ page, pages, total }: { page: number; pages: number; total: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const go = (p: number) => {
    const next = new URLSearchParams(sp.toString());
    next.set("page", String(p));
    router.push(`${pathname}?${next}`);
  };
  return (
    <div className="mt-5 flex items-center justify-between text-sm text-ink-muted">
      <span>{total.toLocaleString("en-IN")} total</span>
      {pages > 1 && (
        <div className="flex items-center gap-2">
          <button disabled={page <= 1} onClick={() => go(page - 1)} className="rounded-md border border-rule px-3 py-1.5 disabled:opacity-40">Previous</button>
          <span>{page} / {pages}</span>
          <button disabled={page >= pages} onClick={() => go(page + 1)} className="rounded-md border border-rule px-3 py-1.5 disabled:opacity-40">Next</button>
        </div>
      )}
    </div>
  );
}
