import { z } from "zod";
import { FIELD_TYPES } from "@/types/fields";
import { ITEM_TIERS, materialGuideOverrideSchema, materialGuideSchema, type MaterialGuide, type MaterialGuideOverride } from "@/lib/validation/schemas";

/**
 * ── Supported input formats ────────────────────────────────
 *
 * 1. "library" — the existing Gruhvaa library exports (e.g. material-library.json):
 *    { project, library, slug, description, albums: [{ id, slug, name, subcategories: string[] }] }
 *
 * 2. "index" — the library manifest (index.json). Informational: lists library files.
 *
 * 3. "gruhvaa-import/v1" — the documented, full-fidelity format for future modules,
 *    supporting nested modules → submodules → categories → items with metadata.
 *    See docs/JSON_IMPORT_SCHEMA.md.
 */

export const legacyAlbumSchema = z.object({
  id: z.union([z.number(), z.string()]).optional(),
  slug: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1, "Album name is required"),
  description: z.string().optional(),
  subcategories: z.array(z.union([z.string(), z.object({ name: z.string() })])).optional().default([]),
});

export const legacyLibrarySchema = z.object({
  project: z.string().optional(),
  library: z.string().trim().min(1),
  slug: z.string().trim().min(1).optional(),
  description: z.string().optional(),
  total_albums: z.number().optional(),
  total_subcategories: z.number().optional(),
  albums: z.array(z.unknown()),
});

export const indexSchema = z.object({
  project: z.string().optional(),
  total_libraries: z.number().optional(),
  libraries: z.array(
    z.object({
      library: z.string(),
      slug: z.string().optional(),
      file: z.string(),
      description: z.string().optional(),
      total_albums: z.number().optional(),
      total_subcategories: z.number().optional(),
    }),
  ),
});

const v1Image = z.union([
  z.url(),
  z.object({ url: z.url().optional(), publicId: z.string().optional(), alt: z.string().max(200).optional(), isMain: z.boolean().optional() }),
]);

export const v1ItemSchema = z.object({
  externalId: z.union([z.string(), z.number()]).optional(),
  code: z.string().trim().max(40).optional(),
  name: z.string().trim().min(1, "Item name is required").max(200),
  slug: z.string().trim().max(200).optional(),
  description: z.string().max(5000).optional(),
  category: z.string().trim().max(160).optional(),
  attributes: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.array(z.string()), z.null()])).optional(),
  specifications: z.array(z.object({ label: z.string().min(1), value: z.string().min(1) })).optional(),
  tags: z.array(z.string()).optional(),
  palette: z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).optional(),
  images: z.array(v1Image).optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isGruhvaaPick: z.boolean().optional(),
  tier: z.enum(ITEM_TIERS).optional(),
});

export const v1CategorySchema = z.union([
  z.string(),
  z.object({ name: z.string(), materialGuide: materialGuideOverrideSchema.optional() }),
]);

export const v1SubmoduleSchema = z.object({
  externalId: z.union([z.string(), z.number()]).optional(),
  slug: z.string().trim().max(160).optional(),
  name: z.string().trim().min(1, "Submodule name is required").max(160),
  description: z.string().max(2000).optional(),
  categories: z.array(v1CategorySchema).optional(),
  materialGuide: materialGuideSchema.optional(),
  isCommon: z.boolean().optional(),
  isGruhvaaPick: z.boolean().optional(),
  isActive: z.boolean().optional(),
  order: z.number().int().min(0).optional(),
  items: z.array(z.unknown()).optional(),
});

export const v1ModuleSchema = z.object({
  slug: z.string().trim().max(120).optional(),
  name: z.string().trim().min(2, "Module name is required").max(120),
  description: z.string().max(2000).optional(),
  itemPrefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,8}$/).optional(),
  icon: z.string().max(40).optional(),
  order: z.number().int().min(0).optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  fields: z
    .array(
      z.object({
        key: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,49}$/),
        label: z.string().min(1).max(80),
        type: z.enum(FIELD_TYPES).default("text"),
        options: z.array(z.string()).optional(),
        unit: z.string().optional(),
        group: z.string().optional(),
        filterable: z.boolean().optional(),
        showInCard: z.boolean().optional(),
      }),
    )
    .optional(),
  submodules: z.array(z.unknown()).optional().default([]),
});

export const v1FileSchema = z.object({
  $schema: z.literal("gruhvaa-import/v1"),
  modules: z.array(z.unknown()).min(1),
  /** Free-form provenance (e.g. guidance_note from the material guide). Ignored by the importer. */
  metadata: z.record(z.string(), z.unknown()).optional(),
});

/* ── Normalised, format-independent representation ─────── */

export type NormItem = z.infer<typeof v1ItemSchema> & { path: string };
export type NormCategory = { name: string; slug: string; materialGuide?: MaterialGuideOverride };
export type NormSubmodule = {
  path: string;
  externalId?: string;
  slug: string;
  name: string;
  description?: string;
  categories: NormCategory[];
  materialGuide?: MaterialGuide;
  isCommon?: boolean;
  isGruhvaaPick?: boolean;
  isActive?: boolean;
  order?: number;
  items: NormItem[];
};
export type NormModule = {
  path: string;
  file: string;
  slug: string;
  name: string;
  description?: string;
  itemPrefix?: string;
  icon?: string;
  order?: number;
  isFeatured?: boolean;
  isActive?: boolean;
  fields?: z.infer<typeof v1ModuleSchema>["fields"];
  submodules: NormSubmodule[];
};

export type ImportIssue = { level: "error" | "warning" | "info"; path: string; message: string };
