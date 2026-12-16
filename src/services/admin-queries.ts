import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { ActivityLogModel, IdCounterModel, ItemModel, JsonImportModel, LikeModel, MediaModel, ModuleModel, SubmoduleModel, UserModel } from "@/models";
import { escapeRegex } from "@/lib/utils";
import { toMediaDTO, type MediaDTO } from "./media";
import { formatCode } from "./counters";
import type { FieldDefinition } from "@/types/fields";
import type { MaterialGuide, MaterialGuideOverride } from "@/lib/validation/schemas";
import type { MediaLike } from "@/lib/media/url";

/* Admin read models. All callers must be admin-authenticated pages. */

const str = (v: unknown) => (v ? String(v) : "");

async function mediaLikes(ids: unknown[]) {
  const unique = [...new Set(ids.filter(Boolean).map(String))];
  if (!unique.length) return new Map<string, MediaLike>();
  const docs = await MediaModel.find({ _id: { $in: unique } }).select("provider url width height alt").lean();
  return new Map(docs.map((m) => [String(m._id), { _id: String(m._id), provider: m.provider, url: m.url, width: m.width, height: m.height, alt: m.alt }]));
}

export async function dashboardStats() {
  await connectDB();
  const live = { deletedAt: null };
  const [modules, submodules, items, users, likes, images, itemsMissing, modsMissing, subsMissing, recentItems, activity, lastImport] = await Promise.all([
    ModuleModel.countDocuments(live),
    SubmoduleModel.countDocuments(live),
    ItemModel.countDocuments(live),
    UserModel.countDocuments({}),
    LikeModel.countDocuments({}),
    MediaModel.countDocuments({}),
    ItemModel.countDocuments({ ...live, "images.0": { $exists: false } }),
    ModuleModel.countDocuments({ ...live, coverImage: null }),
    SubmoduleModel.countDocuments({ ...live, image: null }),
    ItemModel.find(live).sort({ createdAt: -1 }).limit(8).select("name code module submodule images isActive createdAt").lean(),
    ActivityLogModel.find({}).sort({ createdAt: -1 }).limit(12).lean(),
    JsonImportModel.findOne({}).sort({ createdAt: -1 }).select("createdAt status").lean(),
  ]);
  const [mods, subs] = await Promise.all([
    ModuleModel.find({ _id: { $in: recentItems.map((i) => i.module) } }).select("name").lean(),
    SubmoduleModel.find({ _id: { $in: recentItems.map((i) => i.submodule) } }).select("name").lean(),
  ]);
  const media = await mediaLikes(recentItems.map((i) => (i.images?.find((x) => x.isMain) ?? i.images?.[0])?.media));
  const modName = new Map(mods.map((m) => [String(m._id), m.name]));
  const subName = new Map(subs.map((s) => [String(s._id), s.name]));
  return {
    counts: { modules, submodules, items, users, likes, images },
    missing: { items: itemsMissing, modules: modsMissing, submodules: subsMissing },
    recentItems: recentItems.map((i) => ({
      _id: String(i._id),
      name: i.name,
      code: i.code,
      module: modName.get(String(i.module)) ?? "",
      submodule: subName.get(String(i.submodule)) ?? "",
      isActive: i.isActive,
      image: media.get(str((i.images?.find((x) => x.isMain) ?? i.images?.[0])?.media)) ?? null,
      createdAt: new Date(i.createdAt as unknown as Date).toISOString(),
    })),
    activity: activity.map((a) => ({ _id: String(a._id), actorKind: a.actorKind, actorName: a.actorName, action: a.action, summary: a.summary, createdAt: new Date(a.createdAt as unknown as Date).toISOString() })),
    lastImport: lastImport ? { at: new Date(lastImport.createdAt as unknown as Date).toISOString(), status: lastImport.status } : null,
  };
}

