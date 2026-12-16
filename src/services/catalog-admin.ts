import "server-only";
import { Types } from "mongoose";
import type { z } from "zod";
import { connectDB } from "@/lib/db/connect";
import { ItemModel, LikeModel, ModuleModel, SubmoduleModel, IdCounterModel } from "@/models";
import { UserFacingError } from "@/lib/actions";
import { slugify } from "@/lib/utils";
import type { ItemInput, MaterialGuideOverride, ModuleInput, SubmoduleInput } from "@/lib/validation/schemas";
import { itemSchema, moduleSchema, submoduleSchema } from "@/lib/validation/schemas";
import { ensureCounter, itemCounterSpec, moduleCounterSpec, nextCode, submoduleCounterSpec } from "./counters";
import { removeAllUsageFor, syncUsage } from "./media";
import type { FieldDefinition } from "@/types/fields";

/* ── Denormalised counters ─────────────────────────────────── */

export async function recountSubmodule(submoduleId: Types.ObjectId | string) {
  const n = await ItemModel.countDocuments({ submodule: submoduleId, isActive: true, deletedAt: null });
  await SubmoduleModel.updateOne({ _id: submoduleId }, { $set: { itemCount: n } });
}

export async function recountModule(moduleId: Types.ObjectId | string) {
  const [subs, items] = await Promise.all([
    SubmoduleModel.countDocuments({ module: moduleId, isActive: true, deletedAt: null }),
    ItemModel.countDocuments({ module: moduleId, isActive: true, deletedAt: null }),
  ]);
  await ModuleModel.updateOne({ _id: moduleId }, { $set: { "counts.submodules": subs, "counts.items": items } });
}

export async function recountAll() {
  const mods = await ModuleModel.find({}).select("_id").lean();
  const subs = await SubmoduleModel.find({}).select("_id").lean();
  for (const s of subs) await recountSubmodule(s._id);
  for (const m of mods) await recountModule(m._id);
}

async function uniqueSlug(base: string, exists: (slug: string) => Promise<unknown>) {
  const root = slugify(base) || "untitled";
  let slug = root;
  for (let i = 2; await exists(slug); i++) slug = `${root}-${i}`;
  return slug;
}

/* ── Modules ──────────────────────────────────────────────── */

function normaliseFields(fields: FieldDefinition[]) {
  const seen = new Set<string>();
  return fields
    .filter((f) => {
      if (seen.has(f.key)) return false;
      seen.add(f.key);
      return true;
    })
    .map((f, i) => ({ ...f, order: i, options: f.options?.length ? f.options : undefined }));
}

export async function createModule(raw: ModuleInput) {
  const input = moduleSchema.parse(raw);
  await connectDB();
  if (await ModuleModel.exists({ itemPrefix: input.itemPrefix, deletedAt: null })) {
    throw new UserFacingError(`Item prefix "${input.itemPrefix}" is already used by another module.`);
  }
  const slug = input.slug || (await uniqueSlug(input.name, (s) => ModuleModel.exists({ slug: s, deletedAt: null })));
  if (await ModuleModel.exists({ slug, deletedAt: null })) throw new UserFacingError("Slug already in use.");
  const code = await nextCode(moduleCounterSpec());
  const order = input.order || (await ModuleModel.countDocuments({ deletedAt: null }));
  const mod = await ModuleModel.create({ ...input, slug, code, order, fields: normaliseFields(input.fields as FieldDefinition[]) });
  await ensureCounter(itemCounterSpec(mod));
  await ensureCounter(submoduleCounterSpec(mod));
  await syncUsage("module", mod._id, "coverImage", [input.coverImage]);
  return mod;
}

