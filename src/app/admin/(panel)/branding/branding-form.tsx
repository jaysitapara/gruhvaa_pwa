"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/form-controls";
import { ImageField } from "@/components/admin/media-picker";
import { MediaImage } from "@/components/media/media-image";
import { ArchMark } from "@/components/shared/logo";
import { saveBrandingAction } from "@/app/admin/actions";
import { BRANDING_DEFAULTS, BODY_FONTS, DISPLAY_FONTS } from "@/config/branding-defaults";
import type { Branding } from "@/lib/validation/schemas";
import type { ResolvedBranding } from "@/services/branding";
import type { MediaLike } from "@/lib/media/url";

type MediaKey = "logo" | "loginLogo" | "favicon" | "pwaIcon" | "loginBackground";
const COLOR_LABELS: Record<keyof Branding["colors"], string> = {
  primary: "Primary (Gruhvaa Green)",
  primaryDeep: "Primary deep (charcoal-green)",
  accent: "Accent (brass)",
  accentInk: "Accent text",
  background: "Background (limestone)",
  surface: "Surface (soft white)",
  surfaceAlt: "Surface alternate (deep limestone)",
  text: "Body text",
  muted: "Muted (stone)",
  textMuted: "Secondary text (sage)",
  onPrimaryMuted: "Text on primary (mint)",
  theme: "PWA theme colour",
};

