import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { ItemModel, LikeModel, MediaModel, ModuleModel, SubmoduleModel } from "@/models";
import type { ReportGroup, ReportItem } from "@/lib/pdf/report";
import type { FieldDefinition } from "@/types/fields";

type LeanItem = { _id: Types.ObjectId; code: string; name: string; module: Types.ObjectId; submodule: Types.ObjectId; images?: { media: Types.ObjectId; isMain?: boolean }[]; attributes?: Record<string, unknown> };

async function buildItems(items: LeanItem[], fieldsByModule: Map<string, FieldDefinition[]>): Promise<Map<string, ReportItem>> {
  const mainIds = items.map((i) => (i.images?.find((x) => x.isMain) ?? i.images?.[0])?.media).filter((x): x is Types.ObjectId => !!x);
  const media = new Map((await MediaModel.find({ _id: { $in: mainIds } }).select("provider url").lean()).map((m) => [String(m._id), { provider: m.provider, url: m.url }]));
  const out = new Map<string, ReportItem>();
  for (const it of items) {
    const main = (it.images?.find((x) => x.isMain) ?? it.images?.[0])?.media;
    const fields = fieldsByModule.get(String(it.module)) ?? [];
    const details = fields
      .filter((f) => f.showInCard || f.filterable)
      .map((f) => {
        const v = it.attributes?.[f.key];
        const value = Array.isArray(v) ? v.join(", ") : v === undefined || v === null || v === "" ? "" : String(v);
        return { label: f.label, value: value && f.unit ? `${value} ${f.unit}` : value };
      })
      .filter((d) => d.value);
    out.set(String(it._id), { code: it.code, name: it.name, image: main ? media.get(String(main)) ?? null : null, details });
  }
  return out;
}

/** Material Selection report from a user's actual likes. */
export async function likesReportGroups(userId: string, moduleId?: string | null): Promise<{ groups: ReportGroup[]; count: number }> {
  await connectDB();
  const filter: Record<string, unknown> = { user: userId };
  if (moduleId && Types.ObjectId.isValid(moduleId)) filter.module = new Types.ObjectId(moduleId);
  const likes = await LikeModel.find(filter).sort({ createdAt: 1 }).select("item").lean();
  const items = (await ItemModel.find({ _id: { $in: likes.map((l) => l.item) }, deletedAt: null, isActive: true }).select("code name module submodule images attributes").lean()) as unknown as LeanItem[];
  return { groups: await group(items), count: items.length };
}

/** Catalogue of a whole module (admin). */
export async function moduleCatalogueGroups(moduleId: string): Promise<{ groups: ReportGroup[]; count: number; moduleName: string }> {
  await connectDB();
  const mod = await ModuleModel.findById(moduleId).select("name").lean();
  const items = (await ItemModel.find({ module: moduleId, deletedAt: null, isActive: true }).sort({ order: 1 }).limit(2000).select("code name module submodule images attributes").lean()) as unknown as LeanItem[];
  return { groups: await group(items), count: items.length, moduleName: mod?.name ?? "Module" };
}

async function group(items: LeanItem[]): Promise<ReportGroup[]> {
  if (!items.length) return [];
  const [mods, subs] = await Promise.all([
    ModuleModel.find({ _id: { $in: [...new Set(items.map((i) => String(i.module)))] } }).sort({ order: 1 }).select("name fields").lean(),
    SubmoduleModel.find({ _id: { $in: [...new Set(items.map((i) => String(i.submodule)))] } }).sort({ order: 1 }).select("name module").lean(),
  ]);
  const fieldsByModule = new Map(mods.map((m) => [String(m._id), (m.fields ?? []) as FieldDefinition[]]));
  const cards = await buildItems(items, fieldsByModule);
  return mods
    .map((m) => ({
      title: m.name,
      sections: subs
        .filter((s) => String(s.module) === String(m._id))
        .map((s) => ({ title: s.name, items: items.filter((i) => String(i.submodule) === String(s._id)).map((i) => cards.get(String(i._id))!) }))
        .filter((s) => s.items.length),
    }))
    .filter((g) => g.sections.length);
}

/* ── "My Home Selection" (client-facing; also exported from Admin → Clients) ── */

export async function myHomeReport(userId: string) {
  await connectDB();
  const likes = await LikeModel.find({ user: userId }).sort({ createdAt: 1 }).select("item note status").lean();
  const likeByItem = new Map(likes.map((l) => [String(l.item), l]));
  const items = (await ItemModel.find({ _id: { $in: likes.map((l) => l.item) }, deletedAt: null, isActive: true })
    .select("code name module submodule images attributes tier")
    .lean()) as unknown as (LeanItem & { tier?: string | null })[];
  if (!items.length) return { groups: [] as ReportGroup[], count: 0, rooms: 0 };

  const [rooms, subs] = await Promise.all([
    ModuleModel.find({ _id: { $in: [...new Set(items.map((i) => String(i.module)))] } }).sort({ order: 1, name: 1 }).select("name fields").lean(),
    SubmoduleModel.find({ _id: { $in: [...new Set(items.map((i) => String(i.submodule)))] } }).sort({ order: 1, name: 1 }).select("name module materialGuide").lean(),
  ]);
  const cards = await buildItems(items, new Map(rooms.map((m) => [String(m._id), (m.fields ?? []) as FieldDefinition[]])));
  const groups: ReportGroup[] = rooms
    .map((r) => ({
      title: r.name,
      sections: subs
        .filter((s) => String(s.module) === String(r._id))
        .map((s) => {
          const g = s.materialGuide;
          const material = [g?.shortTag, g?.serviceLife?.display].filter(Boolean).join(" · ");
          return {
            title: s.name,
            items: items
              .filter((i) => String(i.submodule) === String(s._id))
              .map((i) => {
                const like = likeByItem.get(String(i._id));
                return { ...cards.get(String(i._id))!, tier: i.tier ?? null, material, note: like?.note ?? "", status: like?.status ?? "shortlisted" };
              }),
          };
        })
        .filter((s) => s.items.length),
    }))
    .filter((g) => g.sections.length);
  return { groups, count: items.length, rooms: groups.length };
}
