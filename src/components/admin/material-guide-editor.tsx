"use client";

import { Plus, X } from "lucide-react";
import { Field, Input, Textarea } from "@/components/ui/form-controls";
import { Button } from "@/components/ui/button";

/** Editable material guidance. In "override" mode every key is optional and empty means "inherit". */
export type GuideDraft = {
  recommendedMaterials: string[];
  alternatives: string[];
  bestFor: string;
  serviceLife: { display: string; note: string };
  selectionNotes: string[];
  shortTag: string;
};

export const emptyGuide = (): GuideDraft => ({ recommendedMaterials: [], alternatives: [], bestFor: "", serviceLife: { display: "", note: "" }, selectionNotes: [], shortTag: "" });

export function toDraft(g: Partial<GuideDraft> | null | undefined): GuideDraft {
  const e = emptyGuide();
  return {
    recommendedMaterials: g?.recommendedMaterials ?? e.recommendedMaterials,
    alternatives: g?.alternatives ?? e.alternatives,
    bestFor: g?.bestFor ?? "",
    serviceLife: { display: g?.serviceLife?.display ?? "", note: g?.serviceLife?.note ?? "" },
    selectionNotes: g?.selectionNotes ?? e.selectionNotes,
    shortTag: g?.shortTag ?? "",
  };
}

const clean = (list: string[]) => list.map((s) => s.trim()).filter(Boolean);

/** Full guide for an item type (submodule). Returns null when nothing is filled in. */
export function draftToGuide(d: GuideDraft) {
  const g = {
    recommendedMaterials: clean(d.recommendedMaterials),
    alternatives: clean(d.alternatives),
    bestFor: d.bestFor.trim(),
    serviceLife: { display: d.serviceLife.display.trim(), note: d.serviceLife.note.trim() },
    selectionNotes: clean(d.selectionNotes),
    shortTag: d.shortTag.trim(),
  };
  const empty = !g.recommendedMaterials.length && !g.alternatives.length && !g.bestFor && !g.serviceLife.display && !g.serviceLife.note && !g.selectionNotes.length && !g.shortTag;
  return empty ? null : g;
}

/** Variety override: only keys that are filled in (they replace the item type's values). */
export function draftToOverride(d: GuideDraft) {
  const out: Record<string, unknown> = {};
  if (clean(d.recommendedMaterials).length) out.recommendedMaterials = clean(d.recommendedMaterials);
  if (clean(d.alternatives).length) out.alternatives = clean(d.alternatives);
  if (d.bestFor.trim()) out.bestFor = d.bestFor.trim();
  if (d.serviceLife.display.trim() || d.serviceLife.note.trim()) out.serviceLife = { display: d.serviceLife.display.trim(), note: d.serviceLife.note.trim() };
  if (clean(d.selectionNotes).length) out.selectionNotes = clean(d.selectionNotes);
  if (d.shortTag.trim()) out.shortTag = d.shortTag.trim();
  return Object.keys(out).length ? out : null;
}

function ListEditor({ label, values, onChange, placeholder }: { label: string; values: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium">{label}</p>
      <ul className="space-y-1.5">
        {values.map((v, i) => (
          <li key={i} className="flex items-center gap-2">
            <Input value={v} placeholder={placeholder} onChange={(e) => onChange(values.map((x, j) => (j === i ? e.target.value : x)))} className="h-9 text-sm" />
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => onChange(values.filter((_, j) => j !== i))} aria-label="Remove">
              <X />
            </Button>
          </li>
        ))}
      </ul>
      <Button type="button" className="mt-1.5" size="sm" variant="ghost" onClick={() => onChange([...values, ""])}>
        <Plus /> Add
      </Button>
    </div>
  );
}

export function MaterialGuideEditor({ value, onChange, override = false }: { value: GuideDraft; onChange: (v: GuideDraft) => void; override?: boolean }) {
  const set = <K extends keyof GuideDraft>(k: K, v: GuideDraft[K]) => onChange({ ...value, [k]: v });
  const hint = override ? "Leave empty to use the item type's value." : undefined;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <ListEditor label="Recommended materials" values={value.recommendedMaterials} onChange={(v) => set("recommendedMaterials", v)} placeholder="e.g. BWP plywood + 1 mm laminate" />
      <ListEditor label="Alternatives" values={value.alternatives} onChange={(v) => set("alternatives", v)} placeholder="e.g. HDHMR board" />
      <Field label="Best for" hint={hint} className="sm:col-span-2">
        <Input value={value.bestFor} onChange={(e) => set("bestFor", e.target.value)} />
      </Field>
      <Field label="Service life (display)" hint={hint ?? "Short, e.g. 10–15 years"}>
        <Input value={value.serviceLife.display} onChange={(e) => set("serviceLife", { ...value.serviceLife, display: e.target.value })} />
      </Field>
      <Field label="Service life note" hint={hint}>
        <Input value={value.serviceLife.note} onChange={(e) => set("serviceLife", { ...value.serviceLife, note: e.target.value })} />
      </Field>
      <div className="sm:col-span-2">
        <ListEditor label="Selection notes" values={value.selectionNotes} onChange={(v) => set("selectionNotes", v)} placeholder="Things to check when choosing" />
      </div>
      <Field label="Short tag" hint={hint ?? "Shown on cards, e.g. Moisture-safe"}>
        <Input value={value.shortTag} maxLength={60} onChange={(e) => set("shortTag", e.target.value)} />
      </Field>
    </div>
  );
}
