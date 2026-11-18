"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-controls";
import { saveCounterAction } from "@/app/admin/actions";
import type { adminCounters } from "@/services/admin-queries";

type C = Awaited<ReturnType<typeof adminCounters>>[number];

const preview = (format: string, prefix: string, n: number, pad: number) => format.replace("{PREFIX}", prefix).replace("{SEQ}", String(n).padStart(pad, "0")).toUpperCase();

export function CounterRow({ counter }: { counter: C }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [v, setV] = useState({ prefix: counter.prefix, next: counter.next, start: counter.start, padding: counter.padding, format: counter.format });
  const dirty = JSON.stringify(v) !== JSON.stringify({ prefix: counter.prefix, next: counter.next, start: counter.start, padding: counter.padding, format: counter.format });
  return (
    <div className="grid items-end gap-3 rounded-md border border-rule bg-surface p-4 sm:grid-cols-[minmax(0,1.4fr)_100px_100px_80px_minmax(0,1fr)_auto]">
      <div className="min-w-0">
        <p className="truncate font-medium">{counter.label}</p>
        <p className="text-xs text-ink-muted">Next code: <span className="font-mono text-accent-ink">{preview(v.format, v.prefix, v.next, v.padding)}</span></p>
      </div>
      <label className="text-xs text-ink-muted">Prefix<Input value={v.prefix} maxLength={8} onChange={(e) => setV({ ...v, prefix: e.target.value.toUpperCase() })} className="mt-1 h-9 font-mono" /></label>
      <label className="text-xs text-ink-muted">Next #<Input type="number" min={0} value={v.next} onChange={(e) => setV({ ...v, next: Number(e.target.value) })} className="mt-1 h-9" /></label>
      <label className="text-xs text-ink-muted">Digits<Input type="number" min={1} max={8} value={v.padding} onChange={(e) => setV({ ...v, padding: Number(e.target.value) })} className="mt-1 h-9" /></label>
      <label className="text-xs text-ink-muted">Format<Input value={v.format} onChange={(e) => setV({ ...v, format: e.target.value })} className="mt-1 h-9 font-mono" /></label>
      <Button size="sm" disabled={!dirty} loading={pending} onClick={() => start(async () => { const r = await saveCounterAction({ id: counter._id, ...v }); if (r.ok) { toast.success("Counter saved"); router.refresh(); } else toast.error(r.error); })}>Save</Button>
    </div>
  );
}
