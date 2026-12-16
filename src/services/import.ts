import "server-only";
import { createHash } from "node:crypto";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { ItemModel, JsonImportModel, MediaModel, ModuleModel, SubmoduleModel } from "@/models";
import { normalizeFile, type DetectedFormat } from "@/lib/import/normalize";
import type { ImportIssue, NormItem, NormModule, NormSubmodule } from "@/lib/import/schema";
import { slugify } from "@/lib/utils";
import { folderFor } from "@/lib/storage";
import { createMediaRecord, storeRemoteImage } from "./media-upload";
import { ensureCounter, itemCounterSpec, moduleCounterSpec, nextCode, reserveCodes, submoduleCounterSpec, suggestPrefix } from "./counters";
import { recountModule, recountSubmodule } from "./catalog-admin";
import { syncUsage } from "./media";
import { logActivity } from "./activity";

export type ImportMode = "skip-existing" | "update-existing";
export type RawFile = { name: string; content: string };
type Status = "create" | "existing" | "update" | "conflict";

export type PlanItem = { name: string; code?: string; status: Status; existingId?: string; reason?: string };
export type PlanSub = {
  name: string;
  slug: string;
  externalId?: string;
  status: Status;
  existingId?: string;
  categories: { create: string[]; existing: number };
  items: PlanItem[];
};
export type PlanModule = { name: string; slug: string; file: string; status: Status; existingId?: string; itemPrefix?: string; submodules: PlanSub[] };

export type Bucket = { create: number; existing: number; update: number; conflict: number };
export type ImportStats = { modules: Bucket; submodules: Bucket; categories: Bucket; items: Bucket; images?: { linked: number; skipped: number } };

export type FileSummary = { name: string; format: DetectedFormat; checksum: string; bytes: number; previouslyImportedAt?: string; ok: boolean };

export type ImportPreview = { files: FileSummary[]; plan: PlanModule[]; stats: ImportStats; issues: ImportIssue[]; canCommit: boolean };

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const emptyBucket = (): Bucket => ({ create: 0, existing: 0, update: 0, conflict: 0 });

function checksum(s: string) {
  return createHash("sha256").update(s).digest("hex");
}

function differs(a: unknown, b: unknown) {
  return (a ?? "") !== (b ?? "") && b !== undefined && b !== "";
}

/** Booleans count as "present" whenever the file defines them, true or false. */
function boolDiffers(a: unknown, b: boolean | undefined) {
  return b !== undefined && Boolean(a) !== b;
}

function hasGuide(g: NormSubmodule["materialGuide"]): g is NonNullable<NormSubmodule["materialGuide"]> {
  return !!g && (g.recommendedMaterials.length > 0 || g.alternatives.length > 0 || !!g.bestFor || g.selectionNotes.length > 0 || !!g.serviceLife?.display || !!g.shortTag);
}

function guideDiffers(a: unknown, b: NormSubmodule["materialGuide"]) {
  return hasGuide(b) && JSON.stringify(a ?? null) !== JSON.stringify(b);
}

function moduleNeedsUpdate(ex: { name?: string; description?: string; isFeatured?: boolean; isActive?: boolean; order?: number }, m: NormModule) {
  return differs(ex.name, m.name) || differs(ex.description, m.description) || boolDiffers(ex.isFeatured, m.isFeatured) || boolDiffers(ex.isActive, m.isActive) || (m.order !== undefined && ex.order !== m.order);
}

type ExistingSub = { name?: string; description?: string; materialGuide?: unknown; isCommon?: boolean; isGruhvaaPick?: boolean; isActive?: boolean; order?: number; categories?: { slug: string; materialGuide?: unknown }[] };

function subNeedsUpdate(ex: ExistingSub, s: NormSubmodule) {
  return (
    differs(ex.name, s.name) ||
    differs(ex.description, s.description) ||
    guideDiffers(ex.materialGuide, s.materialGuide) ||
    boolDiffers(ex.isCommon, s.isCommon) ||
    boolDiffers(ex.isGruhvaaPick, s.isGruhvaaPick) ||
    boolDiffers(ex.isActive, s.isActive) ||
    (s.order !== undefined && ex.order !== s.order) ||
    s.categories.some((c) => c.materialGuide && JSON.stringify(ex.categories?.find((e) => e.slug === c.slug)?.materialGuide ?? null) !== JSON.stringify(c.materialGuide))
  );
}

