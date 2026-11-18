import { adminCounters } from "@/services/admin-queries";
import { AdminHeader } from "@/components/admin/admin-shell";
import { EmptyState } from "@/components/ui/misc";
import { CounterRow } from "./counter-row";

export const metadata = { title: "ID & Prefixes" };

export default async function CodesPage() {
  const counters = await adminCounters();
  const groups = (["module", "submodule", "item"] as const).map((s) => ({ scope: s, list: counters.filter((c) => c.scope === s) }));
  return (
    <>
      <AdminHeader
        eyebrow="Settings"
        title="ID & Prefixes"
        description="Human-readable display codes (e.g. GS-01). Codes are issued atomically and never duplicated. Changing a counter only affects codes issued from now on — existing codes are never rewritten."
      />
      {counters.length ? (
        <div className="space-y-8">
          {groups.filter((g) => g.list.length).map((g) => (
            <section key={g.scope}>
              <h2 className="mb-3 text-xl capitalize">{g.scope} codes</h2>
              <div className="space-y-2">{g.list.map((c) => <CounterRow key={c._id} counter={c} />)}</div>
            </section>
          ))}
        </div>
      ) : (
        <EmptyState title="No counters yet" description="Counters are created automatically with the first module." />
      )}
    </>
  );
}
