import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "./globals.css";
import { fontVariables } from "@/config/fonts";
import { getBranding, brandingCssVars } from "@/services/branding";
import { BrandingProvider } from "@/components/shared/branding-provider";
import { ServiceWorkerRegistrar } from "@/components/shared/sw-registrar";
import { MotionProvider } from "@/components/shared/motion-provider";
import { DoorwayTransition } from "@/components/motion/doorway-transition";
import { GlassPointer } from "@/components/motion/glass-pointer";
import { ScrollToTop } from "@/components/motion/scroll-to-top";
import { SPLASH_BOOT_SCRIPT, SplashScreen } from "@/components/motion/splash-screen";
import { env } from "@/config/env";

export async function generateMetadata(): Promise<Metadata> {
  const b = await getBranding();
  const iconVersion = b.updatedAt ? new Date(b.updatedAt).getTime() : 1;
  return {
    metadataBase: new URL(env.appUrl),
    title: { default: b.appName, template: `%s · ${b.brandName}` },
    description: b.tagline,
    applicationName: b.pwaName,
    manifest: "/manifest.webmanifest",
    appleWebApp: { capable: true, title: b.pwaShortName, statusBarStyle: "default" },
    formatDetection: { telephone: false },
    icons: {
      icon: [
        { url: `/icons/favicon?v=${iconVersion}`, type: "image/png", sizes: "64x64" },
        { url: `/icons/192?v=${iconVersion}`, type: "image/png", sizes: "192x192" },
      ],
      apple: [{ url: `/icons/apple?v=${iconVersion}`, sizes: "180x180" }],
    },
    robots: { index: false, follow: false },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const b = await getBranding();
  return {
    themeColor: b.colors.theme,
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const branding = await getBranding();
  const css = `:root{${brandingCssVars(branding)}}`;
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        <style id="gv-brand" dangerouslySetInnerHTML={{ __html: css }} />
        <script dangerouslySetInnerHTML={{ __html: SPLASH_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-dvh">
        <BrandingProvider value={branding}>
          <MotionProvider>
            <SplashScreen />
            {children}
            <DoorwayTransition />
            <GlassPointer />
            <ScrollToTop />
          </MotionProvider>
        </BrandingProvider>
        <Toaster
          position="top-center"
          toastOptions={{
            className: "glass glass-dark",
            style: {
              background: "color-mix(in srgb, var(--brand-primary-deep) 62%, transparent)",
              color: "var(--brand-bg)",
              border: "none",
              borderRadius: "18px",
              fontFamily: "var(--gv-font-body)",
            },
          }}
        />
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
