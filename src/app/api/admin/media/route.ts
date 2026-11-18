import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/api";
import { adminMedia } from "@/services/admin-queries";

/** Media library listing for pickers. */
export const GET = adminRoute("media:list", async (req) => {
  const sp = new URL(req.url).searchParams;
  const data = await adminMedia({ module: sp.get("module") ?? undefined, q: sp.get("q") ?? undefined, usage: sp.get("usage") ?? undefined, page: Number(sp.get("page") ?? 1) || 1 });
  return NextResponse.json(data);
});
