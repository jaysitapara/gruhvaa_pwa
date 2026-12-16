import type { Metadata } from "next";
import Link from "next/link";
import { Download, Heart } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { groupedLikes } from "@/services/likes";
import { AppBar, PageTitle } from "@/components/layout/app-bar";
import { ItemCard } from "@/components/user/cards";
import { EmptyState } from "@/components/ui/misc";
import { buttonVariants } from "@/components/ui/button";
import { LikesToolbar } from "./likes-toolbar";
import { cn, plural } from "@/lib/utils";

export const metadata: Metadata = { title: "My Likes" };

export default async function LikesPage({ searchParams }: { searchParams: Promise<{ module?: string; q?: string }> }) {
  const sp = await searchParams;
  const user = (await getCurrentUser())!;
  const data = await groupedLikes(user.id, { module: sp.module, q: sp.q?.slice(0, 80) });
  const pdfHref = `/api/likes/pdf${sp.module ? `?module=${sp.module}` : ""}`;

  return (
    <>
      <AppBar
        title="My Likes"
        crumbs={[{ label: "Home", href: "/" }, { label: "My Likes" }]}
        actions={
          data.total > 0 ? (
            <a href={pdfHref} className={cn(buttonVariants({ variant: "outline", size: "sm" }))} target="_blank" rel="noopener">
              <Download /> <span className="hidden sm:inline">Selection PDF</span>
            </a>
          ) : null
        }
      />
      <PageTitle eyebrow="Your selection" title="My Likes" description={data.total ? `${plural(data.total, "saved item")} across ${plural(data.modules.length, "library", "libraries")}.` : undefined} />
      <div className="container-app">
        {data.total === 0 ? (
          <EmptyState
            icon={<Heart />}
            title="Nothing saved yet"
            description="Tap the heart on any material, finish or design to build your selection. Your likes are saved to your account across devices."
            action={
              <Link href="/" className={buttonVariants()}>
                Start exploring
              </Link>
            }
          />
        ) : (
          <>
            <LikesToolbar modules={data.modules} activeModule={sp.module ?? ""} q={sp.q ?? ""} />
            {data.groups.length === 0 ? (
              <EmptyState className="mt-6" title="No matches" description="No saved items match your search." />
            ) : (
              <div key={`${sp.module ?? ""}|${sp.q ?? ""}`} className="gv-fade-in mt-6 space-y-12">
                {data.groups.map((g) => (
                  <section key={g.module._id}>
                    <div className="mb-4 flex items-baseline justify-between gap-4 border-b border-rule pb-3">
                      <h2 className="text-[1.5rem] sm:text-[1.8rem]">
                        <Link href={`/m/${g.module.slug}`} className="hover:text-accent-ink">
                          {g.module.name}
                        </Link>
                      </h2>
                      <span className="text-sm text-ink-muted">{plural(g.total, "item")}</span>
                    </div>
                    <div className="space-y-8">
                      {g.submodules.map((s) => (
                        <div key={s._id}>
                          <h3 className="mb-3 font-sans text-sm font-medium uppercase tracking-[0.12em] text-ink-muted">
                            <Link href={`/m/${g.module.slug}/${s.slug}`} className="hover:text-ink">
                              {s.name}
                            </Link>
                          </h3>
                          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 2xl:grid-cols-5">
                            {s.items.map((it, i) => (
                              <ItemCard key={it._id} item={{ ...it, liked: true }} index={i} />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
