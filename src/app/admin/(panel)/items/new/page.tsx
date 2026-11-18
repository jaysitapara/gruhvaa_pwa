import { moduleOptions, submoduleOptions } from "@/services/admin-queries";
import { AdminHeader } from "@/components/admin/admin-shell";
import { ItemForm } from "../[id]/item-form";

export const metadata = { title: "New item" };

export default async function NewItemPage({ searchParams }: { searchParams: Promise<{ module?: string; submodule?: string }> }) {
  const [sp, modules, subs] = await Promise.all([searchParams, moduleOptions(), submoduleOptions()]);
  return (
    <>
      <AdminHeader eyebrow="Catalogue" title="New item" description="The display code is generated automatically when you save." />
      <ItemForm initial={null} modules={modules} submodules={subs} defaults={{ module: sp.module ?? "", submodule: sp.submodule ?? "" }} />
    </>
  );
}
