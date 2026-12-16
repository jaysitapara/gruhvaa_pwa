import type { Metadata } from "next";
import { getBranding } from "@/services/branding";
import { LoginFlow } from "./login-flow";
import { AuthShell } from "./auth-shell";
import { safeNext } from "@/lib/auth/session";
import { otpProvider } from "@/config/otp";

export const metadata: Metadata = { title: "Welcome" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [{ next }, branding] = await Promise.all([searchParams, getBranding()]);
  return (
    <AuthShell headline={branding.welcomeHeadline} text={branding.welcomeText}>
      <LoginFlow next={safeNext(next, "/")} otp={otpProvider() === "msg91"} />
    </AuthShell>
  );
}
