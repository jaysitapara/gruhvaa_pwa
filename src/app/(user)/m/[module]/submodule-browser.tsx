"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { SubmoduleCard } from "@/components/user/cards";
import { EmptyState } from "@/components/ui/misc";
import type { SubmoduleCardDTO } from "@/types/dto";

export function SubmoduleBrowser({ subs, heading = "Item types", toggle }: { subs: SubmoduleCardDTO[]; heading?: string; toggle?: React.ReactNode }) {
  const [q, setQ] = useState("");
  const dq = useDeferredValue(q.trim().toLowerCase());
  const shown = useMemo(() => (dq ? subs.filter((s) => s.name.toLowerCase().includes(dq) || s.description.toLowerCase().includes(dq)) : subs), [dq, subs]);

  return (
    <section className="container-app mt-8">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-[1.45rem] sm:text-[1.7rem]">{heading}</h2>
          {toggle}
        </div>
        {subs.length > 6 && (
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filter item types"
              aria-label="Filter item types"
              className="h-11 w-full rounded-md border-[1.5px] border-[rgba(31,59,51,0.32)] bg-white pl-9 pr-9 text-sm placeholder:text-[#7a8680] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent"
            />
            {q && (
              <button onClick={() => setQ("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-muted" aria-label="Clear">
                <X className="size-4" />
              </button>
            )}
          </div>
        )}
      </div>
      {shown.length ? (
        <div key={dq} className="gv-fade-in grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 2xl:grid-cols-5">
          {shown.map((s, i) => (
            <SubmoduleCard key={s._id} sub={s} index={i} />
          ))}
        </div>
      ) : (
        <EmptyState title={subs.length ? "No matching item types" : "No item types yet"} description={subs.length ? "Try a different search." : "Item types will appear here once published."} />
      )}
    </section>
  );
}