/* ── Parse + normalise every uploaded file ───────────────── */

async function parseFiles(files: RawFile[]) {
  const issues: ImportIssue[] = [];
  const summaries: FileSummary[] = [];
  const modules: NormModule[] = [];
  const manifests: { library: string; file: string }[] = [];

  for (const f of files) {
    const bytes = Buffer.byteLength(f.content, "utf8");
    const sum = checksum(f.content);
    if (bytes > MAX_FILE_BYTES) {
      issues.push({ level: "error", path: f.name, message: "File exceeds 10 MB limit" });
      summaries.push({ name: f.name, format: "unknown", checksum: sum, bytes, ok: false });
      continue;
    }
    let json: unknown;
    try {
      json = JSON.parse(f.content);
    } catch (e) {
      issues.push({ level: "error", path: f.name, message: `Invalid JSON: ${(e as Error).message}` });
      summaries.push({ name: f.name, format: "unknown", checksum: sum, bytes, ok: false });
      continue;
    }
    const res = normalizeFile(f.name, json);
    issues.push(...res.issues);
    if (res.manifest) manifests.push(...res.manifest);
    const prev = await JsonImportModel.findOne({ "files.checksum": sum, status: { $in: ["completed", "partial"] } }).sort({ createdAt: -1 }).select("createdAt").lean();
    if (prev) issues.push({ level: "info", path: f.name, message: `This exact file was imported on ${new Date(prev.createdAt as unknown as Date).toLocaleString("en-IN")}. Re-importing is safe: existing records are matched, not duplicated.` });
    summaries.push({ name: f.name, format: res.format, checksum: sum, bytes, ok: res.format !== "unknown" && !res.issues.some((i) => i.level === "error" && i.path === f.name), previouslyImportedAt: prev ? new Date(prev.createdAt as unknown as Date).toISOString() : undefined });

    // Merge modules appearing in multiple files (same slug).
    for (const m of res.modules) {
      const dup = modules.find((x) => x.slug === m.slug);
      if (!dup) modules.push(m);
      else {
        issues.push({ level: "warning", path: m.path, message: `Module "${m.name}" also appears in ${dup.file}; contents merged.` });
        for (const s of m.submodules) {
          const ds = dup.submodules.find((x) => (s.externalId && x.externalId === s.externalId) || x.slug === s.slug);
          if (!ds) dup.submodules.push(s);
          else {
            for (const c of s.categories) if (!ds.categories.some((d) => d.slug === c.slug)) ds.categories.push(c);
            ds.items.push(...s.items);
          }
        }
      }
    }
  }

  // Cross-check manifest against provided files.
  for (const entry of manifests) {
    if (!files.some((f) => f.name === entry.file)) {
      issues.push({ level: "info", path: "index.json", message: `Manifest lists ${entry.file} (${entry.library}), which was not included in this import.` });
    }
  }
  return { modules, summaries, issues };
}

/* ── Match against the database (read-only) ─────────────── */

async function matchSub(moduleId: Types.ObjectId | null, s: NormSubmodule) {
  if (!moduleId) return null;
  if (s.externalId) {
    const byExt = await SubmoduleModel.findOne({ module: moduleId, "source.externalId": s.externalId, deletedAt: null }).lean();
    if (byExt) return byExt;
  }
  return SubmoduleModel.findOne({ module: moduleId, slug: s.slug, deletedAt: null }).lean();
}

async function matchItem(moduleId: Types.ObjectId | null, subId: Types.ObjectId | null, it: NormItem): Promise<{ doc: Awaited<ReturnType<typeof ItemModel.findOne>> | null; conflict?: string }> {
  if (it.code) {
    const byCode = await ItemModel.findOne({ code: it.code.toUpperCase() }).lean();
    if (byCode) {
      if (byCode.deletedAt) return { doc: null, conflict: `Code ${it.code} belongs to a deleted item; restore or purge it first.` };
      if (!moduleId || String(byCode.module) !== String(moduleId)) return { doc: null, conflict: `Code ${it.code} is already used by another module's item.` };
      return { doc: byCode as never };
    }
  }
  if (!subId) return { doc: null };
  if (it.externalId !== undefined) {
    const byExt = await ItemModel.findOne({ submodule: subId, "source.externalId": String(it.externalId), deletedAt: null }).lean();
    if (byExt) return { doc: byExt as never };
  }
  const bySlug = await ItemModel.findOne({ submodule: subId, slug: slugify(it.slug || it.name), deletedAt: null }).lean();
  return { doc: (bySlug as never) ?? null };
}

