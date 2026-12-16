"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ImagePlus, Plus, Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, SwitchRow, Textarea, Switch } from "@/components/ui/form-controls";
import { MediaPicker } from "@/components/admin/media-picker";
import { MediaImage } from "@/components/media/media-image";
import { saveItemAction } from "@/app/admin/actions";
import { cn, slugify } from "@/lib/utils";
import type { MediaLike } from "@/lib/media/url";
import type { FieldDefinition } from "@/types/fields";
import type { adminItem, moduleOptions, submoduleOptions } from "@/services/admin-queries";

type Initial = Awaited<ReturnType<typeof adminItem>>;
type Mod = Awaited<ReturnType<typeof moduleOptions>>[number];
type Sub = Awaited<ReturnType<typeof submoduleOptions>>[number];
type Img = { media: string; alt: string; isMain: boolean; preview: MediaLike | null };
type AttrVal = string | number | boolean | string[] | null;

export function ItemForm({ initial, modules, submodules, defaults }: { initial: Initial; modules: Mod[]; submodules: Sub[]; defaults?: { module: string; submodule: string } }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [picker, setPicker] = useState(false);
  const [v, setV] = useState({
    module: initial?.module ?? defaults?.module ?? "",
    submodule: initial?.submodule ?? defaults?.submodule ?? "",
    category: initial?.category ?? "",
    name: initial?.name ?? "",
    slug: initial?.slug ?? "",
    description: initial?.description ?? "",
    isActive: initial?.isActive ?? true,
    isFeatured: initial?.isFeatured ?? false,
    isGruhvaaPick: initial?.isGruhvaaPick ?? false,
    tier: (initial?.tier ?? "") as "" | "basic" | "standard" | "premium",
    order: initial?.order ?? 0,
  });
  const [attrs, setAttrs] = useState<Record<string, AttrVal>>(initial?.attributes ?? {});
  const [specs, setSpecs] = useState(initial?.specifications ?? []);
  const [variants, setVariants] = useState(initial?.variants ?? []);
  const [images, setImages] = useState<Img[]>(initial?.images ?? []);
  const [palette, setPalette] = useState<string[]>(initial?.palette ?? []);
  const [tags, setTags] = useState((initial?.tags ?? []).join(", "));
  const [related, setRelated] = useState(initial?.relatedItems ?? []);
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));

  const mod = modules.find((m) => m._id === v.module);
  const subs = useMemo(() => submodules.filter((s) => s.module === v.module), [submodules, v.module]);
  const sub = subs.find((s) => s._id === v.submodule);
  const fields: FieldDefinition[] = mod?.fields ?? [];
  const extraKeys = Object.keys(attrs).filter((k) => !fields.some((f) => f.key === k));

  const save = () =>
    start(async () => {
      const res = await saveItemAction(initial?._id ?? null, {
        ...v,
        category: v.category || null,
        attributes: attrs,
        specifications: specs.filter((s) => s.label && s.value),
        variants: variants.filter((x) => x.name).map((x) => ({ _id: x._id, name: x.name, sku: x.sku, image: x.image })),
        images: images.map((i) => ({ media: i.media, alt: i.alt, isMain: i.isMain })),
        palette,
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        relatedItems: related.map((r) => r._id),
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(`Saved ${res.data.code}`);
      if (!initial) router.replace(`/admin/items/${res.data.id}`);
      router.refresh();
    });

  const moveImg = (i: number, d: number) => setImages((a) => { const n = [...a]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); return n; });

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        <section className="grid gap-4 rounded-md border border-rule bg-surface p-5 sm:grid-cols-3">
          <Field label="Module">
            <NativeSelect value={v.module} onChange={(e) => setV((s) => ({ ...s, module: e.target.value, submodule: "", category: "" }))}>
              <option value="">Select…</option>
              {modules.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Submodule">
            <NativeSelect value={v.submodule} onChange={(e) => setV((s) => ({ ...s, submodule: e.target.value, category: "" }))} disabled={!v.module}>
              <option value="">Select…</option>
              {subs.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Category">
            <NativeSelect value={v.category} onChange={(e) => set("category", e.target.value)} disabled={!sub?.categories.length}>
              <option value="">None</option>
              {sub?.categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Name" className="sm:col-span-2">
            <Input value={v.name} onChange={(e) => { set("name", e.target.value); if (!initial) set("slug", slugify(e.target.value)); }} />
          </Field>
          <Field label="Slug">
            <Input value={v.slug} onChange={(e) => set("slug", e.target.value)} />
          </Field>
          <Field label="Description" className="sm:col-span-3">
            <Textarea value={v.description} onChange={(e) => set("description", e.target.value)} rows={4} />
          </Field>
        </section>

        <section className="rounded-md border border-rule bg-surface p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl">Images</h2>
            <Button size="sm" variant="outline" onClick={() => setPicker(true)} disabled={!v.module}><ImagePlus /> Add images</Button>
          </div>
          {images.length ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {images.map((img, i) => (
                <div key={img.media} className={cn("overflow-hidden rounded-md border", img.isMain ? "border-accent" : "border-rule")}>
                  <MediaImage media={img.preview} alt="" className="aspect-square w-full" sizes="200px" />
                  <div className="space-y-1.5 p-2">
                    <Input value={img.alt} placeholder="Alt text" onChange={(e) => setImages((a) => a.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} className="h-8 text-xs" />
                    <div className="flex items-center justify-between">
                      <button type="button" onClick={() => setImages((a) => a.map((x, j) => ({ ...x, isMain: j === i })))} className={cn("rounded p-1", img.isMain ? "text-accent" : "text-ink-muted")} title="Set as main"><Star className={cn("size-4", img.isMain && "fill-current")} /></button>
                      <div className="flex">
                        <button type="button" disabled={i === 0} onClick={() => moveImg(i, -1)} className="rounded p-1 disabled:opacity-30"><ArrowLeft className="size-4" /></button>
                        <button type="button" disabled={i === images.length - 1} onClick={() => moveImg(i, 1)} className="rounded p-1 disabled:opacity-30"><ArrowRight className="size-4" /></button>
                        <button type="button" onClick={() => setImages((a) => a.filter((_, j) => j !== i))} className="rounded p-1 text-danger"><X className="size-4" /></button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink-muted">No images yet.{!v.module && " Choose a module first."}</p>
          )}
          <MediaPicker open={picker} onOpenChange={setPicker} multiple kind="items" moduleId={v.module || null}
            onSelect={(ms) => setImages((a) => [...a, ...ms.filter((m) => !a.some((x) => x.media === m._id)).map((m, k) => ({ media: m._id, alt: m.alt, isMain: a.length === 0 && k === 0, preview: m }))])} />
        </section>

        {(fields.length > 0 || extraKeys.length > 0) && (
          <section className="rounded-md border border-rule bg-surface p-5">
            <h2 className="mb-4 text-xl">{mod?.name} details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.map((f) => <AttrInput key={f.key} field={f} value={attrs[f.key] ?? null} onChange={(val) => setAttrs((a) => ({ ...a, [f.key]: val }))} />)}
              {extraKeys.map((k) => (
                <Field key={k} label={`${k} (imported)`}>
                  <Input value={Array.isArray(attrs[k]) ? (attrs[k] as string[]).join(", ") : String(attrs[k] ?? "")} onChange={(e) => setAttrs((a) => ({ ...a, [k]: e.target.value }))} />
                </Field>
              ))}
            </div>
          </section>
        )}

        <section className="rounded-md border border-rule bg-surface p-5">
          <h2 className="mb-4 text-xl">Specifications</h2>
          <div className="space-y-2">
            {specs.map((s, i) => (
              <div key={i} className="flex gap-2">
                <Input placeholder="Label" value={s.label} onChange={(e) => setSpecs((x) => x.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} className="h-9 text-sm" />
                <Input placeholder="Value" value={s.value} onChange={(e) => setSpecs((x) => x.map((y, j) => (j === i ? { ...y, value: e.target.value } : y)))} className="h-9 text-sm" />
                <Button size="icon-sm" variant="ghost" onClick={() => setSpecs((x) => x.filter((_, j) => j !== i))}><Trash2 /></Button>
              </div>
            ))}
            <Button size="sm" variant="outline" onClick={() => setSpecs((x) => [...x, { label: "", value: "" }])}><Plus /> Add specification</Button>
          </div>
        </section>

        <section className="rounded-md border border-rule bg-surface p-5">
          <h2 className="mb-4 text-xl">Variants</h2>
          <div className="space-y-2">
            {variants.map((x, i) => (
              <div key={x._id || i} className="flex gap-2">
                <Input placeholder="Variant name" value={x.name} onChange={(e) => setVariants((a) => a.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)))} className="h-9 text-sm" />
                <Input placeholder="SKU" value={x.sku} onChange={(e) => setVariants((a) => a.map((y, j) => (j === i ? { ...y, sku: e.target.value } : y)))} className="h-9 w-40 text-sm" />
                <Button size="icon-sm" variant="ghost" onClick={() => setVariants((a) => a.filter((_, j) => j !== i))}><Trash2 /></Button>
              </div>
            ))}
            <Button size="sm" variant="outline" onClick={() => setVariants((a) => [...a, { _id: "", name: "", sku: "", image: null }])}><Plus /> Add variant</Button>
          </div>
        </section>
      </div>

      <aside className="space-y-4">
        <section className="space-y-4 rounded-md border border-rule bg-surface p-5">
          <SwitchRow label="Visible" description="Shown in the user app" checked={v.isActive} onCheckedChange={(c) => set("isActive", c)} />
          <SwitchRow label="Featured" checked={v.isFeatured} onCheckedChange={(c) => set("isFeatured", c)} />
          <SwitchRow label="Gruhvaa Pick" description="Pick badge and the home “Gruhvaa Picks” row" checked={v.isGruhvaaPick} onCheckedChange={(c) => set("isGruhvaaPick", c)} />
          <Field label="Tier" hint="Tag shown on the gallery card">
            <NativeSelect value={v.tier} onChange={(e) => set("tier", e.target.value as typeof v.tier)}>
              <option value="">None</option>
              <option value="basic">Basic</option>
              <option value="standard">Standard</option>
              <option value="premium">Premium</option>
            </NativeSelect>
          </Field>
          <Field label="Tags" hint="Comma separated">
            <Input value={tags} onChange={(e) => setTags(e.target.value)} />
          </Field>
          <div>
            <p className="mb-1.5 text-sm font-medium">Colour palette</p>
            <div className="flex flex-wrap gap-2">
              {palette.map((c, i) => (
                <span key={i} className="relative">
                  <input type="color" value={c} onChange={(e) => setPalette((p) => p.map((x, j) => (j === i ? e.target.value : x)))} className="size-9 cursor-pointer rounded border border-rule" />
                  <button type="button" onClick={() => setPalette((p) => p.filter((_, j) => j !== i))} className="absolute -right-1.5 -top-1.5 rounded-full bg-surface"><X className="size-3.5" /></button>
                </span>
              ))}
              <button type="button" onClick={() => setPalette((p) => [...p, "#dcd8cf"])} className="flex size-9 items-center justify-center rounded border border-dashed border-rule"><Plus className="size-4" /></button>
            </div>
          </div>
          <RelatedPicker excludeId={initial?._id} value={related} onChange={setRelated} />
        </section>
        <Button className="w-full" size="lg" loading={pending} onClick={save}>{initial ? "Save item" : "Create item"}</Button>
      </aside>
    </div>
  );
}

function AttrInput({ field, value, onChange }: { field: FieldDefinition; value: AttrVal; onChange: (v: AttrVal) => void }) {
  const label = `${field.label}${field.unit ? ` (${field.unit})` : ""}${field.required ? " *" : ""}`;
  const str = Array.isArray(value) ? value.join(", ") : value === null || value === undefined ? "" : String(value);
  switch (field.type) {
    case "textarea":
      return <Field label={label} className="sm:col-span-2"><Textarea value={str} onChange={(e) => onChange(e.target.value)} rows={3} /></Field>;
    case "number":
      return <Field label={label}><Input type="number" inputMode="decimal" value={str} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} /></Field>;
    case "boolean":
      return <Field label={label}><div className="flex h-11 items-center"><Switch checked={value === true} onCheckedChange={(c) => onChange(c)} /></div></Field>;
    case "select":
      return (
        <Field label={label}>
          <NativeSelect value={str} onChange={(e) => onChange(e.target.value || null)}>
            <option value="">—</option>
            {(field.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
          </NativeSelect>
        </Field>
      );
    case "color":
      return <Field label={label}><div className="flex gap-2"><input type="color" value={/^#[0-9a-f]{6}$/i.test(str) ? str : "#ffffff"} onChange={(e) => onChange(e.target.value)} className="h-11 w-14 rounded border border-rule" /><Input value={str} onChange={(e) => onChange(e.target.value)} /></div></Field>;
    case "multiselect":
    case "tags":
      return <Field label={label} hint="Comma separated"><Input value={str} onChange={(e) => onChange(e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} /></Field>;
    default:
      return <Field label={label}><Input type={field.type === "url" ? "url" : "text"} value={str} placeholder={field.type === "dimensions" ? "e.g. 2440 × 1220 mm" : undefined} onChange={(e) => onChange(e.target.value)} /></Field>;
  }
}

function RelatedPicker({ excludeId, value, onChange }: { excludeId?: string; value: { _id: string; label: string }[]; onChange: (v: { _id: string; label: string }[]) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ _id: string; label: string }[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = setTimeout(async () => {
      const res = await fetch(`/api/admin/items/search?q=${encodeURIComponent(q)}${excludeId ? `&exclude=${excludeId}` : ""}`);
      if (res.ok) setResults(await res.json());
    }, 250);
    return () => clearTimeout(t);
  }, [q, excludeId]);
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium">Related items</p>
      <ul className="mb-2 space-y-1">
        {value.map((r) => (
          <li key={r._id} className="flex items-center justify-between gap-2 rounded-sm bg-muted/50 px-2 py-1 text-xs">
            <span className="truncate">{r.label}</span>
            <button type="button" onClick={() => onChange(value.filter((x) => x._id !== r._id))}><X className="size-3.5" /></button>
          </li>
        ))}
      </ul>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search code or name" className="h-9 text-sm" />
      {q.trim().length >= 2 && results.length > 0 && (
        <ul className="mt-1 max-h-48 overflow-y-auto rounded-md border border-rule bg-bg text-sm">
          {results.filter((r) => !value.some((x) => x._id === r._id)).map((r) => (
            <li key={r._id}>
              <button type="button" onClick={() => { onChange([...value, r]); setQ(""); setResults([]); }} className="w-full truncate px-3 py-2 text-left hover:bg-primary/5">{r.label}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
