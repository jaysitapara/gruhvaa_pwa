import "server-only";
import { Types, type PipelineStage } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { ItemModel, LikeModel, MediaModel, ModuleModel, SubmoduleModel, UserModel } from "@/models";
import { escapeRegex } from "@/lib/utils";
import type { MediaLike } from "@/lib/media/url";
import type { FieldDefinition, Attributes } from "@/types/fields";
import type { MaterialGuide, MaterialGuideOverride } from "@/lib/validation/schemas";
import type { CategoryDTO, FacetDTO, ItemCardDTO, ItemDetailDTO, ModuleCardDTO, Paginated, SubmoduleCardDTO } from "@/types/dto";

/* ────────────────────────────────────────────────────────────
 * Read-side services for the user application. Every query
 * enforces visibility: active + not soft-deleted, all the way up
 * the module → submodule → item chain.
 * ──────────────────────────────────────────────────────────── */

const LIVE = { isActive: true, deletedAt: null } as const;
export const PAGE_SIZE = 24;
export const ITEM_CARD_FIELDS = "name code images attributes module submodule tier isGruhvaaPick";

type Lean = Record<string, unknown> & { _id: Types.ObjectId };

async function mediaMap(ids: (Types.ObjectId | string | null | undefined)[]) {
  const unique = [...new Set(ids.filter(Boolean).map(String))];
  if (!unique.length) return new Map<string, MediaLike>();
  const docs = await MediaModel.find({ _id: { $in: unique } }).select("provider url width height alt").lean();
  return new Map(docs.map((m) => [String(m._id), { _id: String(m._id), provider: m.provider, url: m.url, width: m.width, height: m.height, alt: m.alt } as MediaLike]));
}

function mainImageId(images: { media: Types.ObjectId; isMain?: boolean; order?: number }[] | undefined) {
  if (!images?.length) return null;
  return (images.find((i) => i.isMain) ?? [...images].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))[0]).media;
}

function stringifyAttr(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (Array.isArray(v)) return v.length ? v.join(", ") : null;
  if (typeof v === "boolean") return v ? "Yes" : null;
  return String(v);
}

/* ── Modules ──────────────────────────────────────────────── */

export async function listModules(opts?: { featuredOnly?: boolean }): Promise<ModuleCardDTO[]> {
  await connectDB();
  const filter: Record<string, unknown> = { ...LIVE };
  if (opts?.featuredOnly) filter.isFeatured = true;
  const mods = await ModuleModel.find(filter).sort({ order: 1, name: 1 }).lean();
  const media = await mediaMap(mods.map((m) => m.coverImage));
  return mods.map((m) => ({
    _id: String(m._id),
    name: m.name,
    slug: m.slug,
    code: m.code,
    description: m.description ?? "",
    icon: m.icon ?? "LayoutGrid",
    cover: m.coverImage ? media.get(String(m.coverImage)) ?? null : null,
    submoduleCount: m.counts?.submodules ?? 0,
    itemCount: m.counts?.items ?? 0,
    isFeatured: !!m.isFeatured,
  }));
}

export async function getModuleBySlug(slug: string) {
  await connectDB();
  const m = await ModuleModel.findOne({ slug, ...LIVE }).lean();
  if (!m) return null;
  const media = await mediaMap([m.coverImage]);
  return {
    _id: String(m._id),
    name: m.name,
    slug: m.slug,
    code: m.code,
    description: m.description ?? "",
    icon: m.icon ?? "LayoutGrid",
    cover: m.coverImage ? media.get(String(m.coverImage)) ?? null : null,
    fields: (m.fields ?? []) as FieldDefinition[],
    settings: { cardAspect: m.settings?.cardAspect ?? "portrait", showCodes: m.settings?.showCodes ?? true, allowLikes: m.settings?.allowLikes ?? true },
    submoduleCount: m.counts?.submodules ?? 0,
    itemCount: m.counts?.items ?? 0,
  };
}

/* ── Submodules ───────────────────────────────────────────── */