export async function updateModule(id: string, raw: ModuleInput) {
  const input = moduleSchema.parse(raw);
  await connectDB();
  const mod = await ModuleModel.findOne({ _id: id, deletedAt: null });
  if (!mod) throw new UserFacingError("Module not found.");
  if (input.itemPrefix !== mod.itemPrefix && (await ModuleModel.exists({ _id: { $ne: id }, itemPrefix: input.itemPrefix, deletedAt: null }))) {
    throw new UserFacingError(`Item prefix "${input.itemPrefix}" is already used by another module.`);
  }
  const slug = input.slug || mod.slug;
  if (slug !== mod.slug && (await ModuleModel.exists({ _id: { $ne: id }, slug, deletedAt: null }))) throw new UserFacingError("Slug already in use.");
  const prefixChanged = input.itemPrefix !== mod.itemPrefix;
  Object.assign(mod, { ...input, slug, fields: normaliseFields(input.fields as FieldDefinition[]) });
  await mod.save();
  if (prefixChanged) {
    // Only future codes use the new prefix; existing item codes are never rewritten.
    await IdCounterModel.updateOne({ key: itemCounterSpec(mod).key }, { $set: { prefix: input.itemPrefix } });
  }
  await syncUsage("module", mod._id, "coverImage", [input.coverImage]);
  await recountModule(mod._id);
  return mod;
}

export async function softDeleteModule(id: string) {
  await connectDB();
  const mod = await ModuleModel.findOne({ _id: id, deletedAt: null });
  if (!mod) throw new UserFacingError("Module not found.");
  const now = new Date();
  mod.deletedAt = now;
  mod.isActive = false;
  // Free the slug for reuse while keeping the record for audit / restore.
  mod.slug = `${mod.slug}--deleted-${now.getTime()}`;
  await mod.save();
  await SubmoduleModel.updateMany({ module: id, deletedAt: null }, { $set: { deletedAt: now } });
  await ItemModel.updateMany({ module: id, deletedAt: null }, { $set: { deletedAt: now } });
  await removeAllUsageFor(mod._id);
  return mod;
}

export async function reorder(model: "module" | "submodule" | "item", ids: string[]) {
  await connectDB();
  const M = model === "module" ? ModuleModel : model === "submodule" ? SubmoduleModel : ItemModel;
  const valid = ids.filter((id) => Types.ObjectId.isValid(id)).slice(0, 1000);
  await (M as typeof ModuleModel).bulkWrite(valid.map((id, order) => ({ updateOne: { filter: { _id: new Types.ObjectId(id) }, update: { $set: { order } } } })));
}

/** Drops keys whose value is undefined, so optional form fields never wipe stored values. */
function defined<T extends Record<string, unknown>>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/* ── Submodules ───────────────────────────────────────────── */

/** Drops empty keys so a variety override only stores what actually differs. */
function cleanOverride(o: MaterialGuideOverride | null | undefined): MaterialGuideOverride | undefined {
  if (!o) return undefined;
  const out: MaterialGuideOverride = {};
  if (o.recommendedMaterials?.length) out.recommendedMaterials = o.recommendedMaterials;
  if (o.alternatives?.length) out.alternatives = o.alternatives;
  if (o.selectionNotes?.length) out.selectionNotes = o.selectionNotes;
  if (o.bestFor) out.bestFor = o.bestFor;
  if (o.shortTag) out.shortTag = o.shortTag;
  if (o.serviceLife?.display || o.serviceLife?.note) out.serviceLife = o.serviceLife;
  return Object.keys(out).length ? out : undefined;
}

function normaliseCategories(cats: z.output<typeof submoduleSchema>["categories"], existing: { _id: Types.ObjectId; slug: string }[] = []) {
  const seen = new Set<string>();
  const out: { _id: Types.ObjectId; name: string; slug: string; order: number; isActive: boolean; materialGuide?: MaterialGuideOverride }[] = [];
  for (const c of cats ?? []) {
    const slug = slugify(c.name);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    const keep = c._id && Types.ObjectId.isValid(c._id) ? existing.find((e) => String(e._id) === c._id) : existing.find((e) => e.slug === slug);
    const guide = cleanOverride(c.materialGuide);
    out.push({ _id: keep?._id ?? new Types.ObjectId(), name: c.name.trim(), slug, order: out.length, isActive: c.isActive ?? true, ...(guide ? { materialGuide: guide } : {}) });
  }
  return out;
}

