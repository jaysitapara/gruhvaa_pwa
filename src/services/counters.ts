import "server-only";
import type { Model, Types } from "mongoose";
import { IdCounterModel, ItemModel, ModuleModel, SubmoduleModel } from "@/models";

/**
 * Human-readable display codes (GS-01, MC-01 …).
 * - Issued with an atomic $inc so concurrent requests never get the same number.
 * - Collisions with existing codes (e.g. after an admin lowers "next") are skipped.
 * - Codes are labels only; relationships always use ObjectIds.
 * - Existing codes are never rewritten when a counter's prefix/format changes.
 */

export function formatCode(format: string, prefix: string, seq: number, padding: number) {
  return format.replace("{PREFIX}", prefix).replace("{SEQ}", String(seq).padStart(padding, "0")).toUpperCase();
}

type CounterSpec = {
  key: string;
  scope: "module" | "submodule" | "item";
  label: string;
  prefix: string;
  module?: Types.ObjectId | string | null;
};

export const counterKeys = {
  module: () => "module",
  submodule: (moduleId: string | Types.ObjectId) => `submodule:${moduleId}`,
  item: (moduleId: string | Types.ObjectId) => `item:${moduleId}`,
};

export async function ensureCounter(spec: CounterSpec) {
  return IdCounterModel.findOneAndUpdate(
    { key: spec.key },
    {
      $setOnInsert: {
        key: spec.key,
        scope: spec.scope,
        label: spec.label,
        prefix: spec.prefix,
        module: spec.module ?? null,
        start: 1,
        next: 1,
        padding: 2,
        format: "{PREFIX}-{SEQ}",
      },
    },
    { upsert: true, new: true },
  );
}

function modelForScope(scope: CounterSpec["scope"]): Model<{ code: string }> {
  if (scope === "module") return ModuleModel as unknown as Model<{ code: string }>;
  if (scope === "submodule") return SubmoduleModel as unknown as Model<{ code: string }>;
  return ItemModel as unknown as Model<{ code: string }>;
}

/** Atomically reserves and returns the next free display code for a counter. */
export async function nextCode(spec: CounterSpec): Promise<string> {
  await ensureCounter(spec);
  const model = modelForScope(spec.scope);
  for (let attempt = 0; attempt < 500; attempt++) {
    // Atomic reservation: the returned document is the state *before* increment.
    const counter = await IdCounterModel.findOneAndUpdate({ key: spec.key }, { $inc: { next: 1 } }, { new: false }).lean();
    if (!counter) throw new Error(`Counter ${spec.key} missing`);
    const code = formatCode(counter.format, counter.prefix, counter.next, counter.padding);
    const taken = await model.exists({ code });
    if (!taken) return code;
  }
  throw new Error(`Could not allocate a free code for ${spec.key}`);
}

/** Reserve `count` sequential codes in one atomic step (used by bulk import). */
export async function reserveCodes(spec: CounterSpec, count: number): Promise<string[]> {
  if (count <= 0) return [];
  await ensureCounter(spec);
  const model = modelForScope(spec.scope);
  const out: string[] = [];
  while (out.length < count) {
    const need = count - out.length;
    const counter = await IdCounterModel.findOneAndUpdate({ key: spec.key }, { $inc: { next: need } }, { new: false }).lean();
    if (!counter) throw new Error(`Counter ${spec.key} missing`);
    const candidates = Array.from({ length: need }, (_, i) => formatCode(counter.format, counter.prefix, counter.next + i, counter.padding));
    const taken = new Set((await model.find({ code: { $in: candidates } }).select("code").lean()).map((d) => d.code));
    out.push(...candidates.filter((c) => !taken.has(c)));
  }
  return out;
}

export function moduleCounterSpec(): CounterSpec {
  return { key: counterKeys.module(), scope: "module", label: "Modules", prefix: "MOD" };
}

export function submoduleCounterSpec(mod: { _id: Types.ObjectId | string; itemPrefix: string; name: string }): CounterSpec {
  return {
    key: counterKeys.submodule(mod._id),
    scope: "submodule",
    label: `${mod.name} · Submodules`,
    prefix: `${mod.itemPrefix}A`.slice(0, 8),
    module: mod._id,
  };
}

export function itemCounterSpec(mod: { _id: Types.ObjectId | string; itemPrefix: string; name: string }): CounterSpec {
  return { key: counterKeys.item(mod._id), scope: "item", label: `${mod.name} · Items`, prefix: mod.itemPrefix, module: mod._id };
}

/** Suggests an item prefix from a module name: "Material Library" → "ML". */
export function suggestPrefix(name: string) {
  const words = name
    .replace(/&/g, " ")
    .split(/[^A-Za-z0-9]+/)
    .filter((w) => w && !["and", "the", "of", "library"].includes(w.toLowerCase()));
  const letters = words.map((w) => w[0]).join("").toUpperCase();
  return (letters.length >= 2 ? letters : name.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "GV").slice(0, 4);
}