export type AdminModuleRow = Awaited<ReturnType<typeof adminModules>>[number];
export async function adminModules() {
  await connectDB();
  const mods = await ModuleModel.find({ deletedAt: null }).sort({ order: 1, name: 1 }).lean();
  const media = await mediaLikes(mods.map((m) => m.coverImage));
  const itemTotals = await ItemModel.aggregate<{ _id: Types.ObjectId; n: number }>([{ $match: { deletedAt: null } }, { $group: { _id: "$module", n: { $sum: 1 } } }]);
  const subTotals = await SubmoduleModel.aggregate<{ _id: Types.ObjectId; n: number }>([{ $match: { deletedAt: null } }, { $group: { _id: "$module", n: { $sum: 1 } } }]);
  const it = new Map(itemTotals.map((x) => [String(x._id), x.n]));
  const st = new Map(subTotals.map((x) => [String(x._id), x.n]));
  return mods.map((m) => ({
    _id: String(m._id),
    name: m.name,
    slug: m.slug,
    code: m.code,
    itemPrefix: m.itemPrefix,
    icon: m.icon ?? "LayoutGrid",
    description: m.description ?? "",
    isActive: m.isActive,
    isFeatured: !!m.isFeatured,
    cover: m.coverImage ? media.get(String(m.coverImage)) ?? null : null,
    submodules: st.get(String(m._id)) ?? 0,
    items: it.get(String(m._id)) ?? 0,
    fieldCount: (m.fields ?? []).length,
  }));
}

export async function adminModule(id: string) {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const m = await ModuleModel.findOne({ _id: id, deletedAt: null }).lean();
  if (!m) return null;
  const media = await mediaLikes([m.coverImage]);
  return {
    _id: String(m._id),
    name: m.name,
    slug: m.slug,
    code: m.code,
    itemPrefix: m.itemPrefix,
    description: m.description ?? "",
    icon: m.icon ?? "LayoutGrid",
    coverImage: m.coverImage ? String(m.coverImage) : null,
    cover: m.coverImage ? media.get(String(m.coverImage)) ?? null : null,
    isActive: m.isActive,
    isFeatured: !!m.isFeatured,
    order: m.order ?? 0,
    fields: ((m.fields ?? []) as FieldDefinition[]).map((f) => ({ ...f, options: f.options ?? [] })),
    settings: { cardAspect: m.settings?.cardAspect ?? "portrait", showCodes: m.settings?.showCodes ?? true, allowLikes: m.settings?.allowLikes ?? true },
  };
}

/** Lightweight lists for selects. */
export async function moduleOptions() {
  await connectDB();
  const mods = await ModuleModel.find({ deletedAt: null }).sort({ order: 1, name: 1 }).select("name code fields").lean();
  return mods.map((m) => ({ _id: String(m._id), name: m.name, code: m.code, fields: (m.fields ?? []) as FieldDefinition[] }));
}

export async function submoduleOptions(moduleId?: string) {
  await connectDB();
  const filter: Record<string, unknown> = { deletedAt: null };
  if (moduleId && Types.ObjectId.isValid(moduleId)) filter.module = moduleId;
  const subs = await SubmoduleModel.find(filter).sort({ order: 1, name: 1 }).select("name code module categories").lean();
  return subs.map((s) => ({
    _id: String(s._id),
    name: s.name,
    code: s.code,
    module: String(s.module),
    categories: (s.categories ?? []).map((c) => ({ _id: String(c._id), name: c.name })),
  }));
}

export async function adminSubmodules(opts: { module?: string; q?: string }) {
  await connectDB();
  const filter: Record<string, unknown> = { deletedAt: null };
  if (opts.module && Types.ObjectId.isValid(opts.module)) filter.module = opts.module;
  if (opts.q) {
    const re = new RegExp(escapeRegex(opts.q), "i");
    filter.$or = [{ name: re }, { code: re }, { "categories.name": re }];
  }
  const subs = await SubmoduleModel.find(filter).sort({ order: 1, name: 1 }).limit(500).lean();
  const [mods, media, totals] = await Promise.all([
    ModuleModel.find({ _id: { $in: subs.map((s) => s.module) } }).select("name").lean(),
    mediaLikes(subs.map((s) => s.image)),
    ItemModel.aggregate<{ _id: Types.ObjectId; n: number }>([{ $match: { deletedAt: null, submodule: { $in: subs.map((s) => s._id) } } }, { $group: { _id: "$submodule", n: { $sum: 1 } } }]),
  ]);
  const modName = new Map(mods.map((m) => [String(m._id), m.name]));
  const tot = new Map(totals.map((t) => [String(t._id), t.n]));
  return subs.map((s) => ({
    _id: String(s._id),
    name: s.name,
    code: s.code,
    slug: s.slug,
    module: { _id: String(s.module), name: modName.get(String(s.module)) ?? "" },
    isActive: s.isActive,
    image: s.image ? media.get(String(s.image)) ?? null : null,
    categories: (s.categories ?? []).length,
    items: tot.get(String(s._id)) ?? 0,
    externalId: s.source?.externalId ?? null,
  }));
}

