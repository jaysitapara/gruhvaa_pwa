/**
 * Converts the studio's material guide (Module_Types_With_Material_Guidance.json) into a
 * gruhvaa-import/v1 file of rooms → item types → varieties, ready for the JSON importer.
 *
 *   npm run convert:guide -- <input.json>                      # dry run: prints tables, writes nothing
 *   npm run convert:guide -- <input.json> --write              # writes JSON-data/rooms/gruhvaa-rooms.v1.json
 *   npm run convert:guide -- <input.json> --out <dir> --write
 *
 * Then: npm run import:json -- ./JSON-data/rooms [--commit] [--update]
 *
 * The output is deterministic, and the importer matches records by slug/externalId, so
 * converting and importing again never creates duplicates.
 */
import path from "node:path";
import { promises as fs } from "node:fs";
import { slugify } from "@/lib/utils";
import { v1FileSchema, v1ModuleSchema, v1SubmoduleSchema } from "@/lib/import/schema";

/* ── Source shape ──────────────────────────────────────────── */
type SrcGuide = {
  recommended_materials?: string[];
  alternatives?: string[];
  best_for?: string;
  indicative_service_life_years?: string;
  selection_notes?: string[];
};
type SrcModule = { module: string; types: Record<string, string[]>; material_guidance?: Record<string, Record<string, SrcGuide>> };
type SrcFile = { modules: SrcModule[]; metadata?: Record<string, unknown> };

/* ── Output shape ──────────────────────────────────────────── */
type Guide = {
  recommendedMaterials: string[];
  alternatives: string[];
  bestFor: string;
  serviceLife: { display: string; note: string };
  selectionNotes: string[];
  shortTag: string;
};
type Override = Partial<Guide>;

/* ── Room configuration ────────────────────────────────────── */
const MERGE: Record<string, string> = {
  "Bedroom 2": "Kids / Guest Bedroom",
  "Bedroom 3": "Kids / Guest Bedroom",
  "Common Bathroom": "Bathroom",
  "Master Bathroom": "Bathroom",
  "Whole Home – Common Elements": "Whole Home",
};
const SKIP = new Set<string>(["Passage / Corridor"]);

const ROOMS: { name: string; prefix: string; icon: string; description: string }[] = [
  { name: "Living Room", prefix: "LR", icon: "Sofa", description: "Seating, TV wall, ceiling, lighting and décor for the main living space." },
  { name: "Kitchen", prefix: "KT", icon: "CookingPot", description: "Cabinets, countertop, backsplash, appliances and storage fittings." },
  { name: "Master Bedroom", prefix: "MB", icon: "BedDouble", description: "Bed, wardrobe, dressing, study and soft furnishings for the master bedroom." },
  { name: "Kids / Guest Bedroom", prefix: "KG", icon: "BedSingle", description: "Beds, wardrobes, study and storage for the kids' or guest bedroom." },
  { name: "Bathroom", prefix: "BT", icon: "Bath", description: "Vanity, sanitaryware, shower, tiles and accessories." },
  { name: "Dining Area", prefix: "DN", icon: "UtensilsCrossed", description: "Dining set, crockery unit, wash basin and lighting." },
  { name: "Entrance / Foyer", prefix: "EF", icon: "DoorOpen", description: "Main door, shoe storage, console and the first impression of your home." },
  { name: "Balcony", prefix: "BL", icon: "Flower2", description: "Seating, swing, greenery and outdoor-ready flooring." },
  { name: "Utility / Wash Area", prefix: "UT", icon: "WashingMachine", description: "Washing machine unit, sink, drying and storage." },
  { name: "Whole Home", prefix: "WH", icon: "House", description: "Doors, flooring, paint, lighting and electricals used across the home." },
];