export async function listSubmodules(moduleId: string, q?: string, opts: { commonOnly?: boolean } = {}): Promise<SubmoduleCardDTO[]> {
  await connectDB();
  const mod = await ModuleModel.findById(moduleId).select("slug name").lean();
  if (!mod) return [];
  const filter: Record<string, unknown> = { module: moduleId, ...LIVE };
  if (opts.commonOnly) filter.isCommon = true;
  if (q) {
    const re = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ name: re }, { description: re }, { "categories.name": re }];
  }
  const subs = await SubmoduleModel.find(filter).sort({ order: 1, name: 1 }).lean();
  const media = await mediaMap(subs.map((s) => s.image));
  return subs.map((s) => ({
    _id: String(s._id),
    name: s.name,
    slug: s.slug,
    code: s.code,
    description: s.description ?? "",
    image: s.image ? media.get(String(s.image)) ?? null : null,
    itemCount: s.itemCount ?? 0,
    categoryCount: (s.categories ?? []).filter((c) => c.isActive !== false).length,
    module: { slug: mod.slug, name: mod.name },
    ...subFlags(s),
  }));
}

function subFlags(s: { materialGuide?: MaterialGuide | null; isCommon?: boolean; isGruhvaaPick?: boolean }) {
  return { shortTag: s.materialGuide?.shortTag ?? "", isCommon: s.isCommon !== false, isGruhvaaPick: !!s.isGruhvaaPick };
}

/** Full guide for a type, plus a variety's override merged on top. */
export function mergeGuide(base: MaterialGuide | null | undefined, override?: MaterialGuideOverride | null): MaterialGuide | null {
  if (!base && !override) return null;
  const b: MaterialGuide = base ?? { recommendedMaterials: [], alternatives: [], bestFor: "", serviceLife: { display: "", note: "" }, selectionNotes: [], shortTag: "" };
  if (!override) return b;
  return {
    recommendedMaterials: override.recommendedMaterials?.length ? override.recommendedMaterials : b.recommendedMaterials,
    alternatives: override.alternatives?.length ? override.alternatives : b.alternatives,
    bestFor: override.bestFor || b.bestFor,
    serviceLife: override.serviceLife?.display || override.serviceLife?.note ? { display: override.serviceLife.display || b.serviceLife.display, note: override.serviceLife.note || b.serviceLife.note } : b.serviceLife,
    selectionNotes: override.selectionNotes?.length ? override.selectionNotes : b.selectionNotes,
    shortTag: override.shortTag || b.shortTag,
  };
}

/** Room page: item types split into common and the rest, with counts. */
export async function roomTypeCounts(moduleId: string) {
  await connectDB();
  const [common, all] = await Promise.all([
    SubmoduleModel.countDocuments({ module: moduleId, ...LIVE, isCommon: true }),
    SubmoduleModel.countDocuments({ module: moduleId, ...LIVE }),
  ]);
  return { common, all };
}

/** Home "Gruhvaa Picks": the studio's chosen item types (one per room) and picked designs. */
export async function gruhvaaPicks(userId: string | null) {
  await connectDB();
  const live = await liveParentIds();
  const [subs, itemDocs] = await Promise.all([
    SubmoduleModel.find({ ...LIVE, isGruhvaaPick: true, module: { $in: live.modules } }).lean(),
    ItemModel.find({ ...LIVE, isGruhvaaPick: true, module: { $in: live.modules }, submodule: { $in: live.submodules } }).sort({ order: 1, createdAt: -1 }).limit(16).select(ITEM_CARD_FIELDS).lean(),
  ]);
  const mods = await ModuleModel.find({ _id: { $in: subs.map((s) => s.module) } }).select("slug name order").lean();
  const modById = new Map(mods.map((m) => [String(m._id), m]));
  const media = await mediaMap(subs.map((s) => s.image));
  const types: SubmoduleCardDTO[] = subs
    .filter((s) => modById.has(String(s.module)))
    .sort((a, b) => (modById.get(String(a.module))!.order ?? 0) - (modById.get(String(b.module))!.order ?? 0))
    .map((s) => {
      const m = modById.get(String(s.module))!;
      return {
        _id: String(s._id),
        name: s.name,
        slug: s.slug,
        code: s.code,
        description: s.description ?? "",
        image: s.image ? media.get(String(s.image)) ?? null : null,
        itemCount: s.itemCount ?? 0,
        categoryCount: (s.categories ?? []).length,
        module: { slug: m.slug, name: m.name },
        ...subFlags(s),
      };
    });
  return { types, items: await toItemCards(itemDocs as unknown as Lean[], userId) };
}