export async function analyzeImport(files: RawFile[], mode: ImportMode): Promise<ImportPreview & { normalized: NormModule[] }> {
  await connectDB();
  const { modules, summaries, issues } = await parseFiles(files);
  const stats: ImportStats = { modules: emptyBucket(), submodules: emptyBucket(), categories: emptyBucket(), items: emptyBucket() };
  const plan: PlanModule[] = [];

  for (const m of modules) {
    const existing = await ModuleModel.findOne({ slug: m.slug, deletedAt: null }).lean();
    const modStatus: Status = !existing ? "create" : mode === "update-existing" && moduleNeedsUpdate(existing, m) ? "update" : "existing";
    stats.modules[modStatus]++;
    const pm: PlanModule = { name: m.name, slug: m.slug, file: m.file, status: modStatus, existingId: existing ? String(existing._id) : undefined, itemPrefix: existing?.itemPrefix ?? m.itemPrefix, submodules: [] };
    if (existing && m.itemPrefix && existing.itemPrefix !== m.itemPrefix) {
      issues.push({ level: "warning", path: m.path, message: `Module already uses prefix ${existing.itemPrefix}; file prefix ${m.itemPrefix} ignored (existing codes are never changed).` });
    }

    for (const s of m.submodules) {
      const ex = await matchSub(existing?._id ?? null, s);
      const subStatus: Status = !ex ? "create" : mode === "update-existing" && subNeedsUpdate(ex as unknown as ExistingSub, s) ? "update" : "existing";
      stats.submodules[subStatus]++;
      const existingSlugs = new Set((ex?.categories ?? []).map((c) => c.slug));
      const newCats = s.categories.filter((c) => !existingSlugs.has(c.slug));
      stats.categories.create += newCats.length;
      stats.categories.existing += s.categories.length - newCats.length;

      const seenItemKeys = new Set<string>();
      const items: PlanItem[] = [];
      for (const it of s.items) {
        const key = it.code?.toUpperCase() || (it.externalId !== undefined ? `ext:${it.externalId}` : `slug:${slugify(it.slug || it.name)}`);
        if (seenItemKeys.has(key)) {
          issues.push({ level: "warning", path: it.path, message: `Duplicate item "${it.name}" in file skipped` });
          continue;
        }
        seenItemKeys.add(key);
        const { doc, conflict } = await matchItem(existing?._id ?? null, ex?._id ?? null, it);
        if (conflict) {
          stats.items.conflict++;
          issues.push({ level: "error", path: it.path, message: conflict });
          items.push({ name: it.name, code: it.code, status: "conflict", reason: conflict });
          continue;
        }
        const d = doc as unknown as { _id: Types.ObjectId; code: string; name: string; description?: string } | null;
        const st: Status = !d ? "create" : mode === "update-existing" ? "update" : "existing";
        stats.items[st]++;
        items.push({ name: it.name, code: d?.code ?? it.code, status: st, existingId: d ? String(d._id) : undefined });
        if (it.category && !s.categories.some((c) => c.slug === slugify(it.category!)) && !existingSlugs.has(slugify(it.category))) {
          issues.push({ level: "info", path: it.path, message: `Category "${it.category}" will be created in "${s.name}".` });
        }
      }
      pm.submodules.push({
        name: s.name,
        slug: s.slug,
        externalId: s.externalId,
        status: subStatus,
        existingId: ex ? String(ex._id) : undefined,
        categories: { create: newCats.map((c) => c.name), existing: s.categories.length - newCats.length },
        items,
      });
    }
    plan.push(pm);
  }

  const fatal = summaries.every((f) => !f.ok) || plan.length === 0;
  if (!plan.length && !issues.some((i) => i.level === "error")) {
    issues.push({ level: "warning", path: "", message: "Nothing to import: no modules found in the selected files." });
  }
  return { files: summaries, plan, stats, issues, canCommit: !fatal, normalized: modules };
}

