"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/form-controls";
import { toggleActiveAction } from "@/app/admin/actions";

export function ActiveToggle({ kind, id, initial }: { kind: "module" | "submodule" | "item"; id: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <Switch
      checked={on}
      disabled={pending}
      aria-label={on ? "Active" : "Hidden"}
      onCheckedChange={(v) => {
        setOn(v);
        start(async () => {
          const res = await toggleActiveAction(kind, id, v);
          if (!res.ok) {
            setOn(!v);
            toast.error(res.error);
          }
        });
      }}
    />
  );
}
