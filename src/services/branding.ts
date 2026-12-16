import "server-only";
import { cache } from "react";
import { Types } from "mongoose";
import { connectDB, isDbConfigured } from "@/lib/db/connect";
import { AppSettingsModel, MediaModel } from "@/models";
import { BRANDING_DEFAULTS } from "@/config/branding-defaults";
import { brandingSchema, type Branding } from "@/lib/validation/schemas";
import { logger } from "@/lib/logger";
import type { MediaLike } from "@/lib/media/url";

export type ResolvedBranding = Branding & {
  media: Partial<Record<"logo" | "loginLogo" | "favicon" | "pwaIcon" | "loginBackground", MediaLike>>;
  updatedAt: string | null;
};

const MEDIA_KEYS = ["logo", "loginLogo", "favicon", "pwaIcon", "loginBackground"] as const;

// Short process-level cache; invalidated on save. Keeps branding off the hot path.
const g = globalThis as unknown as { __gvBranding?: { value: ResolvedBranding; at: number } };
const TTL = 60_000;

export function invalidateBrandingCache() {
  g.__gvBranding = undefined;
}

function mergeDefaults(value: unknown): Branding {
  const v = (value ?? {}) as Partial<Branding>;
  const merged = {
    ...BRANDING_DEFAULTS,
    ...v,
    colors: { ...BRANDING_DEFAULTS.colors, ...(v.colors ?? {}) },
    typography: { ...BRANDING_DEFAULTS.typography, ...(v.typography ?? {}) },
    footer: { ...BRANDING_DEFAULTS.footer, ...(v.footer ?? {}) },
  };
  const parsed = brandingSchema.safeParse(merged);
  return parsed.success ? parsed.data : BRANDING_DEFAULTS;
}

async function load(): Promise<ResolvedBranding> {
  if (!isDbConfigured()) return { ...BRANDING_DEFAULTS, media: {}, updatedAt: null };
  try {
    await connectDB();
    const doc = await AppSettingsModel.findOne({ key: "branding" }).lean();
    const branding = mergeDefaults(doc?.value);
    const ids = MEDIA_KEYS.map((k) => branding[k]).filter((id): id is string => !!id && Types.ObjectId.isValid(id));
    const media = ids.length ? await MediaModel.find({ _id: { $in: ids } }).select("provider url width height alt").lean() : [];
    const byId = new Map(media.map((m) => [String(m._id), { _id: String(m._id), provider: m.provider, url: m.url, width: m.width, height: m.height, alt: m.alt }]));
    const resolved: ResolvedBranding["media"] = {};
    for (const k of MEDIA_KEYS) {
      const id = branding[k];
      if (id && byId.has(id)) resolved[k] = byId.get(id)!;
    }
    return { ...branding, media: resolved, updatedAt: doc?.updatedAt ? new Date(doc.updatedAt).toISOString() : null };
  } catch (err) {
    logger.warn("branding:load", err);
    return { ...BRANDING_DEFAULTS, media: {}, updatedAt: null };
  }
}

export const getBranding = cache(async (): Promise<ResolvedBranding> => {
  const hit = g.__gvBranding;
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const value = await load();
  g.__gvBranding = { value, at: Date.now() };
  return value;
});

export async function saveBranding(input: Branding, adminId: string) {
  await connectDB();
  const previous = mergeDefaults((await AppSettingsModel.findOne({ key: "branding" }).lean())?.value);
  await AppSettingsModel.updateOne(
    { key: "branding" },
    { $set: { value: input, updatedBy: adminId } },
    { upsert: true },
  );
  // Maintain media usage references for branding assets.
  for (const k of MEDIA_KEYS) {
    const before = previous[k];
    const after = input[k];
    if (before === after) continue;
    if (before) await MediaModel.updateOne({ _id: before }, { $pull: { usage: { kind: "branding", field: k } } });
    if (after) await MediaModel.updateOne({ _id: after }, { $addToSet: { usage: { kind: "branding", ref: new Types.ObjectId(adminId), field: k } } });
  }
  invalidateBrandingCache();
}

/** CSS custom properties applied at the root. All components read these tokens. */
export function brandingCssVars(b: Branding) {
  const c = b.colors;
  return [
    `--brand-primary:${c.primary}`,
    `--brand-primary-deep:${c.primaryDeep}`,
    `--brand-accent:${c.accent}`,
    `--brand-accent-ink:${c.accentInk}`,
    `--brand-bg:${c.background}`,
    `--brand-surface:${c.surface}`,
    `--brand-surface-alt:${c.surfaceAlt}`,
    `--brand-text:${c.text}`,
    `--brand-muted:${c.muted}`,
    `--brand-text-muted:${c.textMuted}`,
    `--brand-on-primary-muted:${c.onPrimaryMuted}`,
    `--brand-rule:${c.text}24`,
    `--font-scale:${b.typography.scale}`,
    `--gv-font-display:var(--font-${b.typography.display})`,
    `--gv-font-body:var(--font-${b.typography.body})`,
  ].join(";");
}