export async function adminSubmodule(id: string) {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const s = await SubmoduleModel.findOne({ _id: id, deletedAt: null }).lean();
  if (!s) return null;
  const media = await mediaLikes([s.image]);
  return {
    _id: String(s._id),
    module: String(s.module),
    name: s.name,
    slug: s.slug,
    code: s.code,
    description: s.description ?? "",
    image: s.image ? String(s.image) : null,
    imageMedia: s.image ? media.get(String(s.image)) ?? null : null,
    isActive: s.isActive,
    order: s.order ?? 0,
    categories: (s.categories ?? [])
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((c) => ({ _id: String(c._id), name: c.name, isActive: c.isActive !== false, materialGuide: (c.materialGuide ?? null) as MaterialGuideOverride | null })),
    materialGuide: (s.materialGuide ?? null) as MaterialGuide | null,
    isCommon: s.isCommon !== false,
    isGruhvaaPick: !!s.isGruhvaaPick,
    source: s.source ? { externalId: s.source.externalId ?? null, file: s.source.file ?? null } : null,
  };
}

export async function adminItems(opts: { module?: string; submodule?: string; q?: string; status?: string; page?: number }) {
  await connectDB();
  const pageSize = 30;
  const page = Math.max(1, opts.page ?? 1);
  const filter: Record<string, unknown> = {};
  if (opts.status === "trash") filter.deletedAt = { $ne: null };
  else filter.deletedAt = null;
  if (opts.status === "active") filter.isActive = true;
  if (opts.status === "hidden") filter.isActive = false;
  if (opts.status === "no-images") filter["images.0"] = { $exists: false };
  if (opts.module && Types.ObjectId.isValid(opts.module)) filter.module = new Types.ObjectId(opts.module);
  if (opts.submodule && Types.ObjectId.isValid(opts.submodule)) filter.submodule = new Types.ObjectId(opts.submodule);
  if (opts.q) {
    const re = new RegExp(escapeRegex(opts.q), "i");
    filter.$or = [{ name: re }, { code: re }, { tags: re }];
  }
  const [docs, total] = await Promise.all([
    ItemModel.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).select("name code module submodule images isActive isFeatured likeCount deletedAt updatedAt").lean(),
    ItemModel.countDocuments(filter),
  ]);
  const [mods, subs] = await Promise.all([
    ModuleModel.find({ _id: { $in: docs.map((d) => d.module) } }).select("name").lean(),
    SubmoduleModel.find({ _id: { $in: docs.map((d) => d.submodule) } }).select("name").lean(),
  ]);
  const media = await mediaLikes(docs.map((d) => (d.images?.find((x) => x.isMain) ?? d.images?.[0])?.media));
  const mn = new Map(mods.map((m) => [String(m._id), m.name]));
  const sn = new Map(subs.map((s) => [String(s._id), s.name]));
  return {
    total,
    page,
    pages: Math.max(1, Math.ceil(total / pageSize)),
    items: docs.map((d) => ({
      _id: String(d._id),
      name: d.name,
      code: d.code,
      module: mn.get(String(d.module)) ?? "",
      submodule: sn.get(String(d.submodule)) ?? "",
      isActive: d.isActive,
      isFeatured: !!d.isFeatured,
      likes: d.likeCount ?? 0,
      imageCount: (d.images ?? []).length,
      image: media.get(str((d.images?.find((x) => x.isMain) ?? d.images?.[0])?.media)) ?? null,
      deleted: !!d.deletedAt,
      updatedAt: new Date(d.updatedAt as unknown as Date).toISOString(),
    })),
  };
}