export async function createSubmodule(raw: SubmoduleInput) {
  const input = submoduleSchema.parse(raw);
  await connectDB();
  const mod = await ModuleModel.findOne({ _id: input.module, deletedAt: null });
  if (!mod) throw new UserFacingError("Parent module not found.");
  const slug = input.slug || (await uniqueSlug(input.name, (s) => SubmoduleModel.exists({ module: mod._id, slug: s, deletedAt: null })));
  if (await SubmoduleModel.exists({ module: mod._id, slug, deletedAt: null })) throw new UserFacingError("Slug already in use in this module.");
  const code = await nextCode(submoduleCounterSpec(mod));
  const order = input.order || (await SubmoduleModel.countDocuments({ module: mod._id, deletedAt: null }));
  const sub = await SubmoduleModel.create({ ...defined(input), isCommon: input.isCommon ?? false, isGruhvaaPick: input.isGruhvaaPick ?? false, slug, code, order, categories: normaliseCategories(input.categories) });
  await syncUsage("submodule", sub._id, "image", [input.image]);
  await recountModule(mod._id);
  return sub;
}

export async function updateSubmodule(id: string, raw: SubmoduleInput) {
  const input = submoduleSchema.parse(raw);
  await connectDB();
  const sub = await SubmoduleModel.findOne({ _id: id, deletedAt: null });
  if (!sub) throw new UserFacingError("Submodule not found.");
  const oldModule = String(sub.module);
  if (oldModule !== input.module && !(await ModuleModel.exists({ _id: input.module, deletedAt: null }))) throw new UserFacingError("Target module not found.");
  const slug = input.slug || sub.slug;
  if ((slug !== sub.slug || oldModule !== input.module) && (await SubmoduleModel.exists({ _id: { $ne: id }, module: input.module, slug, deletedAt: null }))) {
    throw new UserFacingError("Slug already in use in this module.");
  }
  const categories = normaliseCategories(input.categories, sub.categories as unknown as { _id: Types.ObjectId; slug: string }[]);
  const removed = (sub.categories ?? []).map((c) => String(c._id)).filter((cid) => !categories.some((c) => String(c._id) === cid));
  sub.set({ ...defined(input), slug, categories });
  await sub.save();
  if (removed.length) await ItemModel.updateMany({ submodule: sub._id, category: { $in: removed.map((r) => new Types.ObjectId(r)) } }, { $set: { category: null } });
  if (oldModule !== input.module) {
    // Moving an album moves its items with it, preserving codes.
    await ItemModel.updateMany({ submodule: sub._id }, { $set: { module: new Types.ObjectId(input.module) } });
    await LikeModel.updateMany({ submodule: sub._id }, { $set: { module: new Types.ObjectId(input.module) } });
    await recountModule(oldModule);
  }
  await syncUsage("submodule", sub._id, "image", [input.image]);
  await recountSubmodule(sub._id);
  await recountModule(input.module);
  return sub;
}

export async function softDeleteSubmodule(id: string) {
  await connectDB();
  const sub = await SubmoduleModel.findOne({ _id: id, deletedAt: null });
  if (!sub) throw new UserFacingError("Submodule not found.");
  const now = new Date();
  sub.deletedAt = now;
  sub.isActive = false;
  sub.slug = `${sub.slug}--deleted-${now.getTime()}`;
  await sub.save();
  await ItemModel.updateMany({ submodule: id, deletedAt: null }, { $set: { deletedAt: now } });
  await removeAllUsageFor(sub._id);
  await recountModule(sub.module);
  return sub;
}

/* ── Items ────────────────────────────────────────────────── */

