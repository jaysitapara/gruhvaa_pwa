import Link from "next/link";
import { Plus } from "lucide-react";
import { adminItems, moduleOptions, submoduleOptions } from "@/services/admin-queries";
import { AdminHeader } from "@/components/admin/admin-shell";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { AdminFilters, Pager } from "@/components/admin/admin-filters";
import { ItemsTable } from "./items-table";

export const metadata = { title: "Items" };

export default async function ItemsPage({ searchParams }: { searchParams: Promise<{ module?: string; submodule?: string; q?: string; status?: string; page?: string }> }) {
  const sp = await searchParams;
  const [data, modules, subs] = await Promise.all([adminItems({ ...sp, page: Number(sp.page) || 1 }), moduleOptions(), submoduleOptions(sp.module)]);
  return (
    <>
      <AdminHeader
        eyebrow="Catalogue"
        title="Items"
        actions={<Link href={`/admin/items/new?${new URLSearchParams({ ...(sp.module ? { module: sp.module } : {}), ...(sp.submodule ? { submodule: sp.submodule } : {}) })}`} className={buttonVariants({ size: "sm" })}><Plus /> New item</Link>}
      />
      <AdminFilters
        searchPlaceholder="Search name, code or tag"
        selects={[
          { name: "module", label: "All modules", options: modules.map((m) => ({ value: m._id, label: m.name })) },
          { name: "submodule", label: "All submodules", options: subs.map((s) => ({ value: s._id, label: s.name })) },
          { name: "status", label: "All statuses", options: [{ value: "active", label: "Active" }, { value: "hidden", label: "Hidden" }, { value: "no-images", label: "Missing images" }, { value: "trash", label: "Trash" }] },
        ]}
      />
      {data.items.length ? <ItemsTable items={data.items} trash={sp.status === "trash"} /> : <EmptyState title="No items found" description="Create items here or import them with JSON." />}
      <Pager page={data.page} pages={data.pages} total={data.total} />
    </>
  );
}
