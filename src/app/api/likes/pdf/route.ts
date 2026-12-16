import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { renderSelectionPdf, pdfResponseHeaders } from "@/services/selection-pdf";
import { rateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

/** "My Home Selection" PDF, generated only from the signed-in client's shortlist. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  const rl = await rateLimit("pdf", user.id, 10, 300);
  if (!rl.ok) return NextResponse.json({ error: "Please wait a moment before generating another PDF." }, { status: 429 });
  try {
    const pdf = await renderSelectionPdf({ id: user.id, name: user.name, mobile: user.mobile, city: user.city });
    if (!pdf) return NextResponse.json({ error: "You have no saved items yet." }, { status: 404 });
    return new NextResponse(new Uint8Array(pdf), { headers: pdfResponseHeaders("gruhvaa-my-home") });
  } catch (err) {
    logger.error("pdf:likes", err);
    return NextResponse.json({ error: "Could not generate the PDF." }, { status: 500 });
  }
}
