import { getCurrentAdmin } from "@/lib/auth/session";
import { AdminHeader } from "@/components/admin/admin-shell";
import { PasswordForm } from "./password-form";

export const metadata = { title: "Account" };

export default async function AccountPage() {
  const admin = (await getCurrentAdmin())!;
  return (
    <>
      <AdminHeader eyebrow="Settings" title="Account" description={`${admin.name} · ${admin.email}`} />
      <section className="max-w-lg rounded-md border border-rule bg-surface p-5">
        <h2 className="mb-4 text-xl">Change password</h2>
        <PasswordForm />
      </section>
    </>
  );
}
