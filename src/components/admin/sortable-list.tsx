"use client";

import { useState, useTransition } from "react";
import { Reorder, useDragControls } from "motion/react";
import { GripVertical } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { reorderAction } from "@/app/admin/actions";

/** Drag-to-reorder list that persists order through a server action. */
export function SortableList<T extends { _id: string }>({ kind, items, render }: { kind: "module" | "submodule" | "item"; items: T[]; render: (item: T) => React.ReactNode }) {
  const [list, setList] = useState(items);
  const [prev, setPrev] = useState(items);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  if (prev !== items) {
    setPrev(items);
    setList(items);
    setDirty(false);
  }
  const save = () =>
    start(async () => {
      const res = await reorderAction(kind, list.map((i) => i._id));
      if (res.ok) {
        toast.success("Order saved");
        setDirty(false);
      } else toast.error(res.error);
    });
  return (
    <div>
      {dirty && (
        <div className="sticky top-16 z-10 mb-3 flex items-center justify-between rounded-md bg-primary px-4 py-2.5 text-sm text-bg lg:top-2">
          <span>Order changed</span>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" className="text-bg hover:bg-bg/10" onClick={() => { setList(items); setDirty(false); }}>Reset</Button>
            <Button size="sm" variant="light" loading={pending} onClick={save}>Save order</Button>
          </div>
        </div>
      )}
      <Reorder.Group axis="y" values={list} onReorder={(v) => { setList(v); setDirty(true); }} className="space-y-2">
        {list.map((item) => (
          <Row key={item._id} item={item}>
            {render(item)}
          </Row>
        ))}
      </Reorder.Group>
    </div>
  );
}

function Row<T>({ item, children }: { item: T; children: React.ReactNode }) {
  const controls = useDragControls();
  return (
    <Reorder.Item value={item} dragListener={false} dragControls={controls} className="flex items-center gap-2 rounded-md border border-rule bg-surface pr-3">
      <button type="button" onPointerDown={(e) => controls.start(e)} className="flex h-full touch-none cursor-grab items-center self-stretch px-2 text-ink-muted active:cursor-grabbing" aria-label="Drag to reorder">
        <GripVertical className="size-4" />
      </button>
      <div className="min-w-0 flex-1 py-2.5">{children}</div>
    </Reorder.Item>
  );
}