const COMMON: Record<string, string[]> = {
  "Living Room": ["Sofa", "TV Unit", "TV Back Panel", "Feature Wall", "False Ceiling", "Chandelier", "Curtains", "Center Table", "Side Table", "Carpet / Rug", "Wall Panelling", "Display Unit"],
  "Dining Area": ["Dining Table", "Dining Chairs", "Crockery Unit", "Wash Basin Unit", "Pendant Light", "Partition Design"],
  Kitchen: ["Base Cabinets", "Wall Cabinets", "Tall Unit", "Countertop", "Backsplash", "Sink", "Faucet", "Chimney", "Hob", "Tandem Drawer", "Bottle Pull-out", "Corner Unit"],
  "Master Bedroom": ["Bed", "Headboard", "Bed Back Wall", "Bedside Tables", "Wardrobe", "Dressing Table", "Study Table", "TV Unit", "False Ceiling", "Curtains", "Wallpaper", "Wall Lights"],
  "Kids / Guest Bedroom": ["Bed", "Headboard", "Bedside Tables", "Wardrobe", "Study Table", "Study Chair", "Bookshelf", "Dressing Table", "TV Unit", "False Ceiling", "Curtains", "Wallpaper"],
  Bathroom: ["Wash Basin", "Vanity Unit", "Mirror", "Shower Partition", "Rain Shower", "Shower Niche", "WC", "Towel Rack", "Bathroom Accessories", "Wall Tiles", "Floor Tiles", "Exhaust Fan"],
  "Entrance / Foyer": ["Main Door", "Name Plate", "Shoe Cabinet", "Console Table", "Decorative Mirror", "Partition"],
  Balcony: ["Swing", "Balcony Chairs", "Planter Stands", "Vertical Garden", "Artificial Grass", "Outdoor Flooring"],
  "Utility / Wash Area": ["Washing Machine Unit", "Storage Cabinets", "Utility Sink", "Drying Rack", "Laundry Counter", "Wall Tiles"],
  "Whole Home": ["Internal Door Design", "Door Handles", "Flooring", "Skirting", "Wall Paint", "Texture Paint", "Cove Lighting", "Profile Lighting", "Downlights", "Switch Boards", "Fans", "Window Blinds"],
};

const EXPECTED_COMMON: Record<string, number> = {
  "Living Room": 12,
  "Dining Area": 6,
  Kitchen: 12,
  "Master Bedroom": 12,
  "Kids / Guest Bedroom": 12,
  Bathroom: 12,
  "Entrance / Foyer": 6,
  Balcony: 6,
  "Utility / Wash Area": 6,
  "Whole Home": 12,
};
const EXPECTED_COMMON_TOTAL = 96;

const PICKS: Record<string, string> = {
  "Living Room": "TV Back Panel",
  "Dining Area": "Crockery Unit",
  Kitchen: "Countertop",
  "Master Bedroom": "Wardrobe",
  "Kids / Guest Bedroom": "Study Table",
  Bathroom: "Vanity Unit",
  "Entrance / Foyer": "Shoe Cabinet",
  Balcony: "Swing",
  "Utility / Wash Area": "Washing Machine Unit",
  "Whole Home": "Cove Lighting",
};

/* ── Parsing helpers ───────────────────────────────────────── */
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const tidy = (s: string) => s.replace(/\s+/g, " ").trim();

/** "10–20 for a sound frame; …" → { display: "10–20 yrs", note: "For a sound frame; …" } */
export function parseServiceLife(raw: string | undefined): { display: string; note: string } {
  const s = tidy(raw ?? "");
  if (!s) return { display: "", note: "" };
  // LED operating hours.
  const hrs = s.match(/([\d,]+)\s*[–-]\s*([\d,]+)\s*operating hours/i);
  if (hrs) {
    const k = (n: string) => `${Math.round(Number(n.replace(/,/g, "")) / 1000)}k`;
    const rest = s.replace(/^.*?operating hours\s*/i, "").replace(/^\(([^)]*)\)\s*;?\s*/, "$1; ");
    return { display: `${k(hrs[1])}–${k(hrs[2])} hrs`, note: cap(tidy(rest.replace(/^[;,]\s*/, ""))) };
  }
  if (/^varies/i.test(s)) return { display: "Varies", note: cap(tidy(s.replace(/^varies\s*/i, ""))) };
  // Compound "Paint 5–10; wallpaper/panelling 5–12 (…)" → overall span.
  const ranges = [...s.matchAll(/(\d+)\s*[–-]\s*(\d+)(\+?)/g)];
  if (ranges.length > 1 && !/^\d/.test(s)) {
    const lo = Math.min(...ranges.map((r) => Number(r[1])));
    const hi = Math.max(...ranges.map((r) => Number(r[2])));
    const plus = ranges.some((r) => Number(r[2]) === hi && r[3]) ? "+" : "";
    return { display: `${lo}–${hi}${plus} yrs`, note: cap(tidy(s.replace(/\s*\(([^)]*)\)\s*$/, "; $1"))) };
  }
  const lead = s.match(/^(\d+)\s*[–-]\s*(\d+)(\+?)\s*(.*)$/);
  if (lead) {
    let note = tidy(lead[4]);
    const paren = note.match(/^\((.*)\)$/);
    if (paren) note = paren[1];
    note = note.replace(/^[;,]\s*/, "");
    return { display: `${lead[1]}–${lead[2]}${lead[3]} yrs`, note: cap(tidy(note)) };
  }
  return { display: s.length <= 24 ? s : "Varies", note: s.length <= 24 ? "" : s };
}

