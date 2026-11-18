"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ChevronRight, FileJson, Info, TriangleAlert, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import type { ImportPreview, ImportStats } from "@/services/import";
import type { ImportIssue } from "@/lib/import/schema";

type Mode = "skip-existing" | "update-existing";
type RawFile = { name: string; content: string };

const statusTone = { create: "success", existing: "outline", update: "accent", conflict: "danger" } as const;

export function ImportWizard() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<RawFile[]>([]);
  const [mode, setMode] = useState<Mode>("skip-existing");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<{ status: string; stats: ImportStats; issues: ImportIssue[] } | null>(null);
  const [busy, setBusy] = useState<"preview" | "commit" | null>(null);

  const call = async (action: "preview" | "commit", m = mode, f = files) => {
    setBusy(action);
    try {
      const res = await fetch("/api/admin/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, mode: m, files: f }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Import failed");
      return data;
    } catch (e) {
      toast.error((e as Error).message);
      return null;
    } finally {
      setBusy(null);
    }
  };

  const onFiles = async (list: FileList | null) => {
    if (!list?.length) return;
    const read = await Promise.all([...list].filter((f) => f.name.endsWith(".json")).map(async (f) => ({ name: f.name, content: await f.text() })));
    const merged = [...files.filter((f) => !read.some((r) => r.name === f.name)), ...read];
    setFiles(merged);
    setResult(null);
    const p = await call("preview", mode, merged);
    if (p) setPreview(p);
  };

  const changeMode = async (m: Mode) => {
    setMode(m);
    if (files.length) {
      const p = await call("preview", m);
      if (p) setPreview(p);
    }
  };

  const commit = async () => {
    const r = await call("commit");
    if (!r) return;
    setResult(r);
    setPreview(null);
    toast.success(r.status === "completed" ? "Import completed" : `Import ${r.status}`);
    router.refresh();
  };

  const reset = () => { setFiles([]); setPreview(null); setResult(null); };

  return (
    <div className="space-y-5">
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); void onFiles(e.dataTransfer.files); }}
        className="flex flex-col items-center justify-center rounded-md border-2 border-dashed border-rule bg-surface px-6 py-10 text-center"
      >
        <FileJson className="size-8 text-accent" />
        <p className="mt-3 font-display text-xl">Drop JSON files here</p>
        <p className="mt-1 text-sm text-ink-muted">You can select several library files at once (index.json is used to cross-check).</p>
        <input ref={input} type="file" accept="application/json,.json" multiple hidden onChange={(e) => { void onFiles(e.target.files); e.target.value = ""; }} />
        <Button className="mt-4" variant="outline" onClick={() => input.current?.click()} loading={busy === "preview"}><Upload /> Choose files</Button>
      </div>

      {files.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {files.map((f) => (
            <span key={f.name} className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-surface px-3 py-1 text-xs">
              {f.name}
              <button onClick={async () => { const next = files.filter((x) => x.name !== f.name); setFiles(next); if (next.length) { const p = await call("preview", mode, next); if (p) setPreview(p); } else setPreview(null); }} aria-label="Remove"><X className="size-3" /></button>
            </span>
          ))}
          <button onClick={reset} className="text-xs text-ink-muted underline">Clear</button>
        </div>
      )}

      {preview && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 rounded-md border border-rule bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-2">
              {(["skip-existing", "update-existing"] as Mode[]).map((m) => (
                <button key={m} onClick={() => changeMode(m)} className={cn("rounded-md border px-3 py-2 text-left text-sm", mode === m ? "border-primary bg-primary text-bg" : "border-rule")}>
                  <span className="block font-medium">{m === "skip-existing" ? "Add new only" : "Add & update"}</span>
                  <span className="text-xs opacity-75">{m === "skip-existing" ? "Existing records untouched (safest)" : "Overwrite fields present in the file"}</span>
                </button>
              ))}
            </div>
            <Button size="lg" onClick={commit} loading={busy === "commit"} disabled={!preview.canCommit}>Import now</Button>
          </div>

          <StatsGrid stats={preview.stats} />
          <Issues issues={preview.issues} />

          <section className="rounded-md border border-rule bg-surface">
            <h3 className="border-b border-rule px-4 py-3 font-display text-lg">Preview</h3>
            <ul className="divide-y divide-rule">
              {preview.plan.map((m) => (
                <li key={m.slug}>
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
                      <ChevronRight className="size-4 transition-transform group-open:rotate-90" />
                      <span className="flex-1 font-medium">{m.name} <span className="text-xs font-normal text-ink-muted">· {m.file} · {m.submodules.length} submodules{m.itemPrefix ? ` · prefix ${m.itemPrefix}` : ""}</span></span>
                      <Badge tone={statusTone[m.status]}>{m.status}</Badge>
                    </summary>
                    <ul className="max-h-96 overflow-y-auto border-t border-rule bg-bg/40 px-4 py-2 text-sm">
                      {m.submodules.map((s) => (
                        <li key={s.slug} className="flex items-center gap-3 py-1.5">
                          <span className="flex-1 truncate">{s.name}{s.externalId ? <span className="text-xs text-ink-muted"> · id {s.externalId}</span> : null}</span>
                          <span className="text-xs text-ink-muted">+{s.categories.create.length} cat{s.categories.existing ? ` · ${s.categories.existing} existing` : ""}{s.items.length ? ` · ${s.items.length} items` : ""}</span>
                          <Badge tone={statusTone[s.status]}>{s.status}</Badge>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {result && (
        <div className="space-y-4 rounded-md border border-success/40 bg-success/[0.05] p-5">
          <h3 className="font-display text-xl">Import {result.status}</h3>
          <StatsGrid stats={result.stats} />
          <Issues issues={result.issues} />
          <Button variant="outline" onClick={reset}>Import more</Button>
        </div>
      )}
    </div>
  );
}

function StatsGrid({ stats }: { stats: ImportStats }) {
  const rows = [["Modules", stats.modules], ["Submodules", stats.submodules], ["Categories", stats.categories], ["Items", stats.items]] as const;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {rows.map(([label, b]) => (
        <div key={label} className="rounded-md border border-rule bg-surface p-4">
          <p className="text-xs text-ink-muted">{label}</p>
          <p className="mt-1 font-display text-2xl">{b.create.toLocaleString("en-IN")} <span className="text-sm text-ink-muted">new</span></p>
          <p className="text-xs text-ink-muted">{b.existing} existing · {b.update} update{b.conflict ? ` · ${b.conflict} conflicts` : ""}</p>
        </div>
      ))}
      {stats.images && <p className="col-span-full text-xs text-ink-muted">Images linked: {stats.images.linked} · skipped: {stats.images.skipped}</p>}
    </div>
  );
}

function Issues({ issues }: { issues: ImportIssue[] }) {
  if (!issues.length) return null;
  const counts = { error: issues.filter((i) => i.level === "error").length, warning: issues.filter((i) => i.level === "warning").length, info: issues.filter((i) => i.level === "info").length };
  const Icon = { error: AlertCircle, warning: TriangleAlert, info: Info };
  return (
    <details className="rounded-md border border-rule bg-surface" open={counts.error > 0}>
      <summary className="cursor-pointer px-4 py-3 text-sm">
        Validation report — <span className="text-danger">{counts.error} errors</span> · <span className="text-accent-ink">{counts.warning} warnings</span> · {counts.info} notes
      </summary>
      <ul className="max-h-80 divide-y divide-rule overflow-y-auto border-t border-rule text-xs">
        {issues.map((i, k) => {
          const I = Icon[i.level];
          return (
            <li key={k} className="flex gap-2 px-4 py-2">
              <I className={cn("mt-0.5 size-3.5 shrink-0", i.level === "error" ? "text-danger" : i.level === "warning" ? "text-accent-ink" : "text-ink-muted")} />
              <span><span className="font-mono text-ink-muted">{i.path}</span> {i.message}</span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
