import { ImageResponse } from "next/og";
import { getBranding } from "@/services/branding";
import { optimizedUrl } from "@/lib/media/url";

const VARIANTS: Record<string, { size: number; maskable?: boolean; key: "favicon" | "pwaIcon" }> = {
  favicon: { size: 64, key: "favicon" },
  "192": { size: 192, key: "pwaIcon" },
  "512": { size: 512, key: "pwaIcon" },
  "maskable-512": { size: 512, maskable: true, key: "pwaIcon" },
  apple: { size: 180, maskable: true, key: "pwaIcon" },
};

/**
 * App icons. If the admin uploaded a favicon / PWA icon it is served (resized by Next);
 * otherwise the Gruhvaa arch mark is rendered in the current brand colours.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ variant: string }> }) {
  const { variant } = await ctx.params;
  const spec = VARIANTS[variant];
  if (!spec) return new Response("Not found", { status: 404 });
  const b = await getBranding();
  const uploaded = b.media[spec.key] ?? (spec.key === "favicon" ? b.media.pwaIcon : undefined);

  if (uploaded?.url) {
    return Response.redirect(new URL(optimizedUrl(uploaded, spec.size)!, _req.url), 302);
  }

  const s = spec.size;
  const inset = spec.maskable ? 0.2 : 0.14;
  const markH = s * (1 - inset * 2);
  const markW = (markH * 76) / 114;
  return new ImageResponse(
    (
      <div style={{ width: s, height: s, display: "flex", alignItems: "center", justifyContent: "center", background: b.colors.primary, borderRadius: spec.maskable ? 0 : s * 0.22 }}>
        <svg width={markW} height={markH} viewBox="12 12 76 114">
          <path d="M80 64 V50 A30 30 0 0 0 20 50 V122 H80 V84 H58" fill="none" stroke={b.colors.background} strokeWidth="9" strokeLinecap="square" strokeLinejoin="miter" />
          <circle cx="50" cy="104" r="6.75" fill={b.colors.accent} />
        </svg>
      </div>
    ),
    { width: s, height: s, headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" } },
  );
}
