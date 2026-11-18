import { NextResponse, type NextRequest } from "next/server";
import { Types } from "mongoose";
import { getCurrentUser } from "@/lib/auth/session";
import { listItems } from "@/services/catalog";
import { parseGalleryParams } from "@/lib/catalog-params";
import { connectDB } from "@/lib/db/connect";
import { ModuleModel, SubmoduleModel } from "@/models";
import type { FieldDefinition } from "@/types/fields";

/** Paginated item cards for progressive loading in galleries. Users only. */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  const sp = req.nextUrl.searchParams;
  const moduleId = sp.get("module");
  const submoduleId = sp.get("submodule");
  if (!moduleId || !Types.ObjectId.isValid(moduleId)) return NextResponse.json({ error: "module required" }, { status: 400 });
  if (submoduleId && !Types.ObjectId.isValid(submoduleId)) return NextResponse.json({ error: "invalid submodule" }, { status: 400 });

  await connectDB();
  const mod = await ModuleModel.findOne({ _id: moduleId, isActive: true, deletedAt: null }).select("fields").lean();
  if (!mod) return NextResponse.json({ error: "Not found" }, { status: 404 });
  let categoryId: string | null = null;
  if (submoduleId) {
    const sub = await SubmoduleModel.findOne({ _id: submoduleId, module: moduleId, isActive: true, deletedAt: null }).select("categories").lean();
    if (!sub) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const cat = sp.get("category");
    if (cat) categoryId = String(sub.categories.find((c) => c.slug === cat)?._id ?? "") || null;
  }
  const gp = parseGalleryParams(sp);
  const data = await listItems(
    { moduleId, submoduleId: submoduleId ?? undefined, categoryId, q: gp.q, sort: gp.sort, page: gp.page, filters: gp.filters },
    user.id,
    (mod.fields ?? []) as FieldDefinition[],
  );
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
