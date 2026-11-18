import { importHistory } from "@/services/admin-queries";
import { AdminHeader } from "@/components/admin/admin-shell";
import { ImportWizard } from "./import-wizard";
import { formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/misc";

export const metadata = { title: "JSON Import" };

export default async function ImportPage() {
  const history = await importHistory();
  return (
    <>
      <AdminHeader
        eyebrow="Catalogue"
        title="JSON Import"
        description="Import Gruhvaa library exports (e.g. material-library.json) or the gruhvaa-import/v1 format. Always previewed first; existing records are matched, never duplicated. See docs/JSON_IMPORT_SCHEMA.md."
      />
      <ImportWizard />
      <section className="mt-10">
        <h2 className="mb-3 text-xl">Import history</h2>
        {history.length ? (
          <div className="overflow-x-auto rounded-md border border-rule bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-rule text-xs text-ink-muted">
                <tr><th className="px-4 py-2.5 font-medium">When</th><th className="px-4 py-2.5 font-medium">Files</th><th className="px-4 py-2.5 font-medium">Mode</th><th className="px-4 py-2.5 font-medium">Created</th><th className="px-4 py-2.5 font-medium">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {history.map((h) => (
                  <tr key={h._id}>
                    <td className="whitespace-nowrap px-4 py-2.5">{formatDateTime(h.createdAt)}</td>
                    <td className="max-w-xs truncate px-4 py-2.5" title={h.files.join(", ")}>{h.files.join(", ")}</td>
                    <td className="px-4 py-2.5">{h.mode}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs">
                      {h.stats?.modules?.create ?? 0} mod · {h.stats?.submodules?.create ?? 0} sub · {h.stats?.categories?.create ?? 0} cat · {h.stats?.items?.create ?? 0} items
                    </td>
                    <td className="px-4 py-2.5"><Badge tone={h.status === "completed" ? "success" : h.status === "partial" ? "accent" : "danger"}>{h.status}</Badge>{h.issueCount > 0 && <span className="ml-2 text-xs text-ink-muted">{h.issueCount} notes</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-ink-muted">No imports yet.</p>
        )}
      </section>
    </>
  );
}
