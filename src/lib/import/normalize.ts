import { slugify } from "@/lib/utils";
import {
  indexSchema,
  legacyAlbumSchema,
  legacyLibrarySchema,
  v1FileSchema,
  v1ItemSchema,
  v1ModuleSchema,
  v1SubmoduleSchema,
  type ImportIssue,
  type NormCategory,
  type NormItem,
  type NormModule,
  type NormSubmodule,
} from "./schema";

export type DetectedFormat = "library" | "index" | "gruhvaa-import/v1" | "unknown";

export function detectFormat(json: unknown): DetectedFormat {
  if (!json || typeof json !== "object" || Array.isArray(json)) return "unknown";
  const o = json as Record<string, unknown>;
  if (o.$schema === "gruhvaa-import/v1") return "gruhvaa-import/v1";
  if (Array.isArray(o.albums) && typeof o.library === "string") return "library";
  if (Array.isArray(o.libraries)) return "index";
  return "unknown";
}

function zodIssues(path: string, err: { issues: { path: PropertyKey[]; message: string }[] }): ImportIssue[] {
  return err.issues.map((i) => ({ level: "error", path: [path, ...i.path.map(String)].filter(Boolean).join("."), message: i.message }));
}

function normCategories(path: string, raw: (string | { name: string; materialGuide?: NormCategory["materialGuide"] })[] | undefined, issues: ImportIssue[]) {
  const seen = new Map<string, string>();
  const out: NormCategory[] = [];
  (raw ?? []).forEach((c, i) => {
    const name = (typeof c === "string" ? c : c?.name ?? "").trim();
    if (!name) {
      issues.push({ level: "warning", path: `${path}.categories[${i}]`, message: "Empty category name skipped" });
      return;
    }
    const slug = slugify(name);
    if (seen.has(slug)) {
      issues.push({ level: "warning", path: `${path}.categories[${i}]`, message: `Duplicate category "${name}" (same as "${seen.get(slug)}") skipped` });
      return;
    }
    seen.set(slug, name);
    const guide = typeof c === "string" ? undefined : c.materialGuide;
    out.push(guide && Object.keys(guide).length ? { name, slug, materialGuide: guide } : { name, slug });
  });
  return out;
}

/** Merges submodules that resolve to the same identity within one module. */
function addSubmodule(list: NormSubmodule[], sub: NormSubmodule, issues: ImportIssue[]) {
  const dup = list.find((s) => (sub.externalId && s.externalId === sub.externalId) || s.slug === sub.slug);
  if (!dup) {
    list.push(sub);
    return;
  }
  issues.push({ level: "warning", path: sub.path, message: `Duplicate submodule "${sub.name}" merged into "${dup.name}"` });
  for (const c of sub.categories) if (!dup.categories.some((d) => d.slug === c.slug)) dup.categories.push(c);
  dup.items.push(...sub.items);
}