function cleanAttributes(attrs: Record<string, unknown>, fields: FieldDefinition[]) {
  const allowed = new Map(fields.map((f) => [f.key, f]));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(attrs)) {
    const def = allowed.get(k);
    if (!def) {
      // Preserve imported keys that aren't (yet) declared — never silently drop data.
      if (v !== "" && v !== null && v !== undefined) out[k] = v;
      continue;
    }
    if (v === "" || v === null || v === undefined || (Array.isArray(v) && !v.length)) continue;
    if (def.type === "number") {
      const n = Number(v);
      if (Number.isFinite(n)) out[k] = n;
    } else if (def.type === "boolean") out[k] = v === true || v === "true";
    else if (def.type === "tags" || def.type === "multiselect") out[k] = Array.isArray(v) ? v : String(v).split(",").map((s) => s.trim()).filter(Boolean);
    else out[k] = typeof v === "string" ? v.trim() : v;
  }
  return out;
}

function normaliseImages(images: ItemInput["images"]) {
  const list = (images ?? []).filter((img, i, arr) => arr.findIndex((x) => x.media === img.media) === i);
  const mainIdx = Math.max(0, list.findIndex((i) => i.isMain));
  return list.map((img, order) => ({ media: new Types.ObjectId(img.media), alt: img.alt ?? "", isMain: order === mainIdx, order }));
}

async function assertParents(input: { module: string; submodule: string; category?: string | null }) {
  const [mod, sub] = await Promise.all([
    ModuleModel.findOne({ _id: input.module, deletedAt: null }),
    SubmoduleModel.findOne({ _id: input.submodule, deletedAt: null }).lean(),
  ]);
  if (!mod) throw new UserFacingError("Module not found.");
  if (!sub || String(sub.module) !== String(mod._id)) throw new UserFacingError("Submodule does not belong to the selected module.");
  if (input.category && !(sub.categories ?? []).some((c) => String(c._id) === input.category)) throw new UserFacingError("Category does not belong to the selected submodule.");
  return { mod, sub };
}

async function syncItemMedia(itemId: Types.ObjectId, images: { media: Types.ObjectId }[], variants: { image?: Types.ObjectId | string | null }[]) {
  await syncUsage("item", itemId, "images", images.map((i) => i.media));
  await syncUsage("variant", itemId, "variants", variants.map((v) => v.image ?? null));
}

export async function createItem(raw: ItemInput) {
  const input = itemSchema.parse(raw);
  await connectDB();
  const { mod } = await assertParents(input);
  const slug = input.slug || (await uniqueSlug(input.name, (s) => ItemModel.exists({ submodule: input.submodule, slug: s, deletedAt: null })));
  const code = await nextCode(itemCounterSpec(mod));
  const images = normaliseImages(input.images);
  const item = await ItemModel.create({
    ...defined(input),
    tier: input.tier ?? null,
    isGruhvaaPick: input.isGruhvaaPick ?? false,
    slug,
    code,
    images,
    attributes: cleanAttributes(input.attributes, (mod.fields ?? []) as FieldDefinition[]),
    variants: input.variants.map((v) => ({ name: v.name, sku: v.sku, image: v.image })),
    order: input.order || (await ItemModel.countDocuments({ submodule: input.submodule, deletedAt: null })),
  });
  await syncItemMedia(item._id, images, input.variants);
  await recountSubmodule(input.submodule);
  await recountModule(input.module);
  return item;
}