export async function getSubmoduleBySlug(moduleId: string, slug: string) {
  await connectDB();
  const s = await SubmoduleModel.findOne({ module: moduleId, slug, ...LIVE }).lean();
  if (!s) return null;
  const media = await mediaMap([s.image]);
  const cats = (s.categories ?? []).filter((c) => c.isActive !== false).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const counts = await ItemModel.aggregate<{ _id: Types.ObjectId | null; n: number }>([
    { $match: { submodule: s._id, ...LIVE } },
    { $group: { _id: "$category", n: { $sum: 1 } } },
  ]);
  const byCat = new Map(counts.map((c) => [String(c._id), c.n]));
  // Representative image per category: the main image of its first (curated) item.
  const firstImages = await ItemModel.aggregate<{ _id: Types.ObjectId; media: Types.ObjectId }>([
    { $match: { submodule: s._id, ...LIVE, category: { $ne: null }, "images.0": { $exists: true } } },
    { $sort: { isFeatured: -1, order: 1, createdAt: 1 } },
    { $group: { _id: "$category", images: { $first: "$images" } } },
    { $project: { media: { $ifNull: [{ $first: { $filter: { input: "$images", cond: "$$this.isMain" } } }, { $first: "$images" }] } } },
    { $project: { media: "$media.media" } },
  ]);
  const catMedia = await mediaMap(firstImages.map((f) => f.media));
  const catImage = new Map(firstImages.map((f) => [String(f._id), catMedia.get(String(f.media)) ?? null]));
  return {
    _id: String(s._id),
    name: s.name,
    slug: s.slug,
    code: s.code,
    description: s.description ?? "",
    image: s.image ? media.get(String(s.image)) ?? null : null,
    itemCount: s.itemCount ?? 0,
    materialGuide: mergeGuide(s.materialGuide),
    ...subFlags(s),
    categories: cats.map((c) => ({
      _id: String(c._id),
      name: c.name,
      slug: c.slug,
      itemCount: byCat.get(String(c._id)) ?? 0,
      image: catImage.get(String(c._id)) ?? null,
      materialGuide: c.materialGuide ? mergeGuide(s.materialGuide, c.materialGuide) : null,
    })) as CategoryDTO[],
  };
}

/* ── Items ────────────────────────────────────────────────── */

export type ItemQuery = {
  moduleId?: string;
  submoduleId?: string;
  categoryId?: string | null;
  q?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
  filters?: Record<string, string[]>;
  ids?: string[];
};

const SORTS: Record<string, Record<string, 1 | -1>> = {
  featured: { isFeatured: -1, order: 1, createdAt: -1 },
  newest: { createdAt: -1 },
  name: { name: 1 },
  code: { code: 1 },
  popular: { likeCount: -1, createdAt: -1 },
};
export const SORT_OPTIONS = [
  { value: "featured", label: "Curated" },
  { value: "newest", label: "Newest" },
  { value: "popular", label: "Most liked" },
  { value: "name", label: "Name A–Z" },
  { value: "code", label: "Code" },
];

/** Active module & submodule ids – used to hide items under deactivated parents. */
async function liveParentIds() {
  const [mods, subs] = await Promise.all([
    ModuleModel.find(LIVE).select("_id").lean(),
    SubmoduleModel.find(LIVE).select("_id").lean(),
  ]);
  return { modules: mods.map((m) => m._id), submodules: subs.map((s) => s._id) };
}

function buildItemMatch(q: ItemQuery, fields: FieldDefinition[] = []) {
  const match: Record<string, unknown> = { ...LIVE };
  if (q.moduleId) match.module = new Types.ObjectId(q.moduleId);
  if (q.submoduleId) match.submodule = new Types.ObjectId(q.submoduleId);
  if (q.categoryId) match.category = new Types.ObjectId(q.categoryId);
  if (q.ids) match._id = { $in: q.ids.map((id) => new Types.ObjectId(id)) };
  if (q.q) {
    const re = new RegExp(escapeRegex(q.q.trim()), "i");
    const attrOr = fields.filter((f) => f.type === "text" || f.type === "select").map((f) => ({ [`attributes.${f.key}`]: re }));
    match.$or = [{ name: re }, { code: re }, { tags: re }, { description: re }, ...attrOr];
  }
  const allowed = new Set(fields.filter((f) => f.filterable).map((f) => f.key));
  for (const [key, values] of Object.entries(q.filters ?? {})) {
    if (!allowed.has(key) || !values.length) continue;
    match[`attributes.${key}`] = { $in: values };
  }
  return match;
}

