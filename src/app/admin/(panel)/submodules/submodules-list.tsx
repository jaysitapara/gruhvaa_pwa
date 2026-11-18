"use client";

import Link from "next/link";
import { SortableList } from "@/components/admin/sortable-list";
import { ActiveToggle } from "@/components/admin/active-toggle";
import { MediaImage } from "@/components/media/media-image";
import type { adminSubmodules } from "@/services/admin-queries";

type Row = Awaited<ReturnType<typeof adminSubmodules>>[number];

function RowView({ s }: { s: Row }) {
  return (
    <div className="flex items-center gap-3">
      <MediaImage media={s.image} alt="" className="size-11 shrink-0 rounded-sm" sizes="44px" />
      <Link href={`/admin/submodules/${s._id}`} className="min-w-0 flex-1">
        <p className="truncate font-medium hover:text-accent-ink">{s.name}</p>
        <p className="truncate text-xs text-ink-muted">
          {s.code} · {s.module.name} · {s.categories} categories · {s.items} items{s.externalId ? ` · source id ${s.externalId}` : ""}
        </p>
      </Link>
      <ActiveToggle kind="submodule" id={s._id} initial={s.isActive} />
    </div>
  );
}

export function SubmodulesList({ subs, sortable }: { subs: Row[]; sortable: boolean }) {
  if (sortable) return <SortableList kind="submodule" items={subs} render={(s) => <RowView s={s} />} />;
  return (
    <div className="space-y-2">
      {subs.map((s) => (
        <div key={s._id} className="rounded-md border border-rule bg-surface px-3 py-2.5">
          <RowView s={s} />
        </div>
      ))}
    </div>
  );
}
