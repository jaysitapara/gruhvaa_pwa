"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { NativeSelect } from "@/components/ui/form-controls";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { revokeShareAction, setShortlistStatusAction } from "@/app/admin/actions";
import type { ShortlistStatus } from "@/lib/validation/schemas";

const LABELS: Record<ShortlistStatus, string> = { shortlisted: "Shortlisted", discussed: "Discussed", approved: "Approved" };

export function ShortlistStatusSelect({ likeId, initial }: { likeId: string; initial: ShortlistStatus }) {
  const [value, setValue] = useState<ShortlistStatus>(initial);
  const [pending, start] = useTransition();
  return (
    <NativeSelect
      aria-label="Status"
      value={value}
      disabled={pending}
      className="h-9 w-36 text-sm"
      onChange={(e) => {
        const next = e.target.value as ShortlistStatus;
        const prev = value;
        setValue(next);
        start(async () => {
          const r = await setShortlistStatusAction({ likeId, status: next });
          if (r.ok) toast.success(`Marked ${LABELS[next].toLowerCase()}`);
          else {
            setValue(prev);
            toast.error(r.error);
          }
        });
      }}
    >
      {(Object.keys(LABELS) as ShortlistStatus[]).map((s) => (
        <option key={s} value={s}>
          {LABELS[s]}
        </option>
      ))}
    </NativeSelect>
  );
}

export function RevokeShareButton({ shareId, clientId }: { shareId: string; clientId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Button size="sm" variant="ghost" className="text-danger" onClick={() => setOpen(true)}>
        Revoke
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Revoke this link?"
        description="Anyone opening it will see that the link has been revoked. The client can send a new one."
        confirmLabel="Revoke"
        loading={pending}
        onConfirm={() =>
          start(async () => {
            const r = await revokeShareAction({ shareId }, clientId);
            setOpen(false);
            if (r.ok) {
              toast.success("Link revoked");
              router.refresh();
            } else toast.error(r.error);
          })
        }
      />
    </>
  );
}
