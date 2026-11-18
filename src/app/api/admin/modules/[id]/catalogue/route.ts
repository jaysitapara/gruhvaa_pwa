import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/api";
import { objectId } from "@/lib/validation/schemas";
import { getBranding } from "@/services/branding";
import { moduleCatalogueGroups } from "@/services/reports";
import { renderReport } from "@/lib/pdf/report";
import { formatDate } from "@/lib/utils";

export const runtime = "nodejs";

export const GET = adminRoute<{ params: Promise<{ id: string }> }>("pdf:catalogue", async (_req, _admin, ctx) => {
  const id = objectId.parse((await ctx.params).id);
  const [branding, data] = await Promise.all([getBranding(), moduleCatalogueGroups(id)]);
  if (!data.count) return NextResponse.json({ error: "This module has no active items yet." }, { status: 404 });
  const pdf = await renderReport({
    branding,
    title: `${data.moduleName} Catalogue`,
    meta: [
      { label: "Module", value: data.moduleName },
      { label: "Items", value: String(data.count) },
      { label: "Generated", value: formatDate(new Date()) },
    ],
    groups: data.groups,
  });
  return new NextResponse(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="catalogue.pdf"`, "Cache-Control": "private, no-store" } });
});
