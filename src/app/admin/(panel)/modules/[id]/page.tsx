import { notFound } from "next/navigation";
import { adminModule } from "@/services/admin-queries";
import { AdminHeader } from "@/components/admin/admin-shell";
import { ModuleForm } from "./module-form";

export default async function ModuleEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const mod = id === "new" ? null : await adminModule(id);
  if (id !== "new" && !mod) notFound();
  return (
    <>
      <AdminHeader eyebrow={mod ? mod.code : "Catalogue"} title={mod ? mod.name : "New module"} />
      <ModuleForm initial={mod} />
    </>
  );
}
