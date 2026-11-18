import { notFound } from "next/navigation";
import { adminItem, moduleOptions, submoduleOptions } from "@/services/admin-queries";
import { AdminHeader } from "@/components/admin/admin-shell";
import { ItemForm } from "./item-form";

export default async function ItemEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [item, modules, subs] = await Promise.all([adminItem(id), moduleOptions(), submoduleOptions()]);
  if (!item) notFound();
  return (
    <>
      <AdminHeader eyebrow={item.code} title={item.name} description={`${item.likeCount} likes${item.source?.file ? ` · imported from ${item.source.file}` : ""}`} />
      <ItemForm initial={item} modules={modules} submodules={subs} />
    </>
  );
}
