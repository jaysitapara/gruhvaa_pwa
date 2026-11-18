import type { Metadata } from "next";
import { AuthShell } from "@/app/(auth)/login/auth-shell";
import { AdminLoginForm } from "./admin-login-form";
import { safeNext } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Studio admin" };

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const target = safeNext(next, "/admin");
  return (
    <AuthShell eyebrow="Studio admin" headline="Manage every library, image and selection." text="Authorised studio staff only. All activity is logged.">
      <AdminLoginForm next={target.startsWith("/admin") ? target : "/admin"} />
    </AuthShell>
  );
}
