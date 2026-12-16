/**
 * Back-fills the room-by-room fields on existing data. Safe to run repeatedly.
 *
 *   npm run migrate:rooms            # dry run: prints what would change
 *   npm run migrate:rooms -- --commit
 *
 * 1. Submodules created before this release become isCommon=true, so no existing album
 *    disappears from the client app. (New imports set isCommon explicitly.)
 * 2. isGruhvaaPick / tier / note / status defaults on submodules, items and likes.
 * 3. The 10 original libraries (JSON-data/index.json) are set inactive: clients see rooms only.
 * 4. Stored branding values that still equal the previous defaults move to the new palette,
 *    tagline and fonts. Values an admin changed are left alone.
 */
import mongoose from "mongoose";
import { connectDB } from "@/lib/db/connect";
import { ActivityLogModel, AppSettingsModel, ItemModel, LikeModel, ModuleModel, SubmoduleModel } from "@/models";
import { BRANDING_DEFAULTS } from "@/config/branding-defaults";

const COMMIT = process.argv.includes("--commit");

const OLD_LIBRARY_SLUGS = [
  "design-library",
  "furniture-library",
  "material-library",
  "hardware-library",
  "lighting-library",
  "surface-and-finishes-library",
  "electrical-and-automation-library",
  "decor-and-accessories-library",
  "project-library",
  "marketing-library",
];

/** The branding defaults shipped before this release. */
const PREVIOUS_DEFAULTS = {
  appName: "Gruhvaa Interior",
  tagline: "Interior design studio",
  welcomeHeadline: "Every material, finish and idea for your home — in one place.",
  welcomeText: "Explore curated libraries from the Gruhvaa studio, save what you love, and build your selection with us.",
  colors: {
    primary: "#1f3b33",
    primaryDeep: "#15302a",
    accent: "#b08a4e",
    accentInk: "#7e5f2b",
    background: "#eceae4",
    surface: "#f5f4f0",
    muted: "#dcd8cf",
    textMuted: "#55665e",
    onPrimaryMuted: "#bac6c0",
    theme: "#1f3b33",
  } as Record<string, string>,
  body: "jost",
};

type Change = { what: string; count: number };

async function main() {
  await connectDB();
  const changes: Change[] = [];
  const run = async (what: string, count: number, apply: () => Promise<unknown>) => {
    changes.push({ what, count });
    if (COMMIT && count > 0) await apply();
  };

  // 1–2. Submodules
  {
    const filter = { isCommon: { $exists: false } };
    await run("Submodules → isCommon=true (pre-existing albums)", await SubmoduleModel.countDocuments(filter), () => SubmoduleModel.updateMany(filter, { $set: { isCommon: true } }));
    const f2 = { isGruhvaaPick: { $exists: false } };
    await run("Submodules → isGruhvaaPick=false", await SubmoduleModel.countDocuments(f2), () => SubmoduleModel.updateMany(f2, { $set: { isGruhvaaPick: false } }));
  }
  // Items
  {
    const f1 = { isGruhvaaPick: { $exists: false } };
    await run("Items → isGruhvaaPick=false", await ItemModel.countDocuments(f1), () => ItemModel.updateMany(f1, { $set: { isGruhvaaPick: false } }));
    const f2 = { tier: { $exists: false } };
    await run("Items → tier=null", await ItemModel.countDocuments(f2), () => ItemModel.updateMany(f2, { $set: { tier: null } }));
  }
  // Likes
  {
    const f1 = { status: { $exists: false } };
    await run("Likes → status=shortlisted", await LikeModel.countDocuments(f1), () => LikeModel.updateMany(f1, { $set: { status: "shortlisted", statusUpdatedAt: null, statusUpdatedBy: null } }));
    const f2 = { note: { $exists: false } };
    await run("Likes → note=''", await LikeModel.countDocuments(f2), () => LikeModel.updateMany(f2, { $set: { note: "" } }));
  }

  // 3. Old libraries → inactive
  {
    const filter = { slug: { $in: OLD_LIBRARY_SLUGS }, deletedAt: null, isActive: true };
    const names = (await ModuleModel.find(filter).select("name").lean()).map((m) => m.name);
    await run(`Old libraries → inactive${names.length ? ` (${names.join(", ")})` : ""}`, names.length, () => ModuleModel.updateMany(filter, { $set: { isActive: false, isFeatured: false } }));
  }

  // 4. Branding
  {
    const doc = await AppSettingsModel.findOne({ key: "branding" }).lean();
    const value = (doc?.value ?? null) as Record<string, unknown> | null;
    if (value) {
      const next = structuredClone(value) as Record<string, unknown> & { colors?: Record<string, string>; typography?: Record<string, unknown>; footer?: Record<string, string> };
      const touched: string[] = [];
      for (const key of ["appName", "tagline", "welcomeHeadline", "welcomeText"] as const) {
        if (next[key] === PREVIOUS_DEFAULTS[key]) {
          next[key] = BRANDING_DEFAULTS[key];
          touched.push(key);
        }
      }
      next.colors = { ...(next.colors ?? {}) };
      for (const [k, oldHex] of Object.entries(PREVIOUS_DEFAULTS.colors)) {
        const cur = next.colors[k]?.toLowerCase();
        const target = (BRANDING_DEFAULTS.colors as Record<string, string>)[k];
        if ((cur === undefined || cur === oldHex) && cur !== target) {
          next.colors[k] = target;
          touched.push(`colors.${k}`);
        }
      }
      for (const k of ["text", "surfaceAlt"] as const) {
        if (!next.colors[k]) {
          next.colors[k] = BRANDING_DEFAULTS.colors[k];
          touched.push(`colors.${k}`);
        }
      }
      next.typography = { ...(next.typography ?? {}) };
      if (!next.typography.body || next.typography.body === PREVIOUS_DEFAULTS.body) {
        next.typography.body = BRANDING_DEFAULTS.typography.body;
        touched.push("typography.body");
      }
      next.footer = { ...(next.footer ?? {}) };
      for (const k of ["cities", "disclaimer"] as const) {
        if (!next.footer[k]) {
          next.footer[k] = BRANDING_DEFAULTS.footer[k];
          touched.push(`footer.${k}`);
        }
      }
      await run(`Branding → ${touched.join(", ") || "nothing"}`, touched.length, () => AppSettingsModel.updateOne({ key: "branding" }, { $set: { value: next } }));
    } else {
      changes.push({ what: "Branding → not customised; new defaults apply automatically", count: 0 });
    }
  }

  // Indexes for new fields / collections.
  if (COMMIT) {
    const { EnquiryModel, SelectionShareModel, OtpCodeModel } = await import("@/models");
    await Promise.all([SubmoduleModel.syncIndexes(), ItemModel.syncIndexes(), EnquiryModel.syncIndexes(), SelectionShareModel.syncIndexes(), OtpCodeModel.syncIndexes()]);
    await ActivityLogModel.create({ actorKind: "SYSTEM", actorName: "migrate-rooms", action: "migration.rooms", summary: changes.filter((c) => c.count).map((c) => `${c.what}: ${c.count}`).join("; ") });
  }

  console.log(`\n${COMMIT ? "APPLIED" : "DRY RUN"} — room-by-room migration\n`);
  for (const c of changes) console.log(`  ${String(c.count).padStart(6)}  ${c.what}`);
  if (!COMMIT) console.log("\nNothing was written. Re-run with --commit to apply.");
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