export async function adminItem(id: string) {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const it = await ItemModel.findOne({ _id: id, deletedAt: null }).lean();
  if (!it) return null;
  const mediaIds = [...(it.images ?? []).map((i) => i.media), ...(it.variants ?? []).map((v) => v.image)];
  const media = await mediaLikes(mediaIds);
  const related = it.relatedItems?.length ? await ItemModel.find({ _id: { $in: it.relatedItems } }).select("name code").lean() : [];
  return {
    _id: String(it._id),
    code: it.code,
    module: String(it.module),
    submodule: String(it.submodule),
    category: it.category ? String(it.category) : "",
    name: it.name,
    slug: it.slug,
    description: it.description ?? "",
    attributes: (it.attributes ?? {}) as Record<string, string | number | boolean | string[] | null>,
    specifications: (it.specifications ?? []).map((s) => ({ label: s.label, value: s.value })),
    variants: (it.variants ?? []).map((v) => ({ _id: String(v._id), name: v.name, sku: v.sku ?? "", image: v.image ? String(v.image) : null })),
    images: (it.images ?? [])
      .slice()
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((i) => ({ media: String(i.media), alt: i.alt ?? "", isMain: !!i.isMain, preview: media.get(String(i.media)) ?? null })),
    palette: it.palette ?? [],
    tags: it.tags ?? [],
    relatedItems: related.map((r) => ({ _id: String(r._id), label: `${r.code} · ${r.name}` })),
    isActive: it.isActive,
    isFeatured: !!it.isFeatured,
    isGruhvaaPick: !!it.isGruhvaaPick,
    tier: (it.tier ?? "") as "" | "basic" | "standard" | "premium",
    order: it.order ?? 0,
    likeCount: it.likeCount ?? 0,
    source: it.source ? { externalId: it.source.externalId ?? null, file: it.source.file ?? null } : null,
    createdAt: new Date(it.createdAt as unknown as Date).toISOString(),
    updatedAt: new Date(it.updatedAt as unknown as Date).toISOString(),
  };
}

export async function searchItemsForPicker(q: string, excludeId?: string) {
  await connectDB();
  const re = new RegExp(escapeRegex(q.slice(0, 60)), "i");
  const filter: Record<string, unknown> = { deletedAt: null, $or: [{ name: re }, { code: re }] };
  if (excludeId && Types.ObjectId.isValid(excludeId)) filter._id = { $ne: excludeId };
  const docs = await ItemModel.find(filter).limit(15).select("name code").lean();
  return docs.map((d) => ({ _id: String(d._id), label: `${d.code} · ${d.name}` }));
}

export async function adminMedia(opts: { module?: string; q?: string; usage?: string; page?: number }) {
  await connectDB();
  const pageSize = 48;
  const page = Math.max(1, opts.page ?? 1);
  const filter: Record<string, unknown> = {};
  if (opts.module === "none") filter.module = null;
  else if (opts.module && Types.ObjectId.isValid(opts.module)) filter.module = new Types.ObjectId(opts.module);
  if (opts.usage === "unused") filter["usage.0"] = { $exists: false };
  if (opts.usage === "used") filter["usage.0"] = { $exists: true };
  if (opts.q) {
    const re = new RegExp(escapeRegex(opts.q), "i");
    filter.$or = [{ originalName: re }, { alt: re }, { publicId: re }];
  }
  const [docs, total] = await Promise.all([MediaModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(), MediaModel.countDocuments(filter)]);
  return { total, page, pages: Math.max(1, Math.ceil(total / pageSize)), media: docs.map((d) => toMediaDTO(d as never)) as MediaDTO[] };
}

/** Records that are missing images, for the "Missing images" view. */
export async function missingImages() {
  await connectDB();
  const [mods, subs, items] = await Promise.all([
    ModuleModel.find({ deletedAt: null, coverImage: null }).select("name code").lean(),
    SubmoduleModel.find({ deletedAt: null, image: null }).select("name code").limit(300).lean(),
    ItemModel.find({ deletedAt: null, "images.0": { $exists: false } }).select("name code").limit(300).lean(),
  ]);
  return {
    modules: mods.map((m) => ({ _id: String(m._id), label: `${m.code} · ${m.name}` })),
    submodules: subs.map((s) => ({ _id: String(s._id), label: `${s.code} · ${s.name}` })),
    items: items.map((i) => ({ _id: String(i._id), label: `${i.code} · ${i.name}` })),
  };
}

export async function adminUsers(opts: { q?: string; page?: number; status?: string }) {
  await connectDB();
  const pageSize = 30;
  const page = Math.max(1, opts.page ?? 1);
  const filter: Record<string, unknown> = {};
  if (opts.status === "active") filter.isActive = true;
  if (opts.status === "inactive") filter.isActive = false;
  if (opts.q) {
    const re = new RegExp(escapeRegex(opts.q), "i");
    filter.$or = [{ name: re }, { mobile: re }, { city: re }];
  }
  const [docs, total] = await Promise.all([UserModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).select("name mobile city isActive lastLoginAt createdAt").lean(), UserModel.countDocuments(filter)]);
  const likes = await LikeModel.aggregate<{ _id: Types.ObjectId; n: number }>([{ $match: { user: { $in: docs.map((d) => d._id) } } }, { $group: { _id: "$user", n: { $sum: 1 } } }]);
  const lk = new Map(likes.map((l) => [String(l._id), l.n]));
  return {
    total,
    page,
    pages: Math.max(1, Math.ceil(total / pageSize)),
    users: docs.map((u) => ({
      _id: String(u._id),
      name: u.name,
      mobile: u.mobile,
      city: u.city ?? "",
      isActive: u.isActive,
      likes: lk.get(String(u._id)) ?? 0,
      lastLoginAt: u.lastLoginAt ? new Date(u.lastLoginAt).toISOString() : null,
      createdAt: new Date(u.createdAt as unknown as Date).toISOString(),
    })),
  };
}