/* ── Images referenced by items ──────────────────────────── */

async function resolveImage(img: NonNullable<NormItem["images"]>[number], moduleId: Types.ObjectId, moduleSlug: string, adminId: string, issues: ImportIssue[], path: string) {
  const obj = typeof img === "string" ? { url: img } : img;
  // Already in the Media Library (by stored path or by /uploads URL)?
  const localId = obj.publicId ?? (obj.url?.startsWith("/uploads/") ? obj.url.slice("/uploads/".length) : undefined);
  if (localId) {
    const found = await MediaModel.findOne({ publicId: localId }).select("_id").lean();
    if (found) return { id: found._id, alt: obj.alt ?? "", isMain: !!obj.isMain };
    if (!obj.url || obj.url.startsWith("/uploads/")) {
      issues.push({ level: "warning", path, message: `Image ${localId} not found in Media Library; skipped.` });
      return null;
    }
  }
  if (!obj.url) return null;
  try {
    // Remote image → downloaded and stored locally under uploads/gruhvaa/modules/<module>/items/.
    const stored = await storeRemoteImage(obj.url, folderFor("items", moduleSlug));
    const created = await createMediaRecord({ ...stored, originalName: stored.originalName }, moduleId, adminId);
    if (obj.alt) await MediaModel.updateOne({ _id: created._id }, { $set: { alt: obj.alt } });
    return { id: created._id as Types.ObjectId, alt: obj.alt ?? "", isMain: !!obj.isMain };
  } catch (e) {
    issues.push({ level: "warning", path, message: `Could not download image ${obj.url}: ${(e as Error).message}` });
    return null;
  }
}

/* ── Commit ──────────────────────────────────────────────── */

async function uniquePrefix(desired: string) {
  const base = desired.slice(0, 6);
  let p = base;
  for (let i = 2; await ModuleModel.exists({ itemPrefix: p, deletedAt: null }); i++) p = `${base}${i}`.slice(0, 8);
  return p;
}

