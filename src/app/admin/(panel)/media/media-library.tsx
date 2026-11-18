"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, RefreshCw, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, ConfirmDialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form-controls";
import { MediaImage } from "@/components/media/media-image";
import { Badge, EmptyState } from "@/components/ui/misc";
import { ACCEPT, useUploader } from "@/components/admin/use-uploader";
import { deleteMediaAction, updateMediaAltAction } from "@/app/admin/actions";
import type { MediaDTO } from "@/services/media";
import { formatDate } from "@/lib/utils";

type Usage = { items: { _id: string; label: string }[]; modules: { _id: string; label: string }[]; submodules: { _id: string; label: string }[]; branding: string[]; total: number };

export function MediaLibrary({ media, moduleId }: { media: MediaDTO[]; moduleId: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const { upload, replace, progress } = useUploader(moduleId ? "items" : "general", moduleId);
  const [sel, setSel] = useState<MediaDTO | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [alt, setAlt] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!sel) return;
    let cancelled = false;
    fetch(`/api/admin/media/${sel._id}`).then(async (r) => { if (r.ok && !cancelled) setUsage(await r.json()); });
    return () => { cancelled = true; };
  }, [sel]);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const { results, errors } = await upload([...files]);
    errors.forEach((e) => toast.error(e));
    if (results.length) toast.success(`${results.length} image(s) uploaded`);
    router.refresh();
  };

  const open = (m: MediaDTO) => { setUsage(null); setSel(m); setAlt(m.alt); };

  return (
    <>
      <div className="mb-4 flex justify-end">
        <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={(e) => { void onFiles(e.target.files); e.target.value = ""; }} />
        <Button onClick={() => input.current?.click()} disabled={!!progress}>
          {progress ? <Loader2 className="animate-spin" /> : <Upload />} {progress ? `Uploading ${progress.done}/${progress.total}` : moduleId ? "Upload to this module" : "Upload images"}
        </Button>
      </div>
      {media.length ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-8">
          {media.map((m) => (
            <button key={m._id} onClick={() => open(m)} className="group relative overflow-hidden rounded-sm border border-rule bg-surface text-left">
              <MediaImage media={m} alt={m.alt} className="aspect-square w-full" sizes="180px" />
              {m.usage.length === 0 && <span className="absolute left-1 top-1 rounded-sm bg-primary-deep/70 px-1.5 text-[0.65rem] text-bg">Unused</span>}
            </button>
          ))}
        </div>
      ) : (
        <EmptyState title="No images" description="Upload images to start your library." />
      )}

      <Dialog open={!!sel} onOpenChange={(o) => !o && setSel(null)} title={sel?.originalName || "Image"} size="lg">
        {sel && (
          <div className="grid gap-5 sm:grid-cols-2">
            <MediaImage media={sel} alt={sel.alt} fit="contain" className="aspect-square w-full rounded-md" sizes="400px" />
            <div className="space-y-4 text-sm">
              <dl className="space-y-1 text-xs text-ink-muted">
                <div>{sel.width}×{sel.height} · {sel.format.toUpperCase()} · {(sel.bytes / 1024).toFixed(0)} KB</div>
                <div className="break-all">{sel.provider} · {sel.publicId}</div>
                <div>Uploaded {formatDate(sel.createdAt)}</div>
              </dl>
              <Field label="Alt text">
                <div className="flex gap-2">
                  <Input value={alt} onChange={(e) => setAlt(e.target.value)} />
                  <Button variant="outline" loading={pending} onClick={() => start(async () => { const r = await updateMediaAltAction(sel._id, alt); if (r.ok) { toast.success("Saved"); router.refresh(); } else toast.error(r.error); })}>Save</Button>
                </div>
              </Field>
              <div>
                <p className="mb-1.5 font-medium">Used by</p>
                {!usage ? <p className="text-xs text-ink-muted">Checking…</p> : usage.total === 0 ? <Badge tone="outline">Not used</Badge> : (
                  <ul className="max-h-40 space-y-1 overflow-y-auto text-xs">
                    {usage.modules.map((x) => <li key={x._id}><Link className="underline" href={`/admin/modules/${x._id}`}>Module: {x.label}</Link></li>)}
                    {usage.submodules.map((x) => <li key={x._id}><Link className="underline" href={`/admin/submodules/${x._id}`}>Submodule: {x.label}</Link></li>)}
                    {usage.items.map((x) => <li key={x._id}><Link className="underline" href={`/admin/items/${x._id}`}>Item: {x.label}</Link></li>)}
                    {usage.branding.map((x) => <li key={x}><Link className="underline" href="/admin/branding">Branding: {x}</Link></li>)}
                  </ul>
                )}
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <input ref={replaceInput} type="file" accept={ACCEPT} hidden onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  try { const m = await replace(sel._id, f); setSel(m); toast.success("Image replaced everywhere it is used"); router.refresh(); } catch (err) { toast.error((err as Error).message); }
                }} />
                <Button variant="outline" size="sm" onClick={() => replaceInput.current?.click()}><RefreshCw /> Replace</Button>
                <Button variant="ghost" size="sm" className="text-danger" disabled={!usage || usage.total > 0} onClick={() => setConfirm(true)} title={usage?.total ? "Remove it from all records first" : undefined}><Trash2 /> Delete</Button>
              </div>
            </div>
          </div>
        )}
      </Dialog>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Delete this image?" description="It will be removed from storage permanently." confirmLabel="Delete" loading={pending}
        onConfirm={() => sel && start(async () => { const r = await deleteMediaAction(sel._id); setConfirm(false); if (r.ok) { setSel(null); toast.success("Deleted"); router.refresh(); } else toast.error(r.error); })} />
    </>
  );
}
