"use client";

import { useEffect } from "react";
import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { recordViewAction } from "@/app/(user)/actions";

export function ViewRecorder({ itemId }: { itemId: string }) {
  useEffect(() => {
    const t = setTimeout(() => void recordViewAction(itemId), 800);
    return () => clearTimeout(t);
  }, [itemId]);
  return null;
}

export function ShareButton({ title }: { title: string }) {
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied");
      }
    } catch {
      /* user cancelled */
    }
  };
  return (
    <button type="button" onClick={share} className="flex size-10 items-center justify-center rounded-md text-primary hover:bg-primary/5" aria-label="Share">
      <Share2 className="size-[18px]" strokeWidth={1.7} />
    </button>
  );
}
