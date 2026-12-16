import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getItemByCode } from "@/services/catalog";
import { AppBar } from "@/components/layout/app-bar";
import { ItemGalleryViewer } from "@/components/user/gallery-viewer";
import { LikeButton } from "@/components/user/like-button";
import { ItemCard, Rail } from "@/components/user/cards";
import { ShareButton, ViewRecorder } from "@/components/user/item-extras";
import { humanize } from "@/lib/utils";
import { Reveal, WordsIn } from "@/components/motion/scroll-motion";
import type { AttributeValue, FieldDefinition } from "@/types/fields";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await getItemByCode(decodeURIComponent((await params).code));
  return { title: item ? `${item.name} (${item.code})` : "Item" };
}

function formatValue(v: AttributeValue, f?: FieldDefinition): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (Array.isArray(v)) return v.length ? v.join(", ") : null;
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return f?.unit ? `${v} ${f.unit}` : String(v);
}

export default async function ItemPage({ params }: Props) {
  const code = decodeURIComponent((await params).code);
  const user = await getCurrentUser();
  const item = await getItemByCode(code, user?.id);
  if (!item) notFound();

  // Only show fields that actually have values; then any extra imported attributes.
  const declared = new Set(item.fields.map((f) => f.key));
  const rows = [
    ...item.fields
      .filter((f) => f.type !== "textarea" && f.key !== "palette" && f.key !== "applications")
      .map((f) => ({ key: f.key, label: f.label, group: f.group || "Details", value: formatValue(item.attributes[f.key], f) })),
    ...Object.entries(item.attributes)
      .filter(([k]) => !declared.has(k))
      .map(([k, v]) => ({ key: k, label: humanize(k), group: "Details", value: formatValue(v) })),
  ].filter((r) => r.value);
  const groups = rows.reduce<Record<string, typeof rows>>((acc, r) => ((acc[r.group] ??= []).push(r), acc), {});
  const longText = item.fields.filter((f) => f.type === "textarea").map((f) => ({ label: f.label, value: formatValue(item.attributes[f.key], f) })).filter((x) => x.value);
  const applications = formatValue(item.attributes.applications as AttributeValue);
  const paletteAttr = item.attributes.palette;
  const palette = item.palette.length ? item.palette : Array.isArray(paletteAttr) ? paletteAttr.filter((c) => /^#[0-9a-f]{6}$/i.test(c)) : [];

  return (
    <>
      <ViewRecorder itemId={item._id} />
      <AppBar
        back={`/m/${item.module.slug}/${item.submodule.slug}`}
        title={item.name}
        crumbs={[
          { label: item.module.name, href: `/m/${item.module.slug}` },
          { label: item.submodule.name, href: `/m/${item.module.slug}/${item.submodule.slug}` },
          { label: item.module.showCodes ? item.code : item.name },
        ]}
        actions={
          <>
            <ShareButton title={item.name} />
            {item.module.allowLikes && <LikeButton itemId={item._id} initialLiked={item.liked} variant="plain" className="lg:hidden" />}
          </>
        }
      />

      <div className="container-app grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-12 lg:pt-4">
        <div className="-mx-[var(--gutter)] sm:mx-0">
          <ItemGalleryViewer images={item.images} name={item.name} />
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          {item.module.showCodes && <p className="text-xs font-medium uppercase tracking-[0.14em] text-accent-ink">{item.code}</p>}
          <h1 className="mt-1.5 text-[clamp(2.6rem,5.2vw,4.4rem)]">
            <WordsIn text={item.name} delay={0.15} />
          </h1>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <Link href={`/m/${item.module.slug}/${item.submodule.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-rule px-4 text-ink transition-[background-color,color,border-color] duration-200 ease-[ease] hover:border-ink-muted">
              {item.submodule.name}
            </Link>
            {item.category && (
              <Link href={`/m/${item.module.slug}/${item.submodule.slug}?category=${item.category.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-rule px-4 text-ink transition-[background-color,color,border-color] duration-200 ease-[ease] hover:border-ink-muted">
                {item.category.name}
              </Link>
            )}
          </div>

          {item.module.allowLikes && (
            <div className="mt-6 hidden lg:block">
              <LikeButton itemId={item._id} initialLiked={item.liked} variant="button" label={item.liked ? "Saved to My Likes" : "Add to My Likes"} />
            </div>
          )}

          {item.description && <p className="mt-6 whitespace-pre-line leading-relaxed text-ink/90">{item.description}</p>}

          {palette.length > 0 && (
            <section className="mt-8">
              <h2 className="eyebrow mb-3">Colour palette</h2>
              <div className="flex flex-wrap gap-3">
                {palette.map((c) => (
                  <div key={c} className="flex flex-col items-center gap-1.5">
                    <span className="size-12 rounded-md border border-rule" style={{ background: c }} />
                    <span className="font-mono text-[0.65rem] uppercase text-ink-muted">{c}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {Object.entries(groups).map(([group, list]) => (
            <Reveal key={group} as="section" className="mt-8" y={20}>
              <h2 className="eyebrow mb-2">{group}</h2>
              <dl className="divide-y divide-rule border-y border-rule">
                {list.map((r) => (
                  <div key={r.key} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-3 text-sm">
                    <dt className="text-ink-muted">{r.label}</dt>
                    <dd className="text-ink">{r.value}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          ))}

          {applications && (
            <section className="mt-8">
              <h2 className="eyebrow mb-3">Applications</h2>
              <div className="flex flex-wrap gap-2">
                {applications.split(", ").map((a) => (
                  <span key={a} className="rounded-sm bg-muted/70 px-2.5 py-1 text-sm">
                    {a}
                  </span>
                ))}
              </div>
            </section>
          )}

          {item.specifications.length > 0 && (
            <section className="mt-8">
              <h2 className="eyebrow mb-2">Specifications</h2>
              <dl className="divide-y divide-rule border-y border-rule">
                {item.specifications.map((s, i) => (
                  <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-3 text-sm">
                    <dt className="text-ink-muted">{s.label}</dt>
                    <dd>{s.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {longText.map((t) => (
            <section key={t.label} className="mt-8">
              <h2 className="eyebrow mb-2">{t.label}</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed">{t.value}</p>
            </section>
          ))}

          {item.variants.length > 0 && (
            <section className="mt-8">
              <h2 className="eyebrow mb-3">Variants</h2>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {item.variants.map((v) => (
                  <li key={v._id} className="rounded-md border border-rule bg-surface px-3 py-2.5 text-sm">
                    <span className="block">{v.name}</span>
                    {v.sku && <span className="text-xs text-ink-muted">{v.sku}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {item.tags.length > 0 && (
            <div className="mt-8 flex flex-wrap gap-1.5">
              {item.tags.map((t) => (
                <Link key={t} href={`/search?q=${encodeURIComponent(t)}`} className="inline-flex min-h-11 items-center rounded-full border border-rule px-4 text-ink transition-[background-color,color,border-color] duration-200 ease-[ease] hover:border-ink-muted text-xs">
                  #{t}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {item.related.length > 0 && (
        <div className="mt-14">
          <Rail title="You may also like" href={`/m/${item.module.slug}/${item.submodule.slug}`}>
            {item.related.map((r, i) => (
              <ItemCard key={r._id} item={r} index={i} />
            ))}
          </Rail>
        </div>
      )}

      {/* Mobile sticky like bar */}
      {item.module.allowLikes && (
        <div className="fixed inset-x-4 bottom-[calc(var(--bottom-nav-h)+var(--safe-bottom)+8px)] z-40 lg:hidden">
          <div className="rounded-md border border-rule bg-bg p-1.5">
          <LikeButton itemId={item._id} initialLiked={item.liked} variant="button" className="w-full" label={item.liked ? "Saved to My Likes" : "Add to My Likes"} />
          </div>
        </div>
      )}
      <div className="h-20 lg:hidden" />
    </>
  );
}
