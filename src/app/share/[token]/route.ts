import { NextResponse } from "next/server";
import { resolveShareToken } from "@/services/shares";
import { renderSelectionPdf, pdfResponseHeaders } from "@/services/selection-pdf";
import { rateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

/** Public, token-based link to a client's selection PDF (sent to the studio over WhatsApp). */
export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = await rateLimit("share-pdf", ip, 30, 300);
  if (!rl.ok) return new NextResponse("Too many requests", { status: 429 });
  try {
    const client = await resolveShareToken(token);
    if (!client) return new NextResponse("This link has expired or was revoked.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    const pdf = await renderSelectionPdf({ id: client.userId, name: client.name, mobile: client.mobile, city: client.city });
    if (!pdf) return new NextResponse("This selection is empty.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    return new NextResponse(new Uint8Array(pdf), { headers: { ...pdfResponseHeaders("gruhvaa-selection"), "X-Robots-Tag": "noindex" } });
  } catch (err) {
    logger.error("pdf:share", err);
    return new NextResponse("Could not generate the PDF.", { status: 500 });
  }
}
