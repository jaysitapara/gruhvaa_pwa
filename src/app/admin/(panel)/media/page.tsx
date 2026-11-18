import Link from "next/link";
import { adminMedia, missingImages, moduleOptions } from "@/services/admin-queries";
import { AdminHeader } from "@/components/admin/admin-shell";
import { AdminFilters, Pager } from "@/components/admin/admin-filters";
import { MediaLibrary } from "./media-library";
import { cn } from "@/lib/utils";

export const metadata = { title: "Media Library" };

export default async function MediaPage({ searchParams }: { searchParams: Promise<{ module?: string; q?: string; usage?: string; page?: string; view?: string }> }) {
  const sp = await searchParams;
  const modules = await moduleOptions();
  const tabs = (
    <div className="mb-5 flex gap-1 border-b border-rule">
      {[{ v: "", l: "Library" }, { v: "missing", l: "Missing images" }].map((t) => (
        <Link key={t.v} href={t.v ? "/admin/media?view=missing" : "/admin/media"} className={cn("-mb-px border-b-2 px-4 py-2 text-sm", (sp.view ?? "") === t.v ? "border-accent text-primary" : "border-transparent text-ink-muted")}>{t.l}</Link>
      ))}
    </div>
  );

  if (sp.view === "missing") {
    const m = await missingImages();
    const block = (title: string, list: { _id: string; label: string }[], href: (id: string) => string) => (
      <section className="rounded-md border border-rule bg-surface p-5">
        <h2 className="mb-3 text-lg">{title} <span className="text-sm text-ink-muted">({list.length}{list.length >= 300 ? "+" : ""})</span></h2>
        <ul className="max-h-96 space-y-1 overflow-y-auto text-sm">
          {list.map((x) => <li key={x._id}><Link href={href(x._id)} className="hover:text-accent-ink">{x.label}</Link></li>)}
          {!list.length && <li className="text-ink-muted">None 🎉</li>}
        </ul>
      </section>
    );
    return (
      <>
        <AdminHeader eyebrow="Catalogue" title="Media Library" />
        {tabs}
        <div className="grid gap-4 lg:grid-cols-3">
          {block("Modules without cover", m.modules, (id) => `/admin/modules/${id}`)}
          {block("Submodules without image", m.submodules, (id) => `/admin/submodules/${id}`)}
          {block("Items without images", m.items, (id) => `/admin/items/${id}`)}
        </div>
      </>
    );
  }

  const data = await adminMedia({ ...sp, page: Number(sp.page) || 1 });
  return (
    <>
      <AdminHeader eyebrow="Catalogue" title="Media Library" description="Images are stored on the server in uploads/gruhvaa/modules/<module>/…, organised by module." />
      {tabs}
      <AdminFilters
        searchPlaceholder="Search file name, alt text or ID"
        selects={[
          { name: "module", label: "All modules", options: [{ value: "none", label: "Unassigned / branding" }, ...modules.map((m) => ({ value: m._id, label: m.name }))] },
          { name: "usage", label: "Any usage", options: [{ value: "used", label: "In use" }, { value: "unused", label: "Unused" }] },
        ]}
      />
      <MediaLibrary media={data.media} moduleId={sp.module && sp.module !== "none" ? sp.module : null} />
      <Pager page={data.page} pages={data.pages} total={data.total} />
    </>
  );
}