export function normalizeFile(fileName: string, json: unknown): { format: DetectedFormat; modules: NormModule[]; issues: ImportIssue[]; manifest?: { library: string; file: string }[] } {
  const issues: ImportIssue[] = [];
  const format = detectFormat(json);

  if (format === "unknown") {
    issues.push({ level: "error", path: fileName, message: "Unrecognised JSON structure. Expected a Gruhvaa library export, index.json, or gruhvaa-import/v1." });
    return { format, modules: [], issues };
  }

  if (format === "index") {
    const parsed = indexSchema.safeParse(json);
    if (!parsed.success) return { format, modules: [], issues: zodIssues(fileName, parsed.error) };
    issues.push({ level: "info", path: fileName, message: `Library manifest listing ${parsed.data.libraries.length} files. It is used to cross-check totals only.` });
    return { format, modules: [], issues, manifest: parsed.data.libraries.map((l) => ({ library: l.library, file: l.file })) };
  }

  if (format === "library") {
    const parsed = legacyLibrarySchema.safeParse(json);
    if (!parsed.success) return { format, modules: [], issues: zodIssues(fileName, parsed.error) };
    const lib = parsed.data;
    const modPath = `${fileName}`;
    const mod: NormModule = {
      path: modPath,
      file: fileName,
      slug: slugify(lib.slug || lib.library),
      name: lib.library.trim(),
      description: lib.description?.trim(),
      submodules: [],
    };
    lib.albums.forEach((rawAlbum, i) => {
      const path = `${fileName}.albums[${i}]`;
      const a = legacyAlbumSchema.safeParse(rawAlbum);
      if (!a.success) {
        issues.push(...zodIssues(path, a.error));
        return;
      }
      const slug = slugify(a.data.slug || a.data.name);
      addSubmodule(
        mod.submodules,
        {
          path,
          externalId: a.data.id !== undefined ? String(a.data.id) : undefined,
          slug,
          name: a.data.name,
          description: a.data.description,
          categories: normCategories(path, a.data.subcategories, issues),
          items: [],
        },
        issues,
      );
    });
    // Cross-check declared totals — report, never "fix", mismatches.
    if (lib.total_albums !== undefined && lib.total_albums !== lib.albums.length) {
      issues.push({ level: "info", path: fileName, message: `File declares ${lib.total_albums} albums but contains ${lib.albums.length}.` });
    }
    const subTotal = lib.albums.reduce<number>((n, a) => n + (Array.isArray((a as { subcategories?: unknown[] }).subcategories) ? (a as { subcategories: unknown[] }).subcategories.length : 0), 0);
    if (lib.total_subcategories !== undefined && lib.total_subcategories !== subTotal) {
      issues.push({ level: "info", path: fileName, message: `File declares ${lib.total_subcategories} subcategories but contains ${subTotal}.` });
    }
    return { format, modules: [mod], issues };
  }

  // gruhvaa-import/v1
  const file = v1FileSchema.safeParse(json);
  if (!file.success) return { format, modules: [], issues: zodIssues(fileName, file.error) };
  const modules: NormModule[] = [];
  file.data.modules.forEach((rawMod, mi) => {
    const mpath = `${fileName}.modules[${mi}]`;
    const m = v1ModuleSchema.safeParse(rawMod);
    if (!m.success) {
      issues.push(...zodIssues(mpath, m.error));
      return;
    }
    const mod: NormModule = {
      path: mpath,
      file: fileName,
      slug: slugify(m.data.slug || m.data.name),
      name: m.data.name,
      description: m.data.description,
      itemPrefix: m.data.itemPrefix,
      icon: m.data.icon,
      order: m.data.order,
      isFeatured: m.data.isFeatured,
      isActive: m.data.isActive,
      fields: m.data.fields,
      submodules: [],
    };
    m.data.submodules.forEach((rawSub, si) => {
      const spath = `${mpath}.submodules[${si}]`;
      const s = v1SubmoduleSchema.safeParse(rawSub);
      if (!s.success) {
        issues.push(...zodIssues(spath, s.error));
        return;
      }
      const items: NormItem[] = [];
      (s.data.items ?? []).forEach((rawItem, ii) => {
        const ipath = `${spath}.items[${ii}]`;
        const it = v1ItemSchema.safeParse(rawItem);
        if (!it.success) {
          issues.push(...zodIssues(ipath, it.error));
          return;
        }
        items.push({ ...it.data, path: ipath });
      });
      addSubmodule(
        mod.submodules,
        {
          path: spath,
          externalId: s.data.externalId !== undefined ? String(s.data.externalId) : undefined,
          slug: slugify(s.data.slug || s.data.name),
          name: s.data.name,
          description: s.data.description,
          categories: normCategories(spath, s.data.categories, issues),
          materialGuide: s.data.materialGuide,
          isCommon: s.data.isCommon,
          isGruhvaaPick: s.data.isGruhvaaPick,
          isActive: s.data.isActive,
          order: s.data.order,
          items,
        },
        issues,
      );
    });
    modules.push(mod);
  });
  return { format, modules, issues };
}
