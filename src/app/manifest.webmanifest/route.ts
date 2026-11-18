import { getBranding } from "@/services/branding";

// Must reflect Admin → Branding at request time, not build time.
export const dynamic = "force-dynamic";

/** Dynamic manifest — name, colours and icons come from Admin → Branding. */
export async function GET() {
  const b = await getBranding();
  const v = b.updatedAt ? new Date(b.updatedAt).getTime() : 1;
  const manifest = {
    id: "/",
    name: b.pwaName,
    short_name: b.pwaShortName,
    description: b.tagline,
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: b.colors.background,
    theme_color: b.colors.theme,
    lang: "en-IN",
    categories: ["lifestyle", "design", "shopping"],
    icons: [
      { src: `/icons/192?v=${v}`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `/icons/512?v=${v}`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `/icons/maskable-512?v=${v}`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Search", url: "/search", icons: [{ src: `/icons/192?v=${v}`, sizes: "192x192" }] },
      { name: "My Likes", url: "/likes", icons: [{ src: `/icons/192?v=${v}`, sizes: "192x192" }] },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=300, must-revalidate" },
  });
}
