"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ImagePlus, Loader2, Search, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MediaImage } from "@/components/media/media-image";
import { ACCEPT, useUploader, type UploadKind } from "./use-uploader";
import type { MediaDTO } from "@/services/media";
import type { MediaLike } from "@/lib/media/url";

/** Choose existing images from the Media Library or upload new ones. */
export function MediaPicker({
  open,
  onOpenChange,
  onSelect,
  multiple,
  kind,
  moduleId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSelect: (media: MediaDTO[]) => void;
  multiple?: boolean;
  kind: UploadKind;
  moduleId: string | null;
}) {
  const [items, setItems] = useState<MediaDTO[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<MediaDTO[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const { upload, progress } = useUploader(kind, moduleId);

  const load = useCallback(async () => {
    setLoading(true);
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (moduleId) sp.set("module", moduleId);
    const res = await fetch(`/api/admin/media?${sp}`);
    if (res.ok) setItems((await res.json()).media);
    setLoading(false);
  }, [q, moduleId]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [open, load]);

  const toggle = (m: MediaDTO) => setSelected((s) => (s.some((x) => x._id === m._id) ? s.filter((x) => x._id !== m._id) : multiple ? [...s, m] : [m]));

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const { results, errors } = await upload([...files]);
    errors.forEach((e) => toast.error(e));
    if (results.length) {
      setItems((i) => [...results, ...i]);
      setSelected((s) => (multiple ? [...s, ...results] : results.slice(0, 1)));
      toast.success(`${results.length} image(s) uploaded`);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setSelected([]);
        onOpenChange(o);
      }}
      title="Media Library"
      size="xl"
      footer={
        <>
          <span className="mr-auto self-center text-sm text-ink-muted">{selected.length} selected</span>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={!selected.length}
            onClick={() => {
              onSelect(selected);
              setSelected([]);
              onOpenChange(false);
            }}
          >
            Use {multiple ? "images" : "image"}
          </Button>
        </>
      }
    >
      <div className="mb-4 flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or alt text" className="h-10 w-full rounded-md border border-rule bg-surface pl-9 pr-3 text-sm" />
        </div>
        <input ref={input} type="file" accept={ACCEPT} multiple={multiple} hidden onChange={(e) => { void onFiles(e.target.files); e.target.value = ""; }} />
        <Button onClick={() => input.current?.click()} disabled={!!progress}>
          {progress ? <Loader2 className="animate-spin" /> : <Upload />}
          {progress ? `${progress.done}/${progress.total}` : "Upload"}
        </Button>
      </div>
      {loading && !items.length ? (
        <div className="py-16 text-center text-sm text-ink-muted">Loading…</div>
      ) : items.length ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
          {items.map((m) => {
            const on = selected.some((s) => s._id === m._id);
            return (
              <button key={m._id} type="button" onClick={() => toggle(m)} className={cn("relative overflow-hidden rounded-sm border-2", on ? "border-accent" : "border-transparent")}>
                <MediaImage media={m} alt={m.alt} className="aspect-square w-full" sizes="160px" />
                {on && <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-accent text-surface"><Check className="size-3.5" /></span>}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="py-16 text-center text-sm text-ink-muted">No images yet — upload some.</div>
      )}
    </Dialog>
  );
}

/** Single-image field used by module/submodule/branding forms. */
export function ImageField({ label, value, preview, onChange, kind, moduleId, hint }: { label: string; value: string | null; preview: MediaLike | null; onChange: (id: string | null, media: MediaLike | null) => void; kind: UploadKind; moduleId: string | null; hint?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium">{label}</p>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => setOpen(true)} className="relative size-24 shrink-0 overflow-hidden rounded-md border border-dashed border-rule bg-surface">
          {value && preview ? <MediaImage media={preview} alt="" className="size-full" sizes="96px" /> : <ImagePlus className="m-auto size-6 text-ink-muted" />}
        </button>
        <div className="flex flex-col gap-1.5">
          <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>{value ? "Change" : "Choose image"}</Button>
          {value && (
            <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null, null)}>
              <X /> Remove
            </Button>
          )}
        </div>
      </div>
      {hint && <p className="mt-1.5 text-xs text-ink-muted">{hint}</p>}
      <MediaPicker open={open} onOpenChange={setOpen} kind={kind} moduleId={moduleId} onSelect={([m]) => m && onChange(m._id, m)} />
    </div>
  );
}
