"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { cn, plural } from "@/lib/utils";
import { CategoryCard, ItemCard, ItemGridSkeleton } from "./cards";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import type { CategoryDTO, FacetDTO, ItemCardDTO, Paginated } from "@/types/dto";

type Params = { q: string; sort: string; filters: Record<string, string[]> };

export function ItemGallery({
  basePath,
  scope,
  categories,
  activeCategory,
  facets,
  params,
  initial,
}: {
  basePath: string;
  scope: { module: string; submodule?: string };
  categories: CategoryDTO[];
  activeCategory: string | null;
  facets: FacetDTO[];
  params: Params;
  initial: Paginated<ItemCardDTO>;
}) {
  const router = useRouter();
  const [navPending, startNav] = useTransition();
  const [items, setItems] = useState(initial.items);
  const [page, setPage] = useState(initial.page);
  // Reset accumulated pages whenever the server sends a fresh first page (new query).
  const [prevInitial, setPrevInitial] = useState(initial);
  if (prevInitial !== initial) {
    setPrevInitial(initial);
    setItems(initial.items);
    setPage(initial.page);
  }
  const [loadingMore, setLoadingMore] = useState(false);
  const [q, setQ] = useState(params.q);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string[]>>(params.filters);
  const sentinel = useRef<HTMLDivElement>(null);
  const hasMore = page < initial.pages;

  const buildUrl = useCallback(
    (over: Partial<Params & { category: string | null }>) => {
      const sp = new URLSearchParams();
      const next = { q: params.q, sort: params.sort, filters: params.filters, category: activeCategory, ...over };
      if (next.q) sp.set("q", next.q);
      if (next.sort && next.sort !== "featured") sp.set("sort", next.sort);
      if (next.category) sp.set("category", next.category);
      for (const [k, vals] of Object.entries(next.filters ?? {})) if (vals.length) sp.set(`f_${k}`, vals.join(","));
      const s = sp.toString();
      return `${basePath}${s ? `?${s}` : ""}`;
    },
    [basePath, params, activeCategory],
  );

  const navigate = useCallback((over: Partial<Params & { category: string | null }>) => startNav(() => router.replace(buildUrl(over), { scroll: false })), [router, buildUrl]);

  // Debounced search → URL (keeps state on back/forward and across reloads).
  useEffect(() => {
    if (q === params.q) return;
    const t = setTimeout(() => navigate({ q }), 350);
    return () => clearTimeout(t);
  }, [q, params.q, navigate]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const sp = new URLSearchParams({ module: scope.module, page: String(page + 1) });
      if (scope.submodule) sp.set("submodule", scope.submodule);
      if (params.q) sp.set("q", params.q);
      if (params.sort) sp.set("sort", params.sort);
      if (activeCategory) sp.set("category", activeCategory);
      for (const [k, v] of Object.entries(params.filters)) if (v.length) sp.set(`f_${k}`, v.join(","));
      const res = await fetch(`/api/items?${sp}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as Paginated<ItemCardDTO>;
      setItems((prev) => [...prev, ...data.items.filter((d) => !prev.some((p) => p._id === d._id))]);
      setPage(data.page);
    } catch {
      /* the button remains for retry */
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore, scope, page, params, activeCategory]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && loadMore(), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loadMore]);

  const activeFilterCount = Object.values(params.filters).reduce((n, v) => n + v.length, 0);
  const anyNarrowing = !!params.q || activeFilterCount > 0 || !!activeCategory;

  return (
    <div className="container-app">
      {/* Category chips */}
      {categories.length > 0 && (
        <div className="scrollbar-none -mx-[var(--gutter)] mb-4 overflow-x-auto px-[var(--gutter)]">
          <div className="flex w-max gap-2 pb-1">
            <Chip active={!activeCategory} onClick={() => navigate({ category: null })}>
              All
            </Chip>
            {categories.map((c) => (
              <Chip key={c._id} active={activeCategory === c.slug} onClick={() => navigate({ category: activeCategory === c.slug ? null : c.slug })}>
                {c.name}
                {!!c.itemCount && <span className="ml-1.5 text-[0.7rem] opacity-60">{c.itemCount}</span>}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="sticky top-[calc(var(--safe-top)+76px)] z-30 -mx-[var(--gutter)] mb-5 flex items-center gap-2 border-b border-rule bg-bg px-[var(--gutter)] py-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search in this collection"
            aria-label="Search in this collection"
            className="h-11 w-full rounded-md border-[1.5px] border-[rgba(31,59,51,0.32)] bg-white pl-9 pr-3 text-sm placeholder:text-[#7a8680] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent"
          />
        </div>
        {facets.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setDraft(params.filters);
              setFiltersOpen(true);
            }}
            className={cn("relative flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm transition-[background-color,color,border-color] duration-200 ease-[ease]", activeFilterCount ? "border-primary bg-primary text-on-primary" : "border-rule bg-transparent text-ink hover:border-ink-muted")}
          >
            <SlidersHorizontal className="size-4" aria-hidden />
            <span className="hidden sm:inline">Filters</span>
            {activeFilterCount > 0 && <span className="text-xs">({activeFilterCount})</span>}
          </button>
        )}
      </div>

      {/* Active filters */}
      {activeFilterCount > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {Object.entries(params.filters).flatMap(([k, vals]) =>
            vals.map((v) => (
              <button
                key={`${k}:${v}`}
                onClick={() => navigate({ filters: { ...params.filters, [k]: params.filters[k].filter((x) => x !== v) } })}
                className="inline-flex min-h-11 items-center gap-1 rounded-full border border-rule bg-transparent px-4 text-xs transition-[background-color,color,border-color] duration-200 ease-[ease] hover:border-ink-muted"
              >
                <span className="text-ink-muted">{facets.find((f) => f.key === k)?.label ?? k}:</span> {v}
                <X className="size-3" aria-label="Remove" />
              </button>
            )),
          )}
          <button onClick={() => navigate({ filters: {} })} className="text-xs font-medium text-ink-muted underline underline-offset-4">
            Clear all
          </button>
        </div>
      )}

      {categories.length > 0 && !anyNarrowing && (
        <section className="mb-10">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-[1.35rem] sm:text-[1.6rem]">Varieties</h2>
            <span className="text-xs text-ink-muted">{categories.length}</span>
          </div>
          <div className="gv-fade-in grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 2xl:grid-cols-5">
            {categories.map((c, i) => (
              <CategoryCard key={c._id} category={c} index={i} onOpen={() => { navigate({ category: c.slug }); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
            ))}
          </div>
          {items.length > 0 && <h2 className="mt-10 text-[1.35rem] sm:text-[1.6rem]">All designs</h2>}
        </section>
      )}

      <p className="mb-4 text-xs text-ink-muted" aria-live="polite">
        {navPending ? "Updating…" : plural(initial.total, "item")}
      </p>

      <div className={cn("transition-opacity duration-200", navPending && "opacity-50")}>
        {items.length ? (
          <div key={`${activeCategory ?? ""}|${params.q}|${params.sort}|${JSON.stringify(params.filters)}`} className="gv-fade-in grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 2xl:grid-cols-5">
            {items.map((it, i) => (
              <ItemCard key={it._id} item={it} index={i} priority={i < 4} />
            ))}
          </div>
        ) : anyNarrowing ? (
          <EmptyState title="Nothing matches" description="Try a different search, category or filter." action={<Button variant="outline" onClick={() => { setQ(""); navigate({ q: "", filters: {}, category: null }); }}>Reset</Button>} />
        ) : (
          <EmptyState
            title="Items are being added"
            description={categories.length ? "The studio is photographing and cataloguing these categories. Items will appear here soon." : "The studio is cataloguing this collection. Please check back soon."}
          />
        )}
      </div>

      {hasMore && (
        <div ref={sentinel} className="mt-8 flex justify-center">
          {loadingMore ? (
            <div className="w-full">
              <ItemGridSkeleton count={4} />
            </div>
          ) : (
            <Button variant="outline" onClick={loadMore}>
              Load more
            </Button>
          )}
        </div>
      )}

      {/* Filters sheet */}
      <Dialog
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        title="Filters"
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDraft({})}>
              Clear
            </Button>
            <Button
              onClick={() => {
                setFiltersOpen(false);
                navigate({ filters: draft });
              }}
            >
              {navPending ? <Loader2 className="animate-spin" /> : null}
              Show results
            </Button>
          </>
        }
      >
        <div className="space-y-6">
          {facets.map((f) => (
            <fieldset key={f.key}>
              <legend className="mb-2.5 text-sm font-medium">{f.label}</legend>
              <div className="flex flex-wrap gap-2">
                {f.values.map((v) => {
                  const on = draft[f.key]?.includes(v.value) ?? false;
                  return (
                    <button
                      key={v.value}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        setDraft((d) => {
                          const cur = d[f.key] ?? [];
                          return { ...d, [f.key]: on ? cur.filter((x) => x !== v.value) : [...cur, v.value] };
                        })
                      }
                      className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm transition-[background-color,color,border-color] duration-200 ease-[ease]", on ? "border-primary bg-primary text-on-primary" : "border-rule bg-transparent text-ink hover:border-ink-muted")}
                    >
                      <AnimatePresence initial={false}>{on && <motion.span initial={{ width: 0, opacity: 0 }} animate={{ width: "auto", opacity: 1 }} exit={{ width: 0, opacity: 0 }}><Check className="size-3.5" /></motion.span>}</AnimatePresence>
                      {v.value}
                      <span className="text-xs opacity-60">{v.count}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
      </Dialog>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "relative inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm transition-[background-color,color,border-color] duration-200 ease-[ease]",
        active ? "border-primary bg-primary text-on-primary" : "border-rule bg-transparent text-ink hover:border-ink-muted",
      )}
    >
      {children}
    </button>
  );
}