export async function listItems(query: ItemQuery, userId?: string | null, fields: FieldDefinition[] = []): Promise<Paginated<ItemCardDTO>> {
  await connectDB();
  const pageSize = Math.min(60, query.pageSize ?? PAGE_SIZE);
  const page = Math.max(1, query.page ?? 1);
  const match = buildItemMatch(query, fields);
  if (!query.submoduleId || !query.moduleId) {
    const live = await liveParentIds();
    match.module = query.moduleId ? match.module : { $in: live.modules };
    match.submodule = query.submoduleId ? match.submodule : { $in: live.submodules };
  }
  const [docs, total] = await Promise.all([
    ItemModel.find(match)
      .sort(SORTS[query.sort ?? "featured"] ?? SORTS.featured)
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .select(ITEM_CARD_FIELDS)
      .lean(),
    ItemModel.countDocuments(match),
  ]);
  const items = await toItemCards(docs as unknown as Lean[], userId);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / pageSize)), pageSize };
}

export async function toItemCards(docs: Lean[], userId?: string | null): Promise<ItemCardDTO[]> {
  if (!docs.length) return [];
  const modIds = [...new Set(docs.map((d) => String(d.module)))];
  const subIds = [...new Set(docs.map((d) => String(d.submodule)))];
  const [mods, subs, likes] = await Promise.all([
    ModuleModel.find({ _id: { $in: modIds } }).select("slug name code fields settings").lean(),
    SubmoduleModel.find({ _id: { $in: subIds } }).select("slug name").lean(),
    userId ? LikeModel.find({ user: userId, item: { $in: docs.map((d) => d._id) } }).select("item").lean() : Promise.resolve([]),
  ]);
  const modById = new Map(mods.map((m) => [String(m._id), m]));
  const subById = new Map(subs.map((s) => [String(s._id), s]));
  const liked = new Set(likes.map((l) => String(l.item)));
  const media = await mediaMap(docs.map((d) => mainImageId(d.images as never)));
  return docs.map((d) => {
    const mod = modById.get(String(d.module));
    const sub = subById.get(String(d.submodule));
    const attrs = (d.attributes ?? {}) as Attributes;
    const badges = ((mod?.fields ?? []) as FieldDefinition[])
      .filter((f) => f.showInCard)
      .map((f) => stringifyAttr(attrs[f.key]))
      .filter((v): v is string => !!v)
      .slice(0, 2);
    const mainId = mainImageId(d.images as never);
    return {
      _id: String(d._id),
      name: String(d.name),
      code: String(d.code),
      image: mainId ? media.get(String(mainId)) ?? null : null,
      imageCount: ((d.images as unknown[]) ?? []).length,
      badges,
      module: { slug: mod?.slug ?? "", name: mod?.name ?? "", code: mod?.code ?? "" },
      submodule: { slug: sub?.slug ?? "", name: sub?.name ?? "" },
      liked: liked.has(String(d._id)),
      aspect: (mod?.settings?.cardAspect ?? "portrait") as ItemCardDTO["aspect"],
      showCode: mod?.settings?.showCodes ?? true,
      tier: (d.tier as ItemCardDTO["tier"]) ?? null,
      isGruhvaaPick: !!d.isGruhvaaPick,
    };
  });
}

