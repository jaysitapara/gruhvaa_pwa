import Link from "next/link";
import { notFound } from "next/navigation";
import { adminUser } from "@/services/admin-queries";
import { AdminHeader } from "@/components/admin/admin-shell";
import { formatDate, formatDateTime } from "@/lib/utils";
import { UserControls } from "./user-controls";
import { Badge } from "@/components/ui/misc";

export default async function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await adminUser((await params).id);
  if (!u) notFound();
  return (
    <>
      <AdminHeader eyebrow="User" title={u.name} actions={<UserControls id={u._id} isActive={u.isActive} />} />
      <div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <section className="h-fit rounded-md border border-rule bg-surface p-5">
          <h2 className="mb-3 text-lg">Registration details</h2>
          <dl className="divide-y divide-rule text-sm">
            {[
              ["Mobile", `+${u.mobile}`],
              ["Address", u.address || "—"],
              ["City", u.city || "—"],
              ["Registered", formatDate(u.createdAt)],
              ["Last sign in", u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "—"],
              ["Sign-ins", String(u.loginCount)],
              ["Status", u.isActive ? "Active" : "Deactivated"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-ink-muted">{k}</dt><dd className="whitespace-pre-line text-right">{v}</dd></div>
            ))}
          </dl>
        </section>
        <div className="space-y-6">
          <section className="rounded-md border border-rule bg-surface p-5">
            <h2 className="mb-3 text-lg">Liked items <span className="text-sm text-ink-muted">({u.likeTotal})</span></h2>
            {u.likesByModule.length ? (
              <div className="space-y-4">
                {u.likesByModule.map((g) => (
                  <div key={g.name}>
                    <p className="eyebrow mb-1.5">{g.name}</p>
                    <ul className="flex flex-wrap gap-2">
                      {g.items.map((it) => (
                        <li key={it._id}>
                          <Link href={`/admin/items/${it._id}`} title={`${it.name} · ${it.submodule}`} className="inline-flex items-center gap-1.5 rounded-sm border border-rule px-2 py-1 text-xs hover:border-primary/40">
                            <span className="font-medium text-accent-ink">{it.code}</span> {it.name}
                            {it.deleted && <Badge tone="danger">deleted</Badge>}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-ink-muted">No likes yet.</p>}
          </section>
          <section className="rounded-md border border-rule bg-surface p-5">
            <h2 className="mb-3 text-lg">Recent activity</h2>
            {u.activity.length ? (
              <ul className="divide-y divide-rule text-sm">
                {u.activity.map((a) => <li key={a._id} className="flex justify-between gap-4 py-2"><span>{a.summary}</span><span className="shrink-0 text-xs text-ink-muted">{formatDateTime(a.createdAt)}</span></li>)}
              </ul>
            ) : <p className="text-sm text-ink-muted">No activity recorded.</p>}
          </section>
        </div>
      </div>
    </>
  );
}