/** Curated card tags for the materials in the studio guide (first match wins). */
const TAGS: [RegExp, string][] = [
  [/^MR\/IS 303 plywood/i, "MR ply + laminate"],
  [/^BWP\/IS 710 plywood with sealed edges/i, "BWP ply, sealed edges"],
  [/^BWP\/IS 710 plywood/i, "BWP ply + laminate"],
  [/^Seasoned hardwood or structurally rated plywood/i, "Hardwood/ply frame + HR foam"],
  [/^Seasoned hardwood or engineered solid-core door/i, "Hardwood or solid-core door"],
  [/^Seasoned hardwood or quality plywood/i, "Hardwood or quality ply"],
  [/^Select a manufacturer-rated/i, "Manufacturer-rated material"],
  [/^Washable acrylic emulsion/i, "Washable acrylic emulsion"],
  [/^Gypsum board/i, "Gypsum board + GI frame"],
  [/^Certified LED/i, "Certified LED fittings"],
  [/^Polyester/i, "Polyester or poly-blend"],
  [/^Solution-dyed polypropylene/i, "Solution-dyed PP"],
  [/^Powder-coated aluminium or quality uPVC/i, "Aluminium or uPVC"],
  [/^Powder-coated aluminium/i, "Powder-coated aluminium"],
  [/^Quality float mirror/i, "Float glass + safety backing"],
  [/^Granite/i, "Granite"],
  [/^Vitreous china/i, "Vitreous china"],
  [/^AISI 304 stainless steel/i, "SS 304 or powder-coated"],
  [/^Anti-skid/i, "Anti-skid tile"],
  [/^Porcelain\/vitrified/i, "Vitrified tile"],
];

const ABBREV: [RegExp, string][] = [
  [/\bplywood\b/gi, "ply"],
  [/\bstainless steel\b/gi, "SS"],
  [/\bwith\b/gi, "+"],
];

