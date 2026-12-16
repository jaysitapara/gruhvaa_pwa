import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getModuleBySlug, listSubmodules, roomTypeCounts } from "@/services/catalog";
import { AppBar } from "@/components/layout/app-bar";
import { MediaImage } from "@/components/media/media-image";
import { SubmoduleBrowser } from "./submodule-browser";
import { plural } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }): Promise<Metadata> {
  const mod = await getModuleBySlug((await params).module);
  return { title: mod?.name ?? "Room" };
}

export default async function ModulePage({ params, searchParams }: { params: Promise<{ module: string }>; searchParams: Promise<{ all?: string }> }) {
  const [{ module: slug }, sp] = await Promise.all([params, searchParams]);
  const mod = await getModuleBySlug(slug);
  if (!mod) notFound();
  const counts = await roomTypeCounts(mod._id);
  // Show the room's common item types first; "Show all items" reveals every type.
  const showAll = sp.all === "1" || counts.common === 0;
  const subs = await listSubmodules(mod._id, undefined, { commonOnly: !showAll });

  return (
    <>
      <AppBar back="/" title={mod.name} crumbs={[{ label: "Rooms", href: "/" }, { label: mod.name }]} />
      <section className="container-app">
        <div className="relative overflow-hidden rounded-md bg-primary text-bg">
          {mod.cover && <MediaImage media={mod.cover} alt="" className="absolute inset-0" priority sizes="100vw" />}
          {mod.cover && <div className="absolute inset-0 bg-primary-deep/70" />}
          {!mod.cover && (
            <svg className="absolute -bottom-[30%] -left-[8%] h-[150%] w-auto text-bg/[0.07]" viewBox="0 0 200 200" fill="none" aria-hidden>
              <path d="M20 200 V95 A80 80 0 0 1 180 95 V200" stroke="currentColor" strokeWidth="1.5" />
              <path d="M45 200 V100 A55 55 0 0 1 155 100 V200" stroke="currentColor" strokeWidth="1.5" />
              <path d="M70 200 V105 A30 30 0 0 1 130 105 V200" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          )}
          {!mod.cover && (
            <svg className="absolute right-5 top-5 h-14 sm:right-8 sm:top-8 sm:h-20" viewBox="12 12 76 114" aria-hidden>
              <path d="M80 64 V50 A30 30 0 0 0 20 50 V122 H80 V84 H58" fill="none" stroke="var(--brand-bg)" strokeOpacity="0.9" strokeWidth="7" strokeLinecap="square" strokeLinejoin="miter" />
              <circle cx="50" cy="104" r="5.25" fill="var(--brand-accent)" />
            </svg>
          )}
          <div className="relative px-5 py-8 sm:px-8 sm:py-12 lg:px-12 lg:py-16">
            <h1 className="text-[clamp(2.6rem,5.2vw,4.4rem)] text-bg">{mod.name}</h1>
            {mod.description && <p className="mt-3 max-w-xl text-on-primary-muted">{mod.description}</p>}
            <p className="mt-5 text-sm text-on-primary-muted">
              {plural(counts.all, "item type")}
              {mod.itemCount > 0 && ` · ${plural(mod.itemCount, "design")}`}
            </p>
          </div>
        </div>
      </section>
      <SubmoduleBrowser
        subs={subs}
        heading={showAll ? "All items" : "Common items"}
        toggle={
          counts.all > counts.common && counts.common > 0 ? (
            <Link href={showAll ? `/m/${mod.slug}` : `/m/${mod.slug}?all=1`} scroll={false} className="inline-flex min-h-10 items-center rounded-full border border-rule bg-surface px-4 text-sm font-medium hover:border-ink-muted">
              {showAll ? `Show common items (${counts.common})` : `Show all items (${counts.all})`}
            </Link>
          ) : null
        }
      />
    </>
  );
}
