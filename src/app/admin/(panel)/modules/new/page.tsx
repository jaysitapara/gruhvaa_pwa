import { AdminHeader } from "@/components/admin/admin-shell";
import { ModuleForm } from "../[id]/module-form";

export const metadata = { title: "New module" };

export default function NewModulePage() {
  return (
    <>
      <AdminHeader eyebrow="Catalogue" title="New module" />
      <ModuleForm initial={null} />
    </>
  );
}