export async function adminUser(id: string) {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const u = await UserModel.findById(id).lean();
  if (!u) return null;
  const [likes, activity] = await Promise.all([
    LikeModel.find({ user: u._id }).sort({ createdAt: -1 }).limit(500).lean(),
    ActivityLogModel.find({ actor: u._id }).sort({ createdAt: -1 }).limit(30).lean(),
  ]);
  const items = await ItemModel.find({ _id: { $in: likes.map((l) => l.item) } }).select("name code module submodule deletedAt").lean();
  const [mods, subs] = await Promise.all([
    ModuleModel.find({ _id: { $in: items.map((i) => i.module) } }).select("name").lean(),
    SubmoduleModel.find({ _id: { $in: items.map((i) => i.submodule) } }).select("name").lean(),
  ]);
  const mn = new Map(mods.map((m) => [String(m._id), m.name]));
  const sn = new Map(subs.map((s) => [String(s._id), s.name]));
  const grouped: Record<string, { name: string; items: { _id: string; code: string; name: string; submodule: string; deleted: boolean }[] }> = {};
  for (const it of items) {
    const k = String(it.module);
    (grouped[k] ??= { name: mn.get(k) ?? "Unknown module", items: [] }).items.push({ _id: String(it._id), code: it.code, name: it.name, submodule: sn.get(String(it.submodule)) ?? "", deleted: !!it.deletedAt });
  }
  return {
    _id: String(u._id),
    name: u.name,
    mobile: u.mobile,
    address: u.address ?? "",
    city: u.city ?? "",
    isActive: u.isActive,
    loginCount: u.loginCount ?? 0,
    lastLoginAt: u.lastLoginAt ? new Date(u.lastLoginAt).toISOString() : null,
    createdAt: new Date(u.createdAt as unknown as Date).toISOString(),
    likeTotal: likes.length,
    likesByModule: Object.values(grouped),
    activity: activity.map((a) => ({ _id: String(a._id), summary: a.summary, action: a.action, createdAt: new Date(a.createdAt as unknown as Date).toISOString() })),
  };
}

export async function adminCounters() {
  await connectDB();
  const counters = await IdCounterModel.find({}).sort({ scope: 1, label: 1 }).lean();
  return counters.map((c) => ({
    _id: String(c._id),
    key: c.key,
    label: c.label || c.key,
    scope: c.scope,
    prefix: c.prefix,
    start: c.start,
    next: c.next,
    padding: c.padding,
    format: c.format,
    preview: formatCode(c.format, c.prefix, c.next, c.padding),
  }));
}

export async function adminActivity(page = 1) {
  await connectDB();
  const pageSize = 50;
  const [docs, total] = await Promise.all([ActivityLogModel.find({}).sort({ createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(), ActivityLogModel.countDocuments({})]);
  return {
    total,
    page,
    pages: Math.max(1, Math.ceil(total / pageSize)),
    entries: docs.map((a) => ({ _id: String(a._id), actorKind: a.actorKind, actorName: a.actorName, action: a.action, entity: a.entity, summary: a.summary, createdAt: new Date(a.createdAt as unknown as Date).toISOString() })),
  };
}

export async function importHistory() {
  await connectDB();
  const docs = await JsonImportModel.find({}).sort({ createdAt: -1 }).limit(30).lean();
  return docs.map((d) => ({
    _id: String(d._id),
    files: (d.files ?? []).map((f) => f.name ?? ""),
    mode: d.mode,
    status: d.status,
    stats: d.stats as Record<string, Record<string, number>>,
    issueCount: (d.issues ?? []).length,
    durationMs: d.durationMs ?? 0,
    createdAt: new Date(d.createdAt as unknown as Date).toISOString(),
  }));
}
