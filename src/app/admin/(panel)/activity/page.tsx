import { adminActivity } from "@/services/admin-queries";
import { AdminHeader } from "@/components/admin/admin-shell";
import { Pager } from "@/components/admin/admin-filters";
import { Badge, EmptyState } from "@/components/ui/misc";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Activity Log" };

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const data = await adminActivity(Number((await searchParams).page) || 1);
  return (
    <>
      <AdminHeader eyebrow="Settings" title="Activity Log" description="Admin and user actions. Entries are kept for 12 months." />
      {data.entries.length ? (
        <ul className="divide-y divide-rule rounded-md border border-rule bg-surface">
          {data.entries.map((a) => (
            <li key={a._id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
              <Badge tone={a.actorKind === "ADMIN" ? "primary" : "outline"} className="w-fit">{a.actorKind}</Badge>
              <span className="min-w-0 flex-1 text-sm">{a.summary}<span className="ml-2 font-mono text-xs text-ink-muted">{a.action}</span></span>
              <span className="shrink-0 text-xs text-ink-muted">{a.actorName} · {formatDateTime(a.createdAt)}</span>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="No activity yet" />}
      <Pager page={data.page} pages={data.pages} total={data.total} />
    </>
  );
}