export async function updateItem(id: string, raw: ItemInput) {
  const input = itemSchema.parse(raw);
  await connectDB();
  const item = await ItemModel.findOne({ _id: id, deletedAt: null });
  if (!item) throw new UserFacingError("Item not found.");
  const { mod } = await assertParents(input);
  const prev = { module: String(item.module), submodule: String(item.submodule) };
  const slug = input.slug || item.slug;
  if (await ItemModel.exists({ _id: { $ne: id }, submodule: input.submodule, slug, deletedAt: null })) throw new UserFacingError("Slug already in use in this submodule.");
  const images = normaliseImages(input.images);
  item.set({
    ...defined(input),
    slug,
    images,
    attributes: cleanAttributes(input.attributes, (mod.fields ?? []) as FieldDefinition[]),
    variants: input.variants.map((v) => ({ _id: v._id && Types.ObjectId.isValid(v._id) ? v._id : new Types.ObjectId(), name: v.name, sku: v.sku, image: v.image })),
    relatedItems: input.relatedItems.filter((r) => r !== id),
  });
  // Display code is intentionally untouched, even if the item moves to another module.
  await item.save();
  if (prev.submodule !== input.submodule || prev.module !== input.module) {
    await LikeModel.updateMany({ item: item._id }, { $set: { module: item.module, submodule: item.submodule } });
    await recountSubmodule(prev.submodule);
    await recountModule(prev.module);
  }
  await syncItemMedia(item._id, images, input.variants);
  await recountSubmodule(input.submodule);
  await recountModule(input.module);
  return item;
}

export async function duplicateItem(id: string) {
  await connectDB();
  const src = await ItemModel.findOne({ _id: id, deletedAt: null }).lean();
  if (!src) throw new UserFacingError("Item not found.");
  const mod = await ModuleModel.findById(src.module);
  if (!mod) throw new UserFacingError("Module not found.");
  const slug = await uniqueSlug(`${src.name} copy`, (s) => ItemModel.exists({ submodule: src.submodule, slug: s, deletedAt: null }));
  const code = await nextCode(itemCounterSpec(mod));
  const { _id, createdAt, updatedAt, likeCount, source, ...rest } = src as unknown as Record<string, unknown>;
  void _id; void createdAt; void updatedAt; void likeCount; void source;
  const copy = await ItemModel.create({ ...rest, name: `${src.name} (copy)`, slug, code, isActive: false, likeCount: 0 });
  await syncItemMedia(copy._id, copy.images as never, copy.variants as never);
  return copy;
}

export async function softDeleteItem(id: string) {
  await connectDB();
  const item = await ItemModel.findOne({ _id: id, deletedAt: null });
  if (!item) throw new UserFacingError("Item not found.");
  item.deletedAt = new Date();
  item.slug = `${item.slug}--deleted-${Date.now()}`;
  await item.save();
  await recountSubmodule(item.submodule);
  await recountModule(item.module);
  return item;
}

export async function restoreItem(id: string) {
  await connectDB();
  const item = await ItemModel.findOne({ _id: id, deletedAt: { $ne: null } });
  if (!item) throw new UserFacingError("Item not found in trash.");
  const [mod, sub] = await Promise.all([
    ModuleModel.exists({ _id: item.module, deletedAt: null }),
    SubmoduleModel.exists({ _id: item.submodule, deletedAt: null }),
  ]);
  if (!mod || !sub) throw new UserFacingError("Restore the parent module/submodule first.");
  const base = item.slug.replace(/--deleted-\d+$/, "");
  item.slug = await uniqueSlug(base, (s) => ItemModel.exists({ submodule: item.submodule, slug: s, deletedAt: null }));
  item.deletedAt = null;
  await item.save();
  await recountSubmodule(item.submodule);
  await recountModule(item.module);
  return item;
}

/** Permanently removes an item and its likes. Media files are kept (managed in Media Library). */
export async function purgeItem(id: string) {
  await connectDB();
  const item = await ItemModel.findOne({ _id: id, deletedAt: { $ne: null } });
  if (!item) throw new UserFacingError("Only items in trash can be permanently deleted.");
  await LikeModel.deleteMany({ item: item._id });
  await ItemModel.updateMany({ relatedItems: item._id }, { $pull: { relatedItems: item._id } });
  await removeAllUsageFor(item._id);
  await item.deleteOne();
}