/** Filters are generated from values that actually exist in the scope. */
export async function getFacets(query: ItemQuery, fields: FieldDefinition[]): Promise<FacetDTO[]> {
  const filterable = fields.filter((f) => f.filterable);
  if (!filterable.length) return [];
  await connectDB();
  const base = buildItemMatch({ ...query, filters: {}, q: undefined }, fields);
  const facetStages: Record<string, PipelineStage.FacetPipelineStage[]> = {};
  for (const f of filterable) {
    facetStages[f.key] = [
      { $project: { v: `$attributes.${f.key}` } },
      { $unwind: { path: "$v", preserveNullAndEmptyArrays: false } },
      { $match: { v: { $nin: [null, ""] } } },
      { $group: { _id: "$v", count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 40 },
    ];
  }
  const [res] = await ItemModel.aggregate<Record<string, { _id: unknown; count: number }[]>>([{ $match: base }, { $facet: facetStages }]);
  return filterable
    .map((f) => ({
      key: f.key,
      label: f.label,
      values: (res?.[f.key] ?? []).map((v) => ({ value: String(v._id), count: v.count })),
    }))
    .filter((f) => f.values.length >= 2 || (query.filters?.[f.key]?.length ?? 0) > 0);
}

export async function getItemByCode(code: string, userId?: string | null): Promise<ItemDetailDTO | null> {
  await connectDB();
  const item = await ItemModel.findOne({ code: code.toUpperCase(), ...LIVE }).lean();
  if (!item) return null;
  const [mod, sub] = await Promise.all([
    ModuleModel.findOne({ _id: item.module, ...LIVE }).lean(),
    SubmoduleModel.findOne({ _id: item.submodule, ...LIVE }).lean(),
  ]);
  if (!mod || !sub) return null;

  const imgs = [...(item.images ?? [])].sort((a, b) => Number(b.isMain) - Number(a.isMain) || (a.order ?? 0) - (b.order ?? 0));
  const media = await mediaMap([...imgs.map((i) => i.media), ...(item.variants ?? []).map((v) => v.image)]);
  const category = item.category ? (sub.categories ?? []).find((c) => String(c._id) === String(item.category)) : null;

  const relatedIds = (item.relatedItems ?? []).map(String);
  let relatedDocs = relatedIds.length
    ? await ItemModel.find({ _id: { $in: relatedIds }, ...LIVE }).select(ITEM_CARD_FIELDS).lean()
    : [];
  if (relatedDocs.length < 4) {
    const more = await ItemModel.find({ submodule: item.submodule, _id: { $nin: [item._id, ...relatedDocs.map((r) => r._id)] }, ...LIVE })
      .sort({ isFeatured: -1, order: 1 })
      .limit(8 - relatedDocs.length)
      .select(ITEM_CARD_FIELDS)
      .lean();
    relatedDocs = [...relatedDocs, ...more];
  }

  const liked = userId ? !!(await LikeModel.exists({ user: userId, item: item._id })) : false;

  return {
    _id: String(item._id),
    name: item.name,
    code: item.code,
    description: item.description ?? "",
    attributes: (item.attributes ?? {}) as Attributes,
    fields: ((mod.fields ?? []) as FieldDefinition[]).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    specifications: (item.specifications ?? []).map((s) => ({ label: s.label, value: s.value })),
    variants: (item.variants ?? []).map((v) => ({ _id: String(v._id), name: v.name, sku: v.sku ?? "", image: v.image ? media.get(String(v.image)) ?? null : null })),
    images: imgs.map((i) => ({ ...(media.get(String(i.media)) as MediaLike), alt: i.alt || item.name })).filter((m) => !!m.url),
    palette: item.palette ?? [],
    tags: item.tags ?? [],
    module: { _id: String(mod._id), slug: mod.slug, name: mod.name, code: mod.code, allowLikes: mod.settings?.allowLikes ?? true, showCodes: mod.settings?.showCodes ?? true },
    submodule: { _id: String(sub._id), slug: sub.slug, name: sub.name },
    category: category ? { _id: String(category._id), name: category.name, slug: category.slug } : null,
    related: await toItemCards(relatedDocs as unknown as Lean[], userId),
    liked,
    createdAt: new Date(item.createdAt as unknown as Date).toISOString(),
    tier: item.tier ?? null,
    isGruhvaaPick: !!item.isGruhvaaPick,
    materialGuide: mergeGuide(sub.materialGuide, category?.materialGuide),
  };
}

export async function recordView(userId: string, itemId: string) {
  await connectDB();
  const oid = new Types.ObjectId(itemId);
  await UserModel.updateOne({ _id: userId }, { $pull: { recentlyViewed: { item: oid } } });
  await UserModel.updateOne(
    { _id: userId },
    { $push: { recentlyViewed: { $each: [{ item: oid, at: new Date() }], $position: 0, $slice: 24 } } },
  );
}

export async function recentlyViewed(userId: string, limit = 12): Promise<ItemCardDTO[]> {
  await connectDB();
  const user = await UserModel.findById(userId).select("recentlyViewed").lean();
  const ids = (user?.recentlyViewed ?? []).map((r) => String(r.item)).slice(0, limit * 2);
  if (!ids.length) return [];
  const docs = await ItemModel.find({ _id: { $in: ids }, ...LIVE }).select(ITEM_CARD_FIELDS).lean();
  const order = new Map(ids.map((id, i) => [id, i]));
  docs.sort((a, b) => (order.get(String(a._id)) ?? 0) - (order.get(String(b._id)) ?? 0));
  return toItemCards(docs.slice(0, limit) as unknown as Lean[], userId);
}

export async function recentlyAdded(userId: string | null, limit = 12): Promise<ItemCardDTO[]> {
  await connectDB();
  const live = await liveParentIds();
  const docs = await ItemModel.find({ ...LIVE, module: { $in: live.modules }, submodule: { $in: live.submodules } })
    .sort({ createdAt: -1 })
    .limit(limit)
    .select(ITEM_CARD_FIELDS)
    .lean();
  return toItemCards(docs as unknown as Lean[], userId);
}

/* ── Global search ────────────────────────────────────────── */

export async function globalSearch(q: string, userId: string | null) {
  await connectDB();
  const term = q.trim().slice(0, 80);
  if (term.length < 2) return { modules: [], submodules: [], categories: [], items: [] as ItemCardDTO[], total: 0 };
  const re = new RegExp(escapeRegex(term), "i");
  const live = await liveParentIds();
  const [mods, subs, catHits, itemDocs] = await Promise.all([
    ModuleModel.find({ ...LIVE, $or: [{ name: re }, { description: re }] }).select("name slug description icon").limit(8).lean(),
    SubmoduleModel.find({ ...LIVE, module: { $in: live.modules }, name: re }).select("name slug module itemCount").limit(12).lean(),
    SubmoduleModel.aggregate<{ _id: Types.ObjectId; slug: string; name: string; module: Types.ObjectId; cat: { name: string; slug: string } }>([
      { $match: { ...LIVE, module: { $in: live.modules }, "categories.name": re } },
      { $unwind: "$categories" },
      { $match: { "categories.name": re, "categories.isActive": { $ne: false } } },
      { $project: { slug: 1, name: 1, module: 1, cat: { name: "$categories.name", slug: "$categories.slug" } } },
      { $limit: 16 },
    ]),
    ItemModel.find({
      ...LIVE,
      module: { $in: live.modules },
      submodule: { $in: live.submodules },
      $or: [{ name: re }, { code: re }, { tags: re }, { "attributes.brand": re }, { "attributes.colour": re }, { "attributes.finish": re }],
    })
      .sort({ isFeatured: -1, likeCount: -1 })
      .limit(24)
      .select(ITEM_CARD_FIELDS)
      .lean(),
  ]);
  const modSlugs = new Map(
    (await ModuleModel.find({ _id: { $in: [...subs.map((s) => s.module), ...catHits.map((c) => c.module)] } }).select("slug name").lean()).map((m) => [String(m._id), m]),
  );
  const items = await toItemCards(itemDocs as unknown as Lean[], userId);
  return {
    modules: mods.map((m) => ({ _id: String(m._id), name: m.name, slug: m.slug, description: m.description ?? "", icon: m.icon ?? "LayoutGrid" })),
    submodules: subs.map((s) => ({ _id: String(s._id), name: s.name, slug: s.slug, itemCount: s.itemCount ?? 0, module: { slug: modSlugs.get(String(s.module))?.slug ?? "", name: modSlugs.get(String(s.module))?.name ?? "" } })),
    categories: catHits.map((c) => ({ name: c.cat.name, slug: c.cat.slug, submodule: { name: c.name, slug: c.slug }, module: { slug: modSlugs.get(String(c.module))?.slug ?? "", name: modSlugs.get(String(c.module))?.name ?? "" } })),
    items,
    total: mods.length + subs.length + catHits.length + items.length,
  };
}

/** Pre-search suggestions built from the live catalogue (no invented data). */
export async function searchSuggestions(limit = 14) {
  await connectDB();
  const mods = await ModuleModel.find(LIVE).sort({ order: 1, name: 1 }).select("name slug icon").limit(8).lean();
  const subs = await SubmoduleModel.find({ ...LIVE, module: { $in: mods.map((m) => m._id) } })
    .sort({ itemCount: -1, order: 1 })
    .select("name slug module categories")
    .limit(60)
    .lean();
  const modById = new Map(mods.map((m) => [String(m._id), m]));
  // Round-robin across libraries so suggestions cover every library.
  const perModule = new Map<string, typeof subs>();
  for (const sub of subs) {
    const k = String(sub.module);
    (perModule.get(k) ?? perModule.set(k, []).get(k)!).push(sub);
  }
  const collections: { name: string; slug: string; module: { name: string; slug: string } }[] = [];
  for (let round = 0; collections.length < limit && round < 6; round++) {
    for (const m of mods) {
      const sub = perModule.get(String(m._id))?.[round];
      if (sub && collections.length < limit) collections.push({ name: sub.name, slug: sub.slug, module: { name: modById.get(String(sub.module))!.name, slug: m.slug } });
    }
  }
  return {
    libraries: mods.map((m) => ({ name: m.name, slug: m.slug, icon: m.icon ?? "LayoutGrid" })),
    collections,
  };
}
