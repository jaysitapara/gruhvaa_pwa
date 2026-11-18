import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getModuleBySlug, listSubmodules } from "@/services/catalog";
import { AppBar } from "@/components/layout/app-bar";
import { MediaImage } from "@/components/media/media-image";
import { SubmoduleBrowser } from "./submodule-browser";
import { HeroContent, Parallax, WordsIn } from "@/components/motion/scroll-motion";
import { plural } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }): Promise<Metadata> {
  const mod = await getModuleBySlug((await params).module);
  return { title: mod?.name ?? "Library" };
}

export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params;
  const mod = await getModuleBySlug(slug);
  if (!mod) notFound();
  const subs = await listSubmodules(mod._id);

  return (
    <>
      <AppBar back="/" title={mod.name} crumbs={[{ label: "Home", href: "/" }, { label: mod.name }]} />
      <section className="container-app">
        <div
          className="relative overflow-hidden rounded-lg bg-primary text-bg"
        >
          {mod.cover && (
            <Parallax strength={0.3}>
              <MediaImage media={mod.cover} alt="" className="absolute inset-0" priority sizes="100vw" />
            </Parallax>
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-primary-deep/95 via-primary-deep/70 to-primary-deep/20" />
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
          <HeroContent className="relative px-5 py-8 sm:px-8 sm:py-12 lg:px-12 lg:py-16">
            <h1 className="text-[clamp(2rem,5vw,3.4rem)] text-bg">
              <WordsIn text={mod.name} delay={0.1} />
            </h1>
            {mod.description && <p className="mt-3 max-w-xl text-on-primary-muted">{mod.description}</p>}
            <p className="mt-5 text-sm text-on-primary-muted">
              {plural(mod.submoduleCount, "collection")}
              {mod.itemCount > 0 && ` · ${plural(mod.itemCount, "item")}`}
            </p>
          </HeroContent>
        </div>
      </section>
      <SubmoduleBrowser subs={subs} />
    </>
  );
}
