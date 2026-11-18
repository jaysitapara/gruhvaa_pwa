import Link from "next/link";
import { Plus } from "lucide-react";
import { adminModules } from "@/services/admin-queries";
import { AdminHeader } from "@/components/admin/admin-shell";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { ModulesList } from "./modules-list";

export const metadata = { title: "Modules" };

export default async function ModulesPage() {
  const modules = await adminModules();
  return (
    <>
      <AdminHeader
        eyebrow="Catalogue"
        title="Modules"
        description="Top-level libraries. Drag to reorder how they appear in the app."
        actions={<Link href="/admin/modules/new" className={buttonVariants({ size: "sm" })}><Plus /> New module</Link>}
      />
      {modules.length ? <ModulesList modules={modules} /> : <EmptyState title="No modules yet" description="Create a module or import your JSON libraries." />}
    </>
  );
}