export function BrandingForm({ initial }: { initial: ResolvedBranding }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const { media: initialMedia, updatedAt, ...rest } = initial;
  void updatedAt;
  const [b, setB] = useState<Branding>(rest);
  const [media, setMedia] = useState<Partial<Record<MediaKey, MediaLike | null>>>(initialMedia);
  const set = <K extends keyof Branding>(k: K, v: Branding[K]) => setB((s) => ({ ...s, [k]: v }));

  const previewVars = {
    "--brand-primary": b.colors.primary,
    "--brand-primary-deep": b.colors.primaryDeep,
    "--brand-accent": b.colors.accent,
    "--brand-accent-ink": b.colors.accentInk,
    "--brand-bg": b.colors.background,
    "--brand-surface": b.colors.surface,
    "--brand-surface-alt": b.colors.surfaceAlt,
    "--brand-text": b.colors.text,
    "--brand-rule": `${b.colors.text}24`,
    "--brand-muted": b.colors.muted,
    "--brand-text-muted": b.colors.textMuted,
    "--brand-on-primary-muted": b.colors.onPrimaryMuted,
    "--gv-font-display": `var(--font-${b.typography.display})`,
    "--gv-font-body": `var(--font-${b.typography.body})`,
  } as React.CSSProperties;

  const save = () =>
    start(async () => {
      const r = await saveBrandingAction(b);
      if (!r.ok) return void toast.error(r.error);
      toast.success("Branding saved and applied");
      router.refresh();
    });

  const img = (key: MediaKey, label: string, hint?: string) => (
    <ImageField label={label} hint={hint} kind="branding" moduleId={null} value={b[key]} preview={media[key] ?? null} onChange={(id, m) => { set(key, id); setMedia((x) => ({ ...x, [key]: m })); }} />
  );

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="space-y-6">
        <section className="grid gap-4 rounded-md border border-rule bg-surface p-5 sm:grid-cols-2">
          <h2 className="text-xl sm:col-span-2">Identity</h2>
          <Field label="Application name"><Input value={b.appName} onChange={(e) => set("appName", e.target.value)} /></Field>
          <Field label="Brand name"><Input value={b.brandName} onChange={(e) => set("brandName", e.target.value)} /></Field>
          <Field label="Tagline"><Input value={b.tagline} onChange={(e) => set("tagline", e.target.value)} /></Field>
          <Field label="Gujarati name"><Input lang="gu" value={b.gujaratiName} onChange={(e) => set("gujaratiName", e.target.value)} className="font-gujarati" /></Field>
          <Field label="PWA display name"><Input value={b.pwaName} onChange={(e) => set("pwaName", e.target.value)} /></Field>
          <Field label="PWA short name" hint="Shown under the home-screen icon (≤12 chars)"><Input value={b.pwaShortName} maxLength={12} onChange={(e) => set("pwaShortName", e.target.value)} /></Field>
          <Field label="Welcome headline" className="sm:col-span-2"><Input value={b.welcomeHeadline} onChange={(e) => set("welcomeHeadline", e.target.value)} /></Field>
          <Field label="Welcome text" className="sm:col-span-2"><Textarea rows={2} value={b.welcomeText} onChange={(e) => set("welcomeText", e.target.value)} /></Field>
        </section>

        <section className="grid gap-5 rounded-md border border-rule bg-surface p-5 sm:grid-cols-2">
          <h2 className="text-xl sm:col-span-2">Logos & icons</h2>
          {img("logo", "Main logo", "Leave empty to use the Gruhvaa arch lockup")}
          {img("loginLogo", "Login logo", "Shown on the green welcome panel")}
          {img("favicon", "Favicon", "Square PNG, 512px recommended")}
          {img("pwaIcon", "PWA app icon", "Square PNG, 512px+, safe area for maskable")}
          {img("loginBackground", "Login background")}
        </section>

        <section className="rounded-md border border-rule bg-surface p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl">Colours</h2>
            <Button size="sm" variant="ghost" onClick={() => set("colors", BRANDING_DEFAULTS.colors)}><RotateCcw /> Website defaults</Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(COLOR_LABELS) as (keyof Branding["colors"])[]).map((k) => (
              <label key={k} className="flex items-center gap-3 text-sm">
                <input type="color" value={b.colors[k]} onChange={(e) => set("colors", { ...b.colors, [k]: e.target.value })} className="size-10 shrink-0 cursor-pointer rounded border border-rule" />
                <span className="min-w-0 flex-1">{COLOR_LABELS[k]}<span className="block font-mono text-xs text-ink-muted">{b.colors[k]}</span></span>
              </label>
            ))}
          </div>
        </section>

        <section className="grid gap-4 rounded-md border border-rule bg-surface p-5 sm:grid-cols-3">
          <h2 className="text-xl sm:col-span-3">Typography</h2>
          <Field label="Headings">
            <NativeSelect value={b.typography.display} onChange={(e) => set("typography", { ...b.typography, display: e.target.value as Branding["typography"]["display"] })}>
              {Object.entries(DISPLAY_FONTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Interface text">
            <NativeSelect value={b.typography.body} onChange={(e) => set("typography", { ...b.typography, body: e.target.value as Branding["typography"]["body"] })}>
              {Object.entries(BODY_FONTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </NativeSelect>
          </Field>
          <Field label={`Text scale (${Math.round(b.typography.scale * 100)}%)`}>
            <input type="range" min={0.85} max={1.2} step={0.05} value={b.typography.scale} onChange={(e) => set("typography", { ...b.typography, scale: Number(e.target.value) })} className="mt-3 w-full accent-[var(--brand-accent)]" />
          </Field>
        </section>

        <section className="grid gap-4 rounded-md border border-rule bg-surface p-5 sm:grid-cols-2">
          <h2 className="text-xl sm:col-span-2">Footer & contact</h2>
          <Field label="Footer text" className="sm:col-span-2"><Textarea rows={2} value={b.footer.text} onChange={(e) => set("footer", { ...b.footer, text: e.target.value })} /></Field>
          <Field label="WhatsApp pre-filled message" className="sm:col-span-2" hint="Opens in WhatsApp ready to send when a client taps WhatsApp.">
            <Textarea rows={2} value={b.footer.whatsappMessage} onChange={(e) => set("footer", { ...b.footer, whatsappMessage: e.target.value })} />
          </Field>
          {(["phone", "email", "whatsapp", "instagram", "website"] as const).map((k) => (
            <Field key={k} label={k[0].toUpperCase() + k.slice(1)}><Input value={b.footer[k]} onChange={(e) => set("footer", { ...b.footer, [k]: e.target.value })} /></Field>
          ))}
        </section>
      </div>

      {/* Live preview */}
      <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
        <p className="eyebrow">Live preview</p>
        <div style={previewVars} className="overflow-hidden rounded-lg border border-rule bg-bg font-sans text-ink">
          <div className="bg-primary px-5 py-6 text-bg">
            <div className="flex items-center justify-between">
              {media.loginLogo || media.logo ? (
                <MediaImage media={media.loginLogo ?? media.logo} alt="" fit="contain" className="h-8 w-28 bg-transparent" sizes="120px" />
              ) : (
                <span className="inline-flex items-center gap-2"><ArchMark width={14} height={21} /><span className="font-display text-xl tracking-[0.04em]">{b.brandName}</span></span>
              )}
              <span lang="gu" className="font-gujarati text-on-primary-muted">{b.gujaratiName}</span>
            </div>
            <p className="mt-6 font-display text-2xl leading-tight">{b.welcomeHeadline}</p>
            <p className="mt-2 text-xs text-on-primary-muted">{b.welcomeText}</p>
          </div>
          <div className="space-y-4 p-5">
            <p className="text-[0.7rem] uppercase tracking-[0.14em] text-ink-muted">Good evening</p>
            <p className="font-display text-2xl">Welcome, Client</p>
            <div className="grid grid-cols-2 gap-3">
              {[0, 1].map((i) => (
                <div key={i}>
                  <div className="relative aspect-[4/5] rounded-md bg-muted">
                    <span className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-surface"><Heart className={i ? "size-3.5 fill-accent text-accent" : "size-3.5"} /></span>
                  </div>
                  <p className="mt-2 text-[0.65rem] font-medium uppercase tracking-[0.12em] text-accent-ink">GS-0{i + 1}</p>
                  <p className="text-sm">Sample material</p>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <span className="inline-flex min-h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-bg">Primary</span>
              <span className="inline-flex min-h-10 items-center rounded-md border-[1.5px] border-primary px-4 text-sm font-medium">Outline</span>
            </div>
          </div>
          <div className="border-t border-rule bg-surface px-5 py-3 text-xs text-ink-muted">{b.footer.text}</div>
        </div>
        <Button size="lg" className="w-full" loading={pending} onClick={save}>Save & apply</Button>
      </aside>
    </div>
  );
}
