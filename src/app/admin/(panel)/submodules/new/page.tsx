import { moduleOptions } from "@/services/admin-queries";
import { AdminHeader } from "@/components/admin/admin-shell";
import { SubmoduleForm } from "../[id]/submodule-form";

export const metadata = { title: "New submodule" };

export default async function NewSubmodulePage({ searchParams }: { searchParams: Promise<{ module?: string }> }) {
  const [sp, modules] = await Promise.all([searchParams, moduleOptions()]);
  return (
    <>
      <AdminHeader eyebrow="Catalogue" title="New submodule" />
      <SubmoduleForm initial={null} modules={modules.map((m) => ({ _id: m._id, name: m.name }))} defaultModule={sp.module ?? ""} />
    </>
  );
}
