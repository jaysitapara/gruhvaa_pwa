"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Copy, RotateCcw, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { MediaImage } from "@/components/media/media-image";
import { ActiveToggle } from "@/components/admin/active-toggle";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/misc";
import { itemCommandAction } from "@/app/admin/actions";
import type { adminItems } from "@/services/admin-queries";

type Row = Awaited<ReturnType<typeof adminItems>>["items"][number];

export function ItemsTable({ items, trash }: { items: Row[]; trash: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState<{ cmd: "delete" | "purge"; item: Row } | null>(null);

  const run = (cmd: "duplicate" | "delete" | "restore" | "purge", item: Row) =>
    start(async () => {
      const r = await itemCommandAction(cmd, item._id);
      setConfirm(null);
      if (!r.ok) return void toast.error(r.error);
      toast.success({ duplicate: "Duplicated (hidden until you activate it)", delete: "Moved to trash", restore: "Restored", purge: "Permanently deleted" }[cmd]);
      if (cmd === "duplicate" && r.data.id) router.push(`/admin/items/${r.data.id}`);
      else router.refresh();
    });

  return (
    <>
      <div className="overflow-hidden rounded-md border border-rule bg-surface">
        <ul className="divide-y divide-rule">
          {items.map((it) => (
            <li key={it._id} className="flex items-center gap-3 px-3 py-2.5">
              <MediaImage media={it.image} alt="" className="size-12 shrink-0 rounded-sm" sizes="48px" />
              <div className="min-w-0 flex-1">
                {trash ? (
                  <p className="truncate text-sm"><span className="mr-2 text-xs font-medium text-accent-ink">{it.code}</span>{it.name}</p>
                ) : (
                  <Link href={`/admin/items/${it._id}`} className="block truncate text-sm hover:text-accent-ink">
                    <span className="mr-2 text-xs font-medium text-accent-ink">{it.code}</span>
                    {it.name}
                  </Link>
                )}
                <p className="truncate text-xs text-ink-muted">
                  {it.module} · {it.submodule} · {it.imageCount} images · {it.likes} likes
                </p>
              </div>
              {it.imageCount === 0 && !trash && <Badge tone="danger" className="hidden sm:inline-flex">No image</Badge>}
              {it.isFeatured && <Badge tone="accent" className="hidden sm:inline-flex">Featured</Badge>}
              {trash ? (
                <>
                  <button disabled={pending} onClick={() => run("restore", it)} className="rounded p-2 hover:bg-primary/5" title="Restore"><RotateCcw className="size-4" /></button>
                  <button disabled={pending} onClick={() => setConfirm({ cmd: "purge", item: it })} className="rounded p-2 text-danger hover:bg-danger/5" title="Delete permanently"><XCircle className="size-4" /></button>
                </>
              ) : (
                <>
                  <ActiveToggle kind="item" id={it._id} initial={it.isActive} />
                  <button disabled={pending} onClick={() => run("duplicate", it)} className="rounded p-2 hover:bg-primary/5" title="Duplicate"><Copy className="size-4" /></button>
                  <button disabled={pending} onClick={() => setConfirm({ cmd: "delete", item: it })} className="rounded p-2 text-danger hover:bg-danger/5" title="Delete"><Trash2 className="size-4" /></button>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm?.cmd === "purge" ? "Delete permanently?" : "Move to trash?"}
        description={confirm?.cmd === "purge" ? "This removes the item and its likes forever. Its code will not be reused automatically." : "The item disappears from the app. You can restore it from Trash."}
        confirmLabel={confirm?.cmd === "purge" ? "Delete forever" : "Move to trash"}
        loading={pending}
        onConfirm={() => confirm && run(confirm.cmd, confirm.item)}
      />
    </>
  );
}