export async function commitImport(files: RawFile[], mode: ImportMode, admin: { id: string; name: string }) {
  const started = Date.now();
  const analysis = await analyzeImport(files, mode);
  const issues = [...analysis.issues];
  if (!analysis.canCommit) {
    const rec = await JsonImportModel.create({ files: analysis.files, mode, status: "failed", stats: analysis.stats, issues, createdBy: admin.id, durationMs: Date.now() - started });
    return { importId: String(rec._id), status: "failed" as const, stats: analysis.stats, issues };
  }
  const applied: ImportStats = { modules: emptyBucket(), submodules: emptyBucket(), categories: emptyBucket(), items: emptyBucket(), images: { linked: 0, skipped: 0 } };
  const importRec = new JsonImportModel({ files: analysis.files, mode, status: "completed", createdBy: admin.id });
  const touchedModules = new Set<string>();
  const touchedSubs = new Set<string>();
  let failures = 0;

  for (const m of analysis.normalized) {
    try {
      let mod = await ModuleModel.findOne({ slug: m.slug, deletedAt: null });
      if (!mod) {
        const code = await nextCode(moduleCounterSpec());
        const itemPrefix = await uniquePrefix(m.itemPrefix ?? suggestPrefix(m.name));
        mod = await ModuleModel.create({
          name: m.name,
          slug: m.slug,
          code,
          itemPrefix,
          description: m.description ?? "",
          icon: m.icon ?? "LayoutGrid",
          fields: (m.fields ?? []).map((f, i) => ({ ...f, order: i })),
          order: m.order ?? (await ModuleModel.countDocuments({ deletedAt: null })),
          isFeatured: m.isFeatured ?? false,
          isActive: m.isActive ?? true,
          source: { importId: importRec._id, file: m.file },
        });
        applied.modules.create++;
      } else if (mode === "update-existing" && moduleNeedsUpdate(mod, m)) {
        if (m.name) mod.name = m.name;
        if (m.description) mod.description = m.description;
        if (m.isFeatured !== undefined) mod.isFeatured = m.isFeatured;
        if (m.isActive !== undefined) mod.isActive = m.isActive;
        if (m.order !== undefined) mod.order = m.order;
        await mod.save();
        applied.modules.update++;
      } else applied.modules.existing++;
      await ensureCounter(itemCounterSpec(mod));
      await ensureCounter(submoduleCounterSpec(mod));
      touchedModules.add(String(mod._id));

      // Reserve codes for all new submodules in one atomic step.
      const subMatches = await Promise.all(m.submodules.map((s) => matchSub(mod!._id, s)));
      const newCount = subMatches.filter((x) => !x).length;
      const subCodes = await reserveCodes(submoduleCounterSpec(mod), newCount);
      let orderBase = await SubmoduleModel.countDocuments({ module: mod._id, deletedAt: null });

      for (let si = 0; si < m.submodules.length; si++) {
        const s = m.submodules[si];
        let sub = subMatches[si] ? await SubmoduleModel.findById(subMatches[si]!._id) : null;
        if (!sub) {
          sub = await SubmoduleModel.create({
            module: mod._id,
            name: s.name,
            slug: s.slug,
            code: subCodes.shift()!,
            description: s.description ?? "",
            order: s.order ?? orderBase++,
            categories: s.categories.map((c, i) => ({ name: c.name, slug: c.slug, order: i, ...(c.materialGuide ? { materialGuide: c.materialGuide } : {}) })),
            ...(hasGuide(s.materialGuide) ? { materialGuide: s.materialGuide } : {}),
            isCommon: s.isCommon ?? false,
            isGruhvaaPick: s.isGruhvaaPick ?? false,
            isActive: s.isActive ?? true,
            source: { importId: importRec._id, externalId: s.externalId, file: m.file },
          });
          applied.submodules.create++;
          applied.categories.create += s.categories.length;
        } else {
          let changed = false;
          if (mode === "update-existing" && subNeedsUpdate(sub as unknown as ExistingSub, s)) {
            if (s.name) sub.name = s.name;
            if (s.description) sub.description = s.description;
            if (hasGuide(s.materialGuide)) sub.set("materialGuide", s.materialGuide);
            if (s.isCommon !== undefined) sub.isCommon = s.isCommon;
            if (s.isGruhvaaPick !== undefined) sub.isGruhvaaPick = s.isGruhvaaPick;
            if (s.isActive !== undefined) sub.isActive = s.isActive;
            if (s.order !== undefined) sub.order = s.order;
            for (const c of s.categories) {
              if (!c.materialGuide) continue;
              const existingCat = sub.categories.find((e) => e.slug === c.slug);
              if (existingCat) existingCat.set("materialGuide", c.materialGuide);
            }
            changed = true;
            applied.submodules.update++;
          } else applied.submodules.existing++;
          if (s.externalId && !sub.source?.externalId) {
            sub.source = { ...(sub.source ?? {}), externalId: s.externalId, file: m.file } as never;
            changed = true;
          }
          const have = new Set((sub.categories ?? []).map((c) => c.slug));
          let ord = (sub.categories ?? []).length;
          for (const c of s.categories) {
            if (have.has(c.slug)) {
              applied.categories.existing++;
              continue;
            }
            sub.categories.push({ name: c.name, slug: c.slug, order: ord++, isActive: true, ...(c.materialGuide ? { materialGuide: c.materialGuide } : {}) });
            have.add(c.slug);
            applied.categories.create++;
            changed = true;
          }
          if (changed) await sub.save();
        }
        touchedSubs.add(String(sub._id));

        // Items
        const seen = new Set<string>();
        for (const it of s.items) {
          const key = it.code?.toUpperCase() || (it.externalId !== undefined ? `ext:${it.externalId}` : `slug:${slugify(it.slug || it.name)}`);
          if (seen.has(key)) continue;
          seen.add(key);
          try {
            const { doc, conflict } = await matchItem(mod._id, sub._id, it);
            if (conflict) {
              applied.items.conflict++;
              continue;
            }
            if (doc && mode === "skip-existing") {
              applied.items.existing++;
              continue;
            }
            // Category (create on demand).
            let categoryId: Types.ObjectId | null = null;
            if (it.category) {
              const cslug = slugify(it.category);
              let cat = sub.categories.find((c) => c.slug === cslug);
              if (!cat) {
                sub.categories.push({ name: it.category, slug: cslug, order: sub.categories.length, isActive: true });
                await sub.save();
                cat = sub.categories.find((c) => c.slug === cslug);
                applied.categories.create++;
              }
              categoryId = (cat?._id as Types.ObjectId) ?? null;
            }
            const images: { media: Types.ObjectId; alt: string; isMain: boolean; order: number }[] = [];
            for (const [ii, img] of (it.images ?? []).entries()) {
              const r = await resolveImage(img, mod._id, mod.slug, admin.id, issues, `${it.path}.images[${ii}]`);
              if (r) {
                images.push({ media: r.id, alt: r.alt, isMain: r.isMain, order: images.length });
                applied.images!.linked++;
              } else applied.images!.skipped++;
            }
            if (images.length && !images.some((i) => i.isMain)) images[0].isMain = true;

            const fields = {
              name: it.name,
              description: it.description,
              attributes: it.attributes,
              specifications: it.specifications,
              tags: it.tags,
              palette: it.palette,
              isFeatured: it.isFeatured,
              isGruhvaaPick: it.isGruhvaaPick,
              tier: it.tier,
            };
            if (doc) {
              // update-existing: only overwrite fields actually provided in the file.
              const d = await ItemModel.findById((doc as unknown as { _id: Types.ObjectId })._id);
              if (!d) continue;
              for (const [k, v] of Object.entries(fields)) {
                if (v === undefined || v === "") continue;
                if (k === "attributes") d.attributes = { ...(d.attributes as object), ...(v as object) };
                else d.set(k, v);
              }
              if (categoryId) d.category = categoryId;
              if (images.length) d.images = images as never;
              if (it.isActive !== undefined) d.isActive = it.isActive;
              await d.save();
              if (images.length) await syncUsage("item", d._id, "images", images.map((i) => i.media));
              applied.items.update++;
            } else {
              const providedCode = it.code?.toUpperCase();
              const code = providedCode && /^[A-Z0-9][A-Z0-9-_]{0,39}$/.test(providedCode) && !(await ItemModel.exists({ code: providedCode })) ? providedCode : await nextCode(itemCounterSpec(mod));
              if (providedCode && code !== providedCode) issues.push({ level: "warning", path: it.path, message: `Code "${it.code}" invalid; assigned ${code}.` });
              let slug = slugify(it.slug || it.name) || code.toLowerCase();
              for (let n = 2; await ItemModel.exists({ submodule: sub._id, slug, deletedAt: null }); n++) slug = `${slugify(it.slug || it.name)}-${n}`;
              const created = await ItemModel.create({
                module: mod._id,
                submodule: sub._id,
                category: categoryId,
                code,
                slug,
                ...Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)),
                images,
                isActive: it.isActive ?? true,
                order: await ItemModel.countDocuments({ submodule: sub._id, deletedAt: null }),
                source: { importId: importRec._id, externalId: it.externalId !== undefined ? String(it.externalId) : undefined, file: m.file },
              });
              if (images.length) await syncUsage("item", created._id, "images", images.map((i) => i.media));
              applied.items.create++;
            }
          } catch (e) {
            failures++;
            issues.push({ level: "error", path: it.path, message: `Failed: ${(e as Error).message}` });
          }
        }
      }
    } catch (e) {
      failures++;
      issues.push({ level: "error", path: m.path, message: `Module import failed: ${(e as Error).message}` });
    }
  }

  for (const id of touchedSubs) await recountSubmodule(id);
  for (const id of touchedModules) await recountModule(id);

  importRec.status = failures ? "partial" : "completed";
  importRec.stats = applied;
  importRec.issues = issues.slice(0, 2000) as never;
  importRec.durationMs = Date.now() - started;
  await importRec.save();

  await logActivity(
    { kind: "ADMIN", id: admin.id, name: admin.name },
    "import.commit",
    "json_import",
    importRec._id,
    `Imported ${analysis.files.map((f) => f.name).join(", ")} — ${applied.modules.create} modules, ${applied.submodules.create} submodules, ${applied.categories.create} categories, ${applied.items.create} items created`,
  );

  return { importId: String(importRec._id), status: importRec.status, stats: applied, issues };
}
