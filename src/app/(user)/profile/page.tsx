import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth/session";
import { likeCount } from "@/services/likes";
import { getBranding } from "@/services/branding";
import { AppBar, PageTitle } from "@/components/layout/app-bar";
import { ProfileForm } from "./profile-form";
import { InstallCard } from "./install-card";
import { ConsultationButton } from "@/components/user/consultation-dialog";
import { logoutUserAction } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { LogOut, Mail, MessageCircle, Phone } from "lucide-react";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = (await getCurrentUser())!;
  const [likes, b] = await Promise.all([likeCount(user.id), getBranding()]);
  const initials = user.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

  return (
    <>
      <AppBar title="Profile" crumbs={[{ label: "Rooms", href: "/" }, { label: "Profile" }]} />
      <PageTitle eyebrow="Account" title="Profile" />
      <div className="container-app grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <section className="flex items-center gap-4 rounded-md border border-rule bg-surface p-5">
            <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary font-display text-2xl text-bg">{initials}</span>
            <div className="min-w-0">
              <p className="truncate font-display text-2xl">{user.name}</p>
              <p className="text-sm text-ink-muted">+{user.mobile}</p>
            </div>
          </section>

          <section className="rounded-md border border-rule bg-surface p-5 sm:p-6">
            <h2 className="mb-5 text-xl">Personal details</h2>
            <ProfileForm initial={{ name: user.name, address: user.address, city: user.city }} />
          </section>
        </div>

        <aside className="space-y-6">
          <section className="rounded-md border border-rule bg-surface p-5">
            <h2 className="mb-4 text-xl">Account information</h2>
            <dl className="divide-y divide-rule text-sm">
              <Row label="Mobile number" value={`+${user.mobile}`} hint="Account identifier · cannot be changed" />
              <Row label="Member since" value={formatDate(user.createdAt)} />
              <Row label="Saved designs" value={String(likes)} />
            </dl>
          </section>

          <InstallCard appName={b.pwaName} />

          <ConsultationButton defaults={{ name: user.name, city: user.city }} className="w-full" />

          <section className="rounded-md bg-primary p-5 text-bg">
            <h2 className="text-xl text-bg">Talk to the studio</h2>
            <p className="mt-1 text-sm text-on-primary-muted">{b.footer.text}</p>
            <ul className="mt-4 space-y-2 text-sm">
              {b.footer.phone && (
                <li>
                  <a href={`tel:${b.footer.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-2 hover:text-accent">
                    <Phone className="size-4" /> {b.footer.phone}
                  </a>
                </li>
              )}
              {b.footer.whatsapp && (
                <li>
                  <a href={`https://wa.me/${b.footer.whatsapp.replace(/\D/g, "")}${b.footer.whatsappMessage ? `?text=${encodeURIComponent(b.footer.whatsappMessage)}` : ""}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-accent">
                    <MessageCircle className="size-4" /> WhatsApp
                  </a>
                </li>
              )}
              {b.footer.email && (
                <li>
                  <a href={`mailto:${b.footer.email}`} className="inline-flex items-center gap-2 hover:text-accent">
                    <Mail className="size-4" /> {b.footer.email}
                  </a>
                </li>
              )}
            </ul>
          </section>

          <form action={logoutUserAction}>
            <Button type="submit" variant="outline" className="w-full">
              <LogOut /> Sign out
            </Button>
          </form>
          <p className="pb-4 text-center text-xs text-ink-muted">
            © {new Date().getFullYear()} {b.appName}
          </p>
        </aside>
      </div>
    </>
  );
}

function Row({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right">
        {value}
        {hint && <span className="block text-xs text-ink-muted">{hint}</span>}
      </dd>
    </div>
  );
}
