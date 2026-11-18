"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { revokeUserSessionsAction, setUserActiveAction } from "@/app/admin/actions";

export function UserControls({ id, isActive }: { id: string; isActive: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <>
      <Button size="sm" variant="outline" loading={pending} onClick={() => start(async () => { const r = await revokeUserSessionsAction(id); if (r.ok) toast.success("Signed out of all devices"); else toast.error(r.error); })}>Sign out everywhere</Button>
      <Button size="sm" variant={isActive ? "danger" : "primary"} loading={pending} onClick={() => start(async () => { const r = await setUserActiveAction(id, !isActive); if (r.ok) { toast.success(isActive ? "User deactivated" : "User activated"); router.refresh(); } else toast.error(r.error); })}>
        {isActive ? "Deactivate" : "Activate"}
      </Button>
    </>
  );
}
