"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity, Boxes, FileJson, Hash, Images, Inbox, LayoutDashboard, Layers, LogOut, Menu, Package, Palette, ShieldCheck, Users, X, ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/shared/logo";
import { logoutAdminAction } from "@/lib/auth/actions";

const NAV = [
  { group: "Overview", items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true }] },
  {
    group: "Catalogue",
    items: [
      { href: "/admin/modules", label: "Modules", icon: Boxes },
      { href: "/admin/submodules", label: "Submodules", icon: Layers },
      { href: "/admin/items", label: "Items", icon: Package },
      { href: "/admin/media", label: "Media Library", icon: Images },
      { href: "/admin/import", label: "JSON Import", icon: FileJson },
    ],
  },
  {
    group: "People",
    items: [
      { href: "/admin/users", label: "Clients", icon: Users },
      { href: "/admin/enquiries", label: "Enquiries", icon: Inbox, badge: "enquiries" as const },
    ],
  },
  {
    group: "Settings",
    items: [
      { href: "/admin/codes", label: "ID & Prefixes", icon: Hash },
      { href: "/admin/branding", label: "Branding", icon: Palette },
      { href: "/admin/activity", label: "Activity Log", icon: Activity },
      { href: "/admin/account", label: "Account", icon: ShieldCheck },
    ],
  },
];

function NavList({ onNavigate, newEnquiries = 0 }: { onNavigate?: () => void; newEnquiries?: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="space-y-6">
      {NAV.map((g) => (
        <div key={g.group}>
          <p className="mb-1.5 px-3 text-[0.68rem] font-medium uppercase tracking-[0.16em] text-on-primary-muted/70">{g.group}</p>
          <ul className="space-y-0.5">
            {g.items.map((it) => {
              const active = "exact" in it && it.exact ? pathname === it.href : pathname.startsWith(it.href);
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative mx-3 flex items-center gap-3 border-b-[1.5px] py-2 text-sm transition-[color,border-color] duration-200 ease-[ease]",
                      active ? "border-accent text-accent" : "border-transparent text-on-primary-muted hover:text-bg",
                    )}
                  >
                    <it.icon className="relative size-4" strokeWidth={1.7} />
                    <span className="relative">{it.label}</span>
                    {"badge" in it && it.badge === "enquiries" && newEnquiries > 0 && (
                      <span className="ml-auto rounded-full bg-accent px-1.5 text-[0.65rem] leading-4 text-surface">{newEnquiries > 99 ? "99+" : newEnquiries}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Footer({ admin }: { admin: { name: string; email: string } }) {
  return (
    <div className="border-t border-[rgba(236,234,228,0.16)] p-4">
      <p className="truncate text-sm text-bg">{admin.name}</p>
      <p className="truncate text-xs text-on-primary-muted">{admin.email}</p>
      <div className="mt-3 flex gap-2">
        <Link href="/" target="_blank" className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-bg/15 px-2 py-1.5 text-xs text-on-primary-muted hover:text-bg">
          <ExternalLink className="size-3.5" /> User app
        </Link>
        <form action={logoutAdminAction} className="flex-1">
          <button className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-bg/15 px-2 py-1.5 text-xs text-on-primary-muted hover:text-bg">
            <LogOut className="size-3.5" /> Sign out
          </button>
        </form>
      </div>
    </div>
  );
}

export function AdminShell({ admin, newEnquiries = 0, children }: { admin: { name: string; email: string }; newEnquiries?: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-dvh bg-bg lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col bg-primary text-bg lg:flex">
        <div className="px-6 pb-6 pt-6">
          <Link href="/admin" className="text-bg">
            <Logo size="sm" />
          </Link>
          <p className="mt-1.5 text-[0.68rem] uppercase tracking-[0.18em] text-accent">Studio admin</p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6">
          <NavList newEnquiries={newEnquiries} />
        </div>
        <Footer admin={admin} />
      </aside>

      <header className="sticky top-0 z-40 flex h-14 items-center justify-between bg-primary px-4 pt-[var(--safe-top)] text-bg lg:hidden">
        <Link href="/admin" className="text-bg">
          <Logo size="sm" />
        </Link>
        <button onClick={() => setOpen(true)} className="flex size-10 items-center justify-center rounded-md hover:bg-bg/10" aria-label="Open menu">
          <Menu className="size-5" />
        </button>
      </header>

      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-50 bg-primary-deep/50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 flex w-[82%] max-w-xs flex-col bg-primary text-bg lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "tween", ease: [0.22, 1, 0.36, 1], duration: 0.3 }}
            >
              <div className="flex items-center justify-between px-5 pb-4 pt-[calc(var(--safe-top)+1rem)]">
                <Logo size="sm" />
                <button onClick={() => setOpen(false)} className="flex size-9 items-center justify-center rounded-md hover:bg-bg/10" aria-label="Close menu">
                  <X className="size-5" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6">
                <NavList onNavigate={() => setOpen(false)} newEnquiries={newEnquiries} />
              </div>
              <Footer admin={admin} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <main className="min-w-0 px-4 pb-16 pt-5 sm:px-6 lg:px-10 lg:pt-8">{children}</main>
    </div>
  );
}

export function AdminHeader({ title, description, actions, eyebrow }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; eyebrow?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:mb-8">
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
        <h1 className="text-[clamp(1.7rem,3vw,2.3rem)]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
