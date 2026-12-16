"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowDown, ArrowUp, ClipboardPaste, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, Input, NativeSelect, SwitchRow, Switch, Textarea } from "@/components/ui/form-controls";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { ImageField } from "@/components/admin/media-picker";
import { MaterialGuideEditor, draftToGuide, draftToOverride, toDraft, type GuideDraft } from "@/components/admin/material-guide-editor";
import { deleteSubmoduleAction, saveSubmoduleAction } from "@/app/admin/actions";
import { cn, slugify } from "@/lib/utils";
import type { MediaLike } from "@/lib/media/url";
import type { adminSubmodule } from "@/services/admin-queries";

type Initial = Awaited<ReturnType<typeof adminSubmodule>>;
type Cat = { _id?: string; name: string; isActive: boolean; guide: GuideDraft; hasOverride: boolean };

export function SubmoduleForm({ initial, modules, defaultModule }: { initial: Initial; modules: { _id: string; name: string }[]; defaultModule: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [paste, setPaste] = useState<string | null>(null);
  const [v, setV] = useState({
    module: initial?.module ?? defaultModule ?? "",
    name: initial?.name ?? "",
    slug: initial?.slug ?? "",
    description: initial?.description ?? "",
    image: initial?.image ?? null,
    isActive: initial?.isActive ?? true,
    order: initial?.order ?? 0,
  });
  const [img, setImg] = useState<MediaLike | null>(initial?.imageMedia ?? null);
  const [cats, setCats] = useState<Cat[]>(
    (initial?.categories ?? []).map((c) => ({ _id: c._id, name: c.name, isActive: c.isActive, guide: toDraft(c.materialGuide), hasOverride: !!c.materialGuide })),
  );
  const [guide, setGuide] = useState<GuideDraft>(toDraft(initial?.materialGuide));
  const [flags, setFlags] = useState({ isCommon: initial?.isCommon ?? false, isGruhvaaPick: initial?.isGruhvaaPick ?? false });
  const [editing, setEditing] = useState<number | null>(null);
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));
  const move = (i: number, d: number) => setCats((c) => { const n = [...c]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); return n; });

  const save = () =>
    start(async () => {
      const res = await saveSubmoduleAction(initial?._id ?? null, {
        ...v,
        ...flags,
        materialGuide: draftToGuide(guide),
        categories: cats
          .filter((c) => c.name.trim())
          .map((c) => ({ _id: c._id, name: c.name, isActive: c.isActive, materialGuide: draftToOverride(c.guide) })),
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success("Submodule saved");
      if (!initial) router.replace(`/admin/submodules/${res.data.id}`);
      router.refresh();
    });

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        <section className="grid gap-4 rounded-md border border-rule bg-surface p-5 sm:grid-cols-2">
          <Field label="Module" className="sm:col-span-2">
            <NativeSelect value={v.module} onChange={(e) => set("module", e.target.value)}>
              <option value="">Select a module…</option>
              {modules.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Name">
            <Input value={v.name} onChange={(e) => { set("name", e.target.value); if (!initial) set("slug", slugify(e.target.value)); }} />
          </Field>
          <Field label="URL slug">
            <Input value={v.slug} onChange={(e) => set("slug", e.target.value)} />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <Textarea value={v.description} onChange={(e) => set("description", e.target.value)} rows={3} />
          </Field>
          {initial?.source?.externalId && <p className="text-xs text-ink-muted sm:col-span-2">Imported from {initial.source.file} (source id {initial.source.externalId})</p>}
        </section>

        <section className="rounded-md border border-rule bg-surface p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl">Categories</h2>
              <p className="text-xs text-ink-muted">{cats.length} categories. Duplicates are merged on save.</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setPaste("")}><ClipboardPaste /> Paste list</Button>
          </div>
          <ul className="space-y-1.5">
            {cats.map((c, i) => (
              <li key={c._id ?? `n${i}`} className="flex items-center gap-2">
                <Input value={c.name} onChange={(e) => setCats((x) => x.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)))} className={cn("h-9 text-sm", !c.isActive && "opacity-50")} />
                <Button type="button" size="sm" variant={c.hasOverride || draftToOverride(c.guide) ? "outline" : "ghost"} onClick={() => setEditing(i)} title="Material guide for this variety">
                  <SlidersHorizontal /> <span className="hidden sm:inline">Guide</span>
                </Button>
                <Switch checked={c.isActive} onCheckedChange={(on) => setCats((x) => x.map((y, j) => (j === i ? { ...y, isActive: on } : y)))} aria-label="Active" />
                <Button type="button" size="icon-sm" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Up"><ArrowUp /></Button>
                <Button type="button" size="icon-sm" variant="ghost" disabled={i === cats.length - 1} onClick={() => move(i, 1)} aria-label="Down"><ArrowDown /></Button>
                <Button type="button" size="icon-sm" variant="ghost" onClick={() => setCats((x) => x.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 /></Button>
              </li>
            ))}
          </ul>
          <Button className="mt-3" size="sm" variant="outline" onClick={() => setCats((c) => [...c, { name: "", isActive: true, guide: toDraft(null), hasOverride: false }])}><Plus /> Add category</Button>
        </section>

        <section className="rounded-md border border-rule bg-surface p-5">
          <div className="mb-4">
            <h2 className="text-xl">Material guide</h2>
            <p className="text-xs text-ink-muted">Shown to clients on this item type&apos;s page. Varieties (categories) can override any field with the Guide button.</p>
          </div>
          <MaterialGuideEditor value={guide} onChange={setGuide} />
        </section>
      </div>

      <aside className="space-y-4">
        <section className="space-y-4 rounded-md border border-rule bg-surface p-5">
          <ImageField label="Representative image" kind="albums" moduleId={v.module || null} value={v.image} preview={img} onChange={(id, m) => { set("image", id); setImg(m); }} />
          <SwitchRow label="Active" description="Visible in the user app" checked={v.isActive} onCheckedChange={(c) => set("isActive", c)} />
          <SwitchRow label="Common type" description="Shown by default in the room; others appear under “Show all items”" checked={flags.isCommon} onCheckedChange={(c) => setFlags((f) => ({ ...f, isCommon: c }))} />
          <SwitchRow label="Gruhvaa Pick" description="Pick badge and the home “Gruhvaa Picks” row" checked={flags.isGruhvaaPick} onCheckedChange={(c) => setFlags((f) => ({ ...f, isGruhvaaPick: c }))} />
        </section>
        <Button className="w-full" size="lg" loading={pending} onClick={save}>Save submodule</Button>
        {initial && (
          <>
            <Link href={`/admin/items?submodule=${initial._id}`} className={cn(buttonVariants({ variant: "outline" }), "w-full")}>View items</Link>
            <Link href={`/admin/items/new?module=${initial.module}&submodule=${initial._id}`} className={cn(buttonVariants({ variant: "outline" }), "w-full")}><Plus /> Add item</Link>
            <Button variant="ghost" className="w-full text-danger" onClick={() => setConfirm(true)}><Trash2 /> Delete submodule</Button>
            <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Delete this submodule?" description="Its items move to trash. Images stay in the Media Library." confirmLabel="Delete" loading={pending}
              onConfirm={() => start(async () => { const r = await deleteSubmoduleAction(initial._id); if (r.ok) router.replace("/admin/submodules"); else toast.error(r.error); })} />
          </>
        )}
      </aside>

      <Dialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing !== null ? `Guide for “${cats[editing]?.name || "variety"}”` : "Variety guide"}
        description="Fill in only what differs from the item type's guide. Empty fields inherit."
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => { if (editing !== null) setCats((x) => x.map((y, j) => (j === editing ? { ...y, guide: toDraft(null), hasOverride: false } : y))); setEditing(null); }}>Clear override</Button>
            <Button onClick={() => setEditing(null)}>Done</Button>
          </>
        }
      >
        {editing !== null && cats[editing] && (
          <MaterialGuideEditor override value={cats[editing].guide} onChange={(g) => setCats((x) => x.map((y, j) => (j === editing ? { ...y, guide: g, hasOverride: true } : y)))} />
        )}
      </Dialog>

      <Dialog open={paste !== null} onOpenChange={(o) => !o && setPaste(null)} title="Paste categories" description="One category per line."
        footer={<Button onClick={() => { const names = (paste ?? "").split("\n").map((s) => s.trim()).filter(Boolean); setCats((c) => [...c, ...names.filter((n) => !c.some((x) => slugify(x.name) === slugify(n))).map((name) => ({ name, isActive: true, guide: toDraft(null), hasOverride: false }))]); setPaste(null); }}>Add</Button>}>
        <Textarea rows={10} value={paste ?? ""} onChange={(e) => setPaste(e.target.value)} />
      </Dialog>
    </div>
  );
}
