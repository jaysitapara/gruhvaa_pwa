import { getBranding } from "@/services/branding";
import { AdminHeader } from "@/components/admin/admin-shell";
import { BrandingForm } from "./branding-form";

export const metadata = { title: "Branding" };

export default async function BrandingPage() {
  const b = await getBranding();
  return (
    <>
      <AdminHeader eyebrow="Settings" title="Branding & Appearance" description="Applied across the user app, admin, PWA manifest, icons and PDF reports. Preview updates live before you save." />
      <BrandingForm initial={b} />
    </>
  );
}
