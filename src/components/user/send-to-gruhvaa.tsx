"use client";

import { useTransition } from "react";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { sendToGruhvaaAction } from "@/app/(user)/actions";

/** Creates a share link to the client's selection and opens WhatsApp to the studio. */
export function SendToGruhvaaButton({ className, disabled }: { className?: string; disabled?: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      className={className}
      loading={pending}
      disabled={disabled}
      onClick={() => {
        // Open the window synchronously (inside the tap) so iOS/Android don't block it as a pop-up.
        const win = window.open("", "_blank");
        start(async () => {
          const res = await sendToGruhvaaAction();
          if (!res.ok) {
            win?.close();
            toast.error(res.error);
            return;
          }
          if (win) win.location.href = res.data.whatsappUrl;
          else window.location.href = res.data.whatsappUrl;
        });
      }}
    >
      <MessageCircle /> Send to Gruhvaa
    </Button>
  );
}
