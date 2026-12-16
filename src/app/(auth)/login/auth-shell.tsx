"use client";

import { motion } from "motion/react";
import { Logo } from "@/components/shared/logo";
import { ArchScene } from "@/components/shared/arch-scene";
import { useBranding } from "@/components/shared/branding-provider";
import { mediaUrl } from "@/lib/media/url";

export function AuthShell({ headline, text, children, eyebrow }: { headline: string; text?: string; children: React.ReactNode; eyebrow?: string }) {
  const b = useBranding();
  const bg = mediaUrl(b.media.loginBackground, { w: 1600 });
  return (
    <div className="flex min-h-dvh flex-col bg-bg lg:flex-row">
      {/* Brand panel */}
      <section
        className="relative isolate flex flex-col overflow-hidden bg-primary-deep px-6 pb-14 pt-[calc(var(--safe-top)+2rem)] text-on-primary lg:min-h-dvh lg:w-[46%] lg:px-14 lg:py-12"
        style={bg ? { backgroundImage: `linear-gradient(color-mix(in srgb, var(--brand-primary-deep) 84%, transparent), color-mix(in srgb, var(--brand-primary-deep) 84%, transparent)), url(${bg})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
      >
        <div className="flex items-center justify-between">
          <span className="text-bg">
            <Logo variant="login" size="md" />
          </span>
          {b.gujaratiName && (
            <span lang="gu" className="font-gujarati text-lg text-on-primary-muted">
              {b.gujaratiName}
            </span>
          )}
        </div>
        <div className="relative mx-auto mt-6 hidden w-full max-w-[300px] lg:mt-auto lg:block">
          <ArchScene className="w-full" />
        </div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.6 }} className="mt-8 lg:mt-10">
          {eyebrow && <p className="eyebrow mb-3 !text-on-primary-muted">{eyebrow}</p>}
          <h1 className="text-[clamp(2.6rem,5.2vw,4.4rem)] leading-[1.1] text-bg">{headline}</h1>
          {text && <p className="mt-4 max-w-md text-[0.98rem] leading-relaxed text-on-primary-muted">{text}</p>}
        </motion.div>
        <svg className="pointer-events-none absolute -right-24 -top-24 -z-10 size-[420px] text-bg/[0.04] lg:hidden" viewBox="0 0 200 200" aria-hidden>
          <path d="M40 200 V90 A60 60 0 0 1 160 90 V200" fill="none" stroke="currentColor" strokeWidth="18" />
        </svg>
      </section>

      {/* Form panel */}
      <section className="relative -mt-6 flex flex-1 items-start justify-center rounded-t-[22px] bg-bg px-5 pb-[calc(var(--safe-bottom)+2rem)] pt-8 lg:mt-0 lg:items-center lg:rounded-none lg:px-12">
        <div className="w-full max-w-[420px]">{children}</div>
      </section>
    </div>
  );
}
