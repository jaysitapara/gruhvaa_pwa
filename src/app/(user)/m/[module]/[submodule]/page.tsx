import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getFacets, getModuleBySlug, getSubmoduleBySlug, listItems } from "@/services/catalog";
import { parseGalleryParams } from "@/lib/catalog-params";
import { AppBar, PageTitle } from "@/components/layout/app-bar";
import { ItemGallery } from "@/components/user/item-gallery";
import { plural } from "@/lib/utils";

type Props = { params: Promise<{ module: string; submodule: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const mod = await getModuleBySlug(p.module);
  const sub = mod ? await getSubmoduleBySlug(mod._id, p.submodule) : null;
  return { title: sub ? `${sub.name} · ${mod!.name}` : "Collection" };
}

export default async function SubmodulePage({ params, searchParams }: Props) {
  const [p, sp, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const mod = await getModuleBySlug(p.module);
  if (!mod) notFound();
  const sub = await getSubmoduleBySlug(mod._id, p.submodule);
  if (!sub) notFound();

  const gp = parseGalleryParams(sp);
  const category = gp.category ? sub.categories.find((c) => c.slug === gp.category) : undefined;
  const query = { moduleId: mod._id, submoduleId: sub._id, categoryId: category?._id ?? null, q: gp.q, sort: gp.sort, filters: gp.filters };
  const [firstPage, facets] = await Promise.all([listItems({ ...query, page: 1 }, user?.id, mod.fields), getFacets(query, mod.fields)]);

  return (
    <>
      <AppBar back={`/m/${mod.slug}`} title={sub.name} crumbs={[{ label: "Home", href: "/" }, { label: mod.name, href: `/m/${mod.slug}` }, { label: sub.name }]} />
      <PageTitle
        eyebrow={mod.name}
        title={sub.name}
        description={sub.description || (sub.itemCount ? plural(sub.itemCount, "item") : sub.categories.length ? plural(sub.categories.length, "category", "categories") : undefined)}
      />
      <ItemGallery
        basePath={`/m/${mod.slug}/${sub.slug}`}
        scope={{ module: mod._id, submodule: sub._id }}
        categories={sub.categories}
        activeCategory={category?.slug ?? null}
        facets={facets}
        params={{ q: gp.q ?? "", sort: gp.sort ?? "featured", filters: gp.filters }}
        initial={firstPage}
      />
    </>
  );
}
