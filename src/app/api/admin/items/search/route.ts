import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/api";
import { searchItemsForPicker } from "@/services/admin-queries";

export const GET = adminRoute("items:search", async (req) => {
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").trim();
  if (q.length < 1) return NextResponse.json([]);
  return NextResponse.json(await searchItemsForPicker(q, sp.get("exclude") ?? undefined));
});
