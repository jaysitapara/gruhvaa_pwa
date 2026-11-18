"use client";

import Link from "next/link";
import { SortableList } from "@/components/admin/sortable-list";
import { ActiveToggle } from "@/components/admin/active-toggle";
import { MediaImage } from "@/components/media/media-image";
import { Badge } from "@/components/ui/misc";
import type { AdminModuleRow } from "@/services/admin-queries";

export function ModulesList({ modules }: { modules: AdminModuleRow[] }) {
  return (
    <SortableList
      kind="module"
      items={modules}
      render={(m) => (
        <div className="flex items-center gap-3">
          <MediaImage media={m.cover} alt="" className="size-12 shrink-0 rounded-sm" sizes="48px" />
          <Link href={`/admin/modules/${m._id}`} className="min-w-0 flex-1">
            <p className="truncate font-medium hover:text-accent-ink">{m.name}</p>
            <p className="truncate text-xs text-ink-muted">
              {m.code} · prefix {m.itemPrefix} · {m.submodules} submodules · {m.items} items · {m.fieldCount} fields
            </p>
          </Link>
          {m.isFeatured && <Badge tone="accent" className="hidden sm:inline-flex">Featured</Badge>}
          <ActiveToggle kind="module" id={m._id} initial={m.isActive} />
        </div>
      )}
    />
  );
}
