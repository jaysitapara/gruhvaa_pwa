import { notFound } from "next/navigation";
import { adminSubmodule, moduleOptions } from "@/services/admin-queries";
import { AdminHeader } from "@/components/admin/admin-shell";
import { SubmoduleForm } from "./submodule-form";

export default async function SubmoduleEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ module?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [sub, modules] = await Promise.all([id === "new" ? null : adminSubmodule(id), moduleOptions()]);
  if (id !== "new" && !sub) notFound();
  return (
    <>
      <AdminHeader eyebrow={sub ? sub.code : "Catalogue"} title={sub ? sub.name : "New submodule"} />
      <SubmoduleForm initial={sub} modules={modules.map((m) => ({ _id: m._id, name: m.name }))} defaultModule={sp.module ?? ""} />
    </>
  );
}
