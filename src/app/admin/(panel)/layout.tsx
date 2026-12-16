import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/auth/session";
import { AdminShell } from "@/components/admin/admin-shell";
import { newEnquiryCount } from "@/services/enquiries";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" } };

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdminPage();
  const newEnquiries = await newEnquiryCount().catch(() => 0);
  return (
    <AdminShell admin={{ name: admin.name, email: admin.email }} newEnquiries={newEnquiries}>
      {children}
    </AdminShell>
  );
}
