import Link from "next/link";
import { Plus } from "lucide-react";
import { adminSubmodules, moduleOptions } from "@/services/admin-queries";
import { AdminHeader } from "@/components/admin/admin-shell";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { AdminFilters } from "@/components/admin/admin-filters";
import { SubmodulesList } from "./submodules-list";

export const metadata = { title: "Submodules" };

export default async function SubmodulesPage({ searchParams }: { searchParams: Promise<{ module?: string; q?: string }> }) {
  const sp = await searchParams;
  const [subs, modules] = await Promise.all([adminSubmodules(sp), moduleOptions()]);
  return (
    <>
      <AdminHeader
        eyebrow="Catalogue"
        title="Submodules"
        description="Albums / collections inside each module, with their categories."
        actions={<Link href={`/admin/submodules/new${sp.module ? `?module=${sp.module}` : ""}`} className={buttonVariants({ size: "sm" })}><Plus /> New submodule</Link>}
      />
      <AdminFilters selects={[{ name: "module", label: "All modules", options: modules.map((m) => ({ value: m._id, label: m.name })) }]} />
      {sp.module && !sp.q && <p className="mb-3 text-xs text-ink-muted">Drag rows to reorder within this module.</p>}
      {subs.length ? <SubmodulesList subs={subs} sortable={!!sp.module && !sp.q} /> : <EmptyState title="No submodules found" />}
    </>
  );
}
