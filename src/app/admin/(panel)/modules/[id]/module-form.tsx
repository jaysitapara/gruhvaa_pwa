"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowDown, ArrowUp, FileDown, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, Input, NativeSelect, SwitchRow, Textarea, Checkbox } from "@/components/ui/form-controls";
import { ConfirmDialog } from "@/components/ui/dialog";
import { ImageField } from "@/components/admin/media-picker";
import { deleteModuleAction, saveModuleAction } from "@/app/admin/actions";
import { FIELD_TEMPLATES, FIELD_TYPES, type FieldDefinition } from "@/types/fields";
import { cn, slugify } from "@/lib/utils";
import type { MediaLike } from "@/lib/media/url";
import type { adminModule } from "@/services/admin-queries";

type Initial = Awaited<ReturnType<typeof adminModule>>;

export function ModuleForm({ initial }: { initial: Initial }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [v, setV] = useState({
    name: initial?.name ?? "",
    slug: initial?.slug ?? "",
    itemPrefix: initial?.itemPrefix ?? "",
    description: initial?.description ?? "",
    icon: initial?.icon ?? "LayoutGrid",
    coverImage: initial?.coverImage ?? null,
    isActive: initial?.isActive ?? true,
    isFeatured: initial?.isFeatured ?? false,
    order: initial?.order ?? 0,
    settings: initial?.settings ?? { cardAspect: "portrait" as const, showCodes: true, allowLikes: true },
  });
  const [cover, setCover] = useState<MediaLike | null>(initial?.cover ?? null);
  const [fields, setFields] = useState<FieldDefinition[]>(initial?.fields ?? []);
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));

  const updateField = (i: number, patch: Partial<FieldDefinition>) => setFields((f) => f.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: number) => setFields((f) => { const n = [...f]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); return n; });

  const save = () =>
    start(async () => {
      const res = await saveModuleAction(initial?._id ?? null, { ...v, fields });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      setErrors({});
      toast.success("Module saved");
      if (!initial) router.replace(`/admin/modules/${res.data.id}`);
      router.refresh();
    });
  const err = (k: string) => errors[k]?.[0];

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        <section className="grid gap-4 rounded-md border border-rule bg-surface p-5 sm:grid-cols-2">
          <Field label="Name" error={err("name")} className="sm:col-span-2">
            <Input value={v.name} onChange={(e) => { set("name", e.target.value); if (!initial) set("slug", slugify(e.target.value)); }} />
          </Field>
          <Field label="URL slug" error={err("slug")} hint="Used in links: /m/<slug>">
            <Input value={v.slug} onChange={(e) => set("slug", e.target.value)} />
          </Field>
          <Field label="Item code prefix" error={err("itemPrefix")} hint="e.g. GS → GS-01. Changing it affects only new items.">
            <Input value={v.itemPrefix} onChange={(e) => set("itemPrefix", e.target.value.toUpperCase())} maxLength={8} />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <Textarea value={v.description} onChange={(e) => set("description", e.target.value)} rows={3} />
          </Field>
        </section>

        <section className="rounded-md border border-rule bg-surface p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl">Item fields</h2>
              <p className="text-xs text-ink-muted">Module-specific attributes shown on item pages and used for filters.</p>
            </div>
            <NativeSelect
              value=""
              onChange={(e) => {
                const t = FIELD_TEMPLATES[e.target.value];
                if (t) setFields((f) => [...f, ...t.fields.filter((tf) => !f.some((x) => x.key === tf.key))]);
              }}
              className="h-9 w-48 text-sm"
            >
              <option value="">Add from template…</option>
              {Object.entries(FIELD_TEMPLATES).filter(([k]) => k !== "blank").map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
            </NativeSelect>
          </div>
          <div className="space-y-3">
            {fields.map((f, i) => (
              <div key={i} className="rounded-md border border-rule p-3">
                <div className="grid gap-2 sm:grid-cols-[1fr_1fr_140px_auto]">
                  <Input placeholder="Label" value={f.label} onChange={(e) => updateField(i, { label: e.target.value, ...(f.key ? {} : { key: slugify(e.target.value).replace(/-(.)/g, (_, c) => c.toUpperCase()).replace(/^[^a-z]+/, "") }) })} />
                  <Input placeholder="key" value={f.key} onChange={(e) => updateField(i, { key: e.target.value.replace(/[^a-zA-Z0-9_]/g, "") })} className="font-mono text-sm" />
                  <NativeSelect value={f.type} onChange={(e) => updateField(i, { type: e.target.value as FieldDefinition["type"] })}>
                    {FIELD_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </NativeSelect>
                  <div className="flex items-center gap-1">
                    <Button type="button" size="icon-sm" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp /></Button>
                    <Button type="button" size="icon-sm" variant="ghost" disabled={i === fields.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown /></Button>
                    <Button type="button" size="icon-sm" variant="ghost" onClick={() => setFields((x) => x.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 /></Button>
                  </div>
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  <Input placeholder="Group (e.g. Overview)" value={f.group ?? ""} onChange={(e) => updateField(i, { group: e.target.value })} className="h-9 text-sm" />
                  <Input placeholder="Unit (e.g. mm)" value={f.unit ?? ""} onChange={(e) => updateField(i, { unit: e.target.value })} className="h-9 text-sm" />
                  {(f.type === "select" || f.type === "multiselect") && (
                    <Input placeholder="Options, comma separated" value={(f.options ?? []).join(", ")} onChange={(e) => updateField(i, { options: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} className="h-9 text-sm" />
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-4 text-sm">
                  {(["filterable", "showInCard", "required"] as const).map((k) => (
                    <label key={k} className="flex items-center gap-2">
                      <Checkbox checked={!!f[k]} onCheckedChange={(c) => updateField(i, { [k]: c === true })} />
                      {k === "showInCard" ? "Show on card" : k === "filterable" ? "Filterable" : "Required"}
                    </label>
                  ))}
                </div>
                {err(`fields.${i}.key`) && <p className="mt-1 text-xs text-danger">{err(`fields.${i}.key`)}</p>}
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setFields((f) => [...f, { key: "", label: "", type: "text" }])}>
              <Plus /> Add field
            </Button>
          </div>
        </section>
      </div>

      <aside className="space-y-4">
        <section className="space-y-4 rounded-md border border-rule bg-surface p-5">
          <ImageField label="Cover image" kind="covers" moduleId={initial?._id ?? null} value={v.coverImage} preview={cover} onChange={(id, m) => { set("coverImage", id); setCover(m); }} />
          <SwitchRow label="Active" description="Visible in the user app" checked={v.isActive} onCheckedChange={(c) => set("isActive", c)} />
          <SwitchRow label="Featured" description="Highlighted on the home screen" checked={v.isFeatured} onCheckedChange={(c) => set("isFeatured", c)} />
          <SwitchRow label="Show item codes" checked={v.settings.showCodes} onCheckedChange={(c) => set("settings", { ...v.settings, showCodes: c })} />
          <SwitchRow label="Allow likes" checked={v.settings.allowLikes} onCheckedChange={(c) => set("settings", { ...v.settings, allowLikes: c })} />
          <Field label="Card shape">
            <NativeSelect value={v.settings.cardAspect} onChange={(e) => set("settings", { ...v.settings, cardAspect: e.target.value as "portrait" })}>
              <option value="portrait">Portrait</option>
              <option value="square">Square</option>
              <option value="landscape">Landscape</option>
            </NativeSelect>
          </Field>
        </section>
        <Button className="w-full" size="lg" loading={pending} onClick={save}>Save module</Button>
        {initial && (
          <>
            <Link href={`/admin/submodules?module=${initial._id}`} className={cn(buttonVariants({ variant: "outline" }), "w-full")}>Manage submodules</Link>
            <a href={`/api/admin/modules/${initial._id}/catalogue`} target="_blank" rel="noopener" className={cn(buttonVariants({ variant: "outline" }), "w-full")}><FileDown /> Catalogue PDF</a>
            <Button variant="ghost" className="w-full text-danger" onClick={() => setConfirm(true)}><Trash2 /> Delete module</Button>
            <ConfirmDialog
              open={confirm}
              onOpenChange={setConfirm}
              title="Delete this module?"
              description="The module, its submodules and items move to trash and disappear from the app. Images are kept in the Media Library."
              confirmLabel="Delete"
              loading={pending}
              onConfirm={() => start(async () => { const r = await deleteModuleAction(initial._id); if (r.ok) { toast.success("Module deleted"); router.replace("/admin/modules"); } else toast.error(r.error); })}
            />
          </>
        )}
      </aside>
    </div>
  );
}
