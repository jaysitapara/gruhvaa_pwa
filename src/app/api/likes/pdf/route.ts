import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getBranding } from "@/services/branding";
import { likesReportGroups } from "@/services/reports";
import { renderReport } from "@/lib/pdf/report";
import { rateLimit } from "@/lib/rate-limit";
import { formatDate } from "@/lib/utils";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

/** "Material Selection" PDF generated only from the user's actual saved items. */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  const rl = await rateLimit("pdf", user.id, 10, 300);
  if (!rl.ok) return NextResponse.json({ error: "Please wait a moment before generating another PDF." }, { status: 429 });
  try {
    const [branding, { groups, count }] = await Promise.all([getBranding(), likesReportGroups(user.id, req.nextUrl.searchParams.get("module"))]);
    if (!count) return NextResponse.json({ error: "You have no saved items yet." }, { status: 404 });
    const pdf = await renderReport({
      branding,
      title: "Material Selection",
      subtitle: `Prepared for ${user.name}`,
      meta: [
        { label: "Client", value: user.name },
        { label: "Mobile", value: `+${user.mobile}` },
        { label: "Date", value: formatDate(new Date()) },
        { label: "Items", value: String(count) },
      ],
      groups,
      note: "This selection lists items saved in your Gruhvaa account. Final specifications, availability and pricing are confirmed by the studio.",
    });
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="gruhvaa-selection-${new Date().toISOString().slice(0, 10)}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    logger.error("pdf:likes", err);
    return NextResponse.json({ error: "Could not generate the PDF." }, { status: 500 });
  }
}