/** Card tag (≤28 chars) from the first recommended material: curated, else the head noun phrase. */
export function shortTag(first: string | undefined) {
  if (!first) return "";
  const curated = TAGS.find(([re]) => re.test(first));
  if (curated) return curated[1];
  let t = first.split(/\s+(?:or|for|on|in|where|suited|suitable)\s+|,|\(|;/i)[0];
  for (const [re, sub] of ABBREV) t = t.replace(re, sub);
  t = tidy(t.replace(/\s*\+\s*/g, " + "));
  while (t.length > 28 && t.includes(" ")) t = t.slice(0, t.lastIndexOf(" ")).replace(/[\s+]+$/, "");
  return cap(t.slice(0, 28));
}

function toGuide(g: SrcGuide | undefined): Guide {
  const rec = (g?.recommended_materials ?? []).map(tidy).filter(Boolean).map(cap);
  return {
    recommendedMaterials: rec,
    alternatives: (g?.alternatives ?? []).map(tidy).filter(Boolean).map(cap),
    bestFor: cap(tidy(g?.best_for ?? "")),
    serviceLife: parseServiceLife(g?.indicative_service_life_years),
    selectionNotes: (g?.selection_notes ?? []).map(tidy).filter(Boolean),
    shortTag: shortTag(rec[0]),
  };
}

const KEYS: (keyof Guide)[] = ["recommendedMaterials", "alternatives", "bestFor", "serviceLife", "selectionNotes", "shortTag"];

function diffGuide(base: Guide, g: Guide): Override | undefined {
  const out: Override = {};
  for (const k of KEYS) if (JSON.stringify(base[k]) !== JSON.stringify(g[k])) (out as Record<string, unknown>)[k] = g[k];
  return Object.keys(out).length ? out : undefined;
}

/* ── Main ──────────────────────────────────────────────────── */
async function main() {
  const args = process.argv.slice(2);
  const write = args.includes("--write") || args.includes("--commit");
  const outIdx = args.indexOf("--out");
  const outDir = outIdx >= 0 ? args[outIdx + 1] : "JSON-data/rooms";
  const input = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--out");
  if (!input) throw new Error("Usage: npm run convert:guide -- <Module_Types_With_Material_Guidance.json> [--out dir] [--write]");

  const src = JSON.parse(await fs.readFile(input, "utf8")) as SrcFile;
  if (!Array.isArray(src.modules)) throw new Error("Input has no modules[] array.");
  const warnings: string[] = [];

  // 1. Merge source modules into rooms: type → { subtypes (ordered, unique), guidance by subtype }.
  type TypeAcc = { name: string; subtypes: string[]; guides: Map<string, SrcGuide> };
  const rooms = new Map<string, Map<string, TypeAcc>>();
  const sourceNames = new Set<string>();
  for (const m of src.modules) {
    sourceNames.add(m.module);
    if (SKIP.has(m.module)) continue;
    const room = MERGE[m.module] ?? m.module;
    if (!ROOMS.some((r) => r.name === room)) {
      warnings.push(`Unknown source module "${m.module}" skipped.`);
      continue;
    }
    const types = rooms.get(room) ?? new Map<string, TypeAcc>();
    rooms.set(room, types);
    for (const [typeName, subtypes] of Object.entries(m.types ?? {})) {
      const acc: TypeAcc = types.get(typeName) ?? { name: typeName, subtypes: [] as string[], guides: new Map() };
      types.set(typeName, acc);
      const guidance = m.material_guidance?.[typeName] ?? {};
      for (const st of subtypes) {
        const name = tidy(st);
        if (!acc.subtypes.includes(name)) acc.subtypes.push(name);
        const g = guidance[st];
        if (!g) continue;
        const prev = acc.guides.get(name);
        if (prev && JSON.stringify(prev) !== JSON.stringify(g)) warnings.push(`${room} › ${typeName} › ${name}: guidance differs between merged rooms; kept the first (${m.module} ignored).`);
        if (!prev) acc.guides.set(name, g);
      }
    }
  }
  for (const k of [...Object.keys(MERGE), ...SKIP]) if (!sourceNames.has(k)) warnings.push(`Expected source module "${k}" not found.`);

  // 2. Build v1 modules.
  type Row = { room: string; types: number; subtypes: number; common: number; picks: number; overrides: number; expected: number };
  const rows: Row[] = [];
  const lifeMap = new Map<string, { display: string; note: string }>();
  const modules = ROOMS.map((r, ri) => {
    const types = rooms.get(r.name) ?? new Map<string, TypeAcc>();
    const commonList = COMMON[r.name] ?? [];
    const missing = commonList.filter((c) => !types.has(c));
    if (missing.length) warnings.push(`${r.name}: common types not in source: ${missing.join(", ")}`);
    if (!types.has(PICKS[r.name])) warnings.push(`${r.name}: Gruhvaa Pick "${PICKS[r.name]}" not in source.`);

    const ordered = [...commonList.filter((c) => types.has(c)), ...[...types.keys()].filter((t) => !commonList.includes(t))];
    let common = 0;
    let picks = 0;
    let overrides = 0;
    let subtypeCount = 0;
    const roomSlug = slugify(r.name);

    const submodules = ordered.map((typeName, order) => {
      const acc = types.get(typeName)!;
      subtypeCount += acc.subtypes.length;
      for (const g of acc.guides.values()) {
        const raw = tidy(g.indicative_service_life_years ?? "");
        if (raw && !lifeMap.has(raw)) lifeMap.set(raw, parseServiceLife(raw));
      }
      // Base guide = the most frequent guidance among subtypes (ties → first seen).
      const counts = new Map<string, { n: number; g: SrcGuide }>();
      for (const st of acc.subtypes) {
        const g = acc.guides.get(st);
        if (!g) continue;
        const key = JSON.stringify(g);
        const c = counts.get(key);
        if (c) c.n++;
        else counts.set(key, { n: 1, g });
      }
      let best: SrcGuide | undefined;
      let bestN = 0;
      for (const { n, g } of counts.values()) if (n > bestN) [best, bestN] = [g, n];
      const base = toGuide(best);

      const categories = acc.subtypes.map((st) => {
        const g = acc.guides.get(st);
        const ov = g ? diffGuide(base, toGuide(g)) : undefined;
        if (ov) overrides++;
        return ov ? { name: st, materialGuide: ov } : st;
      });

      const isCommon = commonList.includes(typeName);
      const isGruhvaaPick = PICKS[r.name] === typeName;
      if (isCommon) common++;
      if (isGruhvaaPick) picks++;
      if (!best) warnings.push(`${r.name} › ${typeName}: no material guidance.`);

      return {
        externalId: `${roomSlug}/${slugify(typeName)}`,
        slug: slugify(typeName),
        name: typeName,
        order,
        isCommon,
        isGruhvaaPick,
        ...(best ? { materialGuide: base } : {}),
        categories,
      };
    });

    rows.push({ room: r.name, types: ordered.length, subtypes: subtypeCount, common, picks, overrides, expected: EXPECTED_COMMON[r.name] });
    return {
      slug: roomSlug,
      name: r.name,
      description: r.description,
      itemPrefix: r.prefix,
      icon: r.icon,
      order: ri,
      isFeatured: true,
      isActive: true,
      fields: [],
      submodules,
    };
  });

  const output = {
    $schema: "gruhvaa-import/v1" as const,
    metadata: {
      source: path.basename(input),
      title: src.metadata?.title,
      version: src.metadata?.version,
      guidance_note: src.metadata?.guidance_note,
      service_life_note: src.metadata?.service_life_note,
    },
    modules,
  };

  // 3. Validate against the importer's own schemas.
  const fileCheck = v1FileSchema.safeParse(output);
  const schemaErrors: string[] = fileCheck.success ? [] : fileCheck.error.issues.map((i) => `file.${i.path.join(".")}: ${i.message}`);
  modules.forEach((m, mi) => {
    const mc = v1ModuleSchema.safeParse(m);
    if (!mc.success) schemaErrors.push(...mc.error.issues.map((i) => `modules[${mi}].${i.path.join(".")}: ${i.message}`));
    m.submodules.forEach((s, si) => {
      const sc = v1SubmoduleSchema.safeParse(s);
      if (!sc.success) schemaErrors.push(...sc.error.issues.map((i) => `modules[${mi}].submodules[${si}] ${s.name}: ${i.path.join(".")}: ${i.message}`));
    });
  });

  // 4. Report.
  const pad = (s: string | number, n: number) => String(s).padEnd(n);
  const lpad = (s: string | number, n: number) => String(s).padStart(n);
  console.log(`\n${write ? "WRITE" : "DRY RUN"} — ${path.basename(input)} → gruhvaa-import/v1\n`);
  console.log(`${pad("Room", 22)}${lpad("types", 6)}${lpad("subtypes", 10)}${lpad("common", 8)}${lpad("expect", 8)}${lpad("picks", 7)}${lpad("overrides", 11)}`);
  for (const r of rows) {
    const flag = r.common !== r.expected ? "  ✗" : "";
    console.log(`${pad(r.room, 22)}${lpad(r.types, 6)}${lpad(r.subtypes, 10)}${lpad(r.common, 8)}${lpad(r.expected, 8)}${lpad(r.picks, 7)}${lpad(r.overrides, 11)}${flag}`);
  }
  const tot = rows.reduce((a, r) => ({ types: a.types + r.types, subtypes: a.subtypes + r.subtypes, common: a.common + r.common, picks: a.picks + r.picks, overrides: a.overrides + r.overrides }), { types: 0, subtypes: 0, common: 0, picks: 0, overrides: 0 });
  console.log(`${pad("TOTAL", 22)}${lpad(tot.types, 6)}${lpad(tot.subtypes, 10)}${lpad(tot.common, 8)}${lpad(EXPECTED_COMMON_TOTAL, 8)}${lpad(tot.picks, 7)}${lpad(tot.overrides, 11)}`);

  if (!write) {
    console.log("\nService life mapping:");
    for (const [raw, v] of lifeMap) console.log(`  ${pad(v.display, 14)} | ${v.note}\n  ${" ".repeat(14)} ← ${raw}`);
  }
  if (warnings.length) {
    console.log(`\nWarnings (${warnings.length}):`);
    for (const w of warnings) console.log(`  - ${w}`);
  }

  const problems: string[] = [];
  if (tot.common !== EXPECTED_COMMON_TOTAL) problems.push(`isCommon total is ${tot.common}, expected ${EXPECTED_COMMON_TOTAL}.`);
  for (const r of rows) if (r.common !== r.expected) problems.push(`${r.room}: isCommon ${r.common}, expected ${r.expected}.`);
  if (tot.picks !== 10) problems.push(`Gruhvaa Picks total is ${tot.picks}, expected 10.`);
  problems.push(...schemaErrors.slice(0, 20));
  if (problems.length) {
    console.error(`\nSTOPPED — nothing written:\n${problems.map((p) => `  ✗ ${p}`).join("\n")}`);
    process.exitCode = 1;
    return;
  }

  if (write) {
    await fs.mkdir(outDir, { recursive: true });
    const target = path.join(outDir, "gruhvaa-rooms.v1.json");
    await fs.writeFile(target, JSON.stringify(output, null, 2) + "\n");
    console.log(`\n✓ Wrote ${target}\nNext: npm run import:json -- ${outDir}            (preview)\n      npm run import:json -- ${outDir} --commit   (write)`);
  } else {
    console.log("\n✓ Checks passed. Nothing written. Re-run with --write to create the file.");
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
