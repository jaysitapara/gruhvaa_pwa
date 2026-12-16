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
  // Website app icon (64×64 artboard): green tile, rx 14, limestone mark stroke 10, brass dot r 7.
  // Maskable/apple: full-bleed square (no rx); the mark already sits inside the 80% safe zone.
  const c = b.colors;
  const rx = spec.maskable ? 0 : 14;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${rx}" fill="${c.primary}"/><g transform="translate(18.5 12) scale(0.3509)"><g transform="translate(-12 -12)"><path d="M80 64 V50 A30 30 0 0 0 20 50 V122 H80 V84 H58" fill="none" stroke="${c.background}" stroke-width="10" stroke-linecap="square" stroke-linejoin="miter"/><circle cx="50" cy="104" r="7" fill="${c.accent}"/></g></g></svg>`;
  const s = spec.size;
  return new ImageResponse(
    (
      // eslint-disable-next-line @next/next/no-img-element -- rendered by ImageResponse, not the browser
      <img src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} width={s} height={s} alt="" />
    ),
    { width: s, height: s, headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" } },
  );
}
