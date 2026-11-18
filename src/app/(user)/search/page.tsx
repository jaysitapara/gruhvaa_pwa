import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, ChevronRight, Layers, Search as SearchIcon } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { globalSearch, searchSuggestions } from "@/services/catalog";
import { AppBar } from "@/components/layout/app-bar";
import { ItemCard } from "@/components/user/cards";
import { EmptyState } from "@/components/ui/misc";
import { SearchBox } from "./search-box";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const user = await getCurrentUser();
  const term = q.trim();
  const [res, suggestions] = await Promise.all([term.length >= 2 ? globalSearch(term, user?.id ?? null) : null, term.length >= 2 ? null : searchSuggestions()]);

  return (
    <>
      <AppBar title="Search" crumbs={[{ label: "Home", href: "/" }, { label: "Search" }]} />
      <div className="container-app pt-2 lg:pt-6">
        <h1 className="sr-only">Search</h1>
        <SearchBox initial={term} />

        {!res ? (
          suggestions && (suggestions.libraries.length > 0 || suggestions.collections.length > 0) ? (
            <section className="mt-6">
              <h2 className="eyebrow mb-2">Suggestions</h2>
              <ul className="divide-y divide-rule border-y border-rule">
                {[
                  ...suggestions.libraries.map((l) => ({ key: `l-${l.slug}`, label: l.name, sub: "Library", icon: l.icon as string | null, href: `/m/${l.slug}` })),
                  ...suggestions.collections.map((c) => ({ key: `c-${c.module.slug}-${c.slug}`, label: c.name, sub: c.module.name, icon: null as string | null, href: `/m/${c.module.slug}/${c.slug}` })),
                ].map((sgt) => (
                  <li key={sgt.key}>
                    <Link href={sgt.href} className="pressable flex items-center gap-3 py-3 hover:text-accent-ink">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted/70 text-ink-muted">
                        <Layers className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{sgt.label}</span>
                        <span className="block truncate text-xs text-ink-muted">{sgt.sub}</span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-ink-muted" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <EmptyState className="mt-8" icon={<SearchIcon />} title="Search every library" description="Find materials, finishes, furniture, lighting, collections and item codes." />
          )
        ) : res.total === 0 ? (
          <EmptyState className="mt-8" title={`No results for “${term}”`} description="Check the spelling or try a broader term." />
        ) : (
          <div className="mt-8 space-y-10">
            {res.modules.length > 0 && (
              <section>
                <h2 className="eyebrow mb-3">Libraries</h2>
                <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {res.modules.map((m) => (
                    <li key={m._id}>
                      <Link href={`/m/${m.slug}`} className="flex items-center gap-3 rounded-md border border-rule bg-surface px-4 py-3 hover:border-primary/30">
                        <span className="min-w-0 flex-1 truncate">{m.name}</span>
                        <ArrowUpRight className="size-4 text-ink-muted" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {(res.submodules.length > 0 || res.categories.length > 0) && (
              <section>
                <h2 className="eyebrow mb-3">Collections & categories</h2>
                <ul className="divide-y divide-rule border-y border-rule">
                  {res.submodules.map((s) => (
                    <li key={s._id}>
                      <Link href={`/m/${s.module.slug}/${s.slug}`} className="flex items-center justify-between gap-4 py-3 hover:text-accent-ink">
                        <span>
                          <span className="block">{s.name}</span>
                          <span className="text-xs text-ink-muted">{s.module.name}</span>
                        </span>
                        <ArrowUpRight className="size-4 shrink-0 text-ink-muted" />
                      </Link>
                    </li>
                  ))}
                  {res.categories.map((c, i) => (
                    <li key={`${c.submodule.slug}-${c.slug}-${i}`}>
                      <Link href={`/m/${c.module.slug}/${c.submodule.slug}?category=${c.slug}`} className="flex items-center justify-between gap-4 py-3 hover:text-accent-ink">
                        <span>
                          <span className="block">{c.name}</span>
                          <span className="text-xs text-ink-muted">
                            {c.module.name} · {c.submodule.name}
                          </span>
                        </span>
                        <ArrowUpRight className="size-4 shrink-0 text-ink-muted" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {res.items.length > 0 && (
              <section>
                <h2 className="eyebrow mb-3">Items</h2>
                <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 2xl:grid-cols-5">
                  {res.items.map((it, i) => (
                    <ItemCard key={it._id} item={it} index={i} />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </>
  );
}
