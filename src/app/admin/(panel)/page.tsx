import Link from "next/link";
import { AlertTriangle, Boxes, FileJson, Heart, Images, Layers, Package, Plus, Users } from "lucide-react";
import { dashboardStats } from "@/services/admin-queries";
import { AdminHeader } from "@/components/admin/admin-shell";
import { MediaImage } from "@/components/media/media-image";
import { Badge } from "@/components/ui/misc";
import { buttonVariants } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";

export default async function AdminDashboard() {
  const s = await dashboardStats();
  const tiles = [
    { label: "Modules", value: s.counts.modules, icon: Boxes, href: "/admin/modules" },
    { label: "Submodules", value: s.counts.submodules, icon: Layers, href: "/admin/submodules" },
    { label: "Items", value: s.counts.items, icon: Package, href: "/admin/items" },
    { label: "Users", value: s.counts.users, icon: Users, href: "/admin/users" },
    { label: "Likes", value: s.counts.likes, icon: Heart, href: "/admin/users" },
    { label: "Images", value: s.counts.images, icon: Images, href: "/admin/media" },
  ];
  const missingTotal = s.missing.items + s.missing.modules + s.missing.submodules;

  return (
    <>
      <AdminHeader
        eyebrow="Overview"
        title="Dashboard"
        actions={
          <>
            <Link href="/admin/import" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <FileJson /> Import JSON
            </Link>
            <Link href="/admin/items/new" className={buttonVariants({ size: "sm" })}>
              <Plus /> New item
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="group rounded-md border border-rule bg-surface p-4 transition-colors hover:border-primary/30">
            <t.icon className="size-4 text-accent" strokeWidth={1.8} />
            <p className="mt-3 font-display text-3xl">{t.value.toLocaleString("en-IN")}</p>
            <p className="text-xs text-ink-muted">{t.label}</p>
          </Link>
        ))}
      </div>

      <Link
        href="/admin/media?view=missing"
        className="mt-3 flex items-center justify-between gap-4 rounded-md border border-accent/40 bg-accent/[0.07] px-4 py-3 text-sm hover:bg-accent/[0.12]"
      >
        <span className="flex items-center gap-2.5">
          <AlertTriangle className="size-4 text-accent-ink" />
          <span>
            <strong className="font-medium">{missingTotal.toLocaleString("en-IN")} missing images</strong>
            <span className="text-ink-muted">
              {" "}
              — {s.missing.modules} modules, {s.missing.submodules} submodules, {s.missing.items} items
            </span>
          </span>
        </span>
        <span className="text-xs font-medium underline underline-offset-4">Review</span>
      </Link>

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="rounded-md border border-rule bg-surface">
          <div className="flex items-center justify-between border-b border-rule px-5 py-4">
            <h2 className="text-xl">Recently added items</h2>
            <Link href="/admin/items" className="text-xs font-medium text-ink-muted hover:text-primary">
              All items
            </Link>
          </div>
          {s.recentItems.length ? (
            <ul className="divide-y divide-rule">
              {s.recentItems.map((it) => (
                <li key={it._id}>
                  <Link href={`/admin/items/${it._id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-primary/[0.02]">
                    <MediaImage media={it.image} alt="" className="size-11 shrink-0 rounded-sm" sizes="44px" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">
                        <span className="mr-2 text-xs font-medium text-accent-ink">{it.code}</span>
                        {it.name}
                      </p>
                      <p className="truncate text-xs text-ink-muted">
                        {it.module} · {it.submodule}
                      </p>
                    </div>
                    {!it.isActive && <Badge tone="outline">Hidden</Badge>}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-ink-muted">No items yet. Create one or import JSON.</p>
          )}
        </section>

        <section className="rounded-md border border-rule bg-surface">
          <div className="flex items-center justify-between border-b border-rule px-5 py-4">
            <h2 className="text-xl">Recent activity</h2>
            <Link href="/admin/activity" className="text-xs font-medium text-ink-muted hover:text-primary">
              Full log
            </Link>
          </div>
          {s.activity.length ? (
            <ul className="divide-y divide-rule">
              {s.activity.map((a) => (
                <li key={a._id} className="px-5 py-3">
                  <p className="text-sm">{a.summary}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {a.actorName || a.actorKind} · {formatDateTime(a.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-ink-muted">No activity yet.</p>
          )}
        </section>
      </div>
    </>
  );
}
