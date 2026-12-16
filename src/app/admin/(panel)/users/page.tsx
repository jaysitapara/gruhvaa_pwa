import Link from "next/link";
import { adminUsers } from "@/services/admin-queries";
import { AdminHeader } from "@/components/admin/admin-shell";
import { AdminFilters, Pager } from "@/components/admin/admin-filters";
import { Badge, EmptyState } from "@/components/ui/misc";
import { formatDate, maskMobile } from "@/lib/utils";

export const metadata = { title: "Clients" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const sp = await searchParams;
  const data = await adminUsers({ ...sp, page: Number(sp.page) || 1 });
  return (
    <>
      <AdminHeader eyebrow="People" title="Clients" description="Registered clients and their home shortlists. Mobile numbers are partially masked in lists." />
      <AdminFilters searchPlaceholder="Search name, mobile or city" selects={[{ name: "status", label: "All clients", options: [{ value: "active", label: "Active" }, { value: "inactive", label: "Deactivated" }] }]} />
      {data.users.length ? (
        <div className="overflow-x-auto rounded-md border border-rule bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-rule text-xs text-ink-muted">
              <tr><th className="px-4 py-2.5 font-medium">Name</th><th className="px-4 py-2.5 font-medium">Mobile</th><th className="hidden px-4 py-2.5 font-medium md:table-cell">City</th><th className="px-4 py-2.5 font-medium">Shortlist</th><th className="hidden px-4 py-2.5 font-medium sm:table-cell">Joined</th><th className="px-4 py-2.5 font-medium">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {data.users.map((u) => (
                <tr key={u._id} className="hover:bg-primary/[0.02]">
                  <td className="px-4 py-2.5"><Link href={`/admin/users/${u._id}`} className="hover:text-accent-ink">{u.name}</Link></td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs">+{maskMobile(u.mobile)}</td>
                  <td className="hidden px-4 py-2.5 md:table-cell">{u.city || "—"}</td>
                  <td className="px-4 py-2.5">{u.likes}</td>
                  <td className="hidden whitespace-nowrap px-4 py-2.5 sm:table-cell">{formatDate(u.createdAt)}</td>
                  <td className="px-4 py-2.5"><Badge tone={u.isActive ? "success" : "danger"}>{u.isActive ? "Active" : "Inactive"}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No clients found" />
      )}
      <Pager page={data.page} pages={data.pages} total={data.total} />
    </>
  );
}
