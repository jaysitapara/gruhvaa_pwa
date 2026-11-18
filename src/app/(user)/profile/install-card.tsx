"use client";

import { Download, Share, SquarePlus } from "lucide-react";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import { Button } from "@/components/ui/button";

export function InstallCard({ appName }: { appName: string }) {
  const { canPrompt, installed, isIOS, prompt } = useInstallPrompt();
  if (installed) return null;
  if (!canPrompt && !isIOS) return null;
  return (
    <section className="rounded-md border border-accent/40 bg-accent/[0.06] p-5">
      <h2 className="text-xl">Install the app</h2>
      {canPrompt ? (
        <>
          <p className="mt-1 text-sm text-ink-muted">Add {appName} to your home screen for a faster, full-screen experience.</p>
          <Button className="mt-4 w-full" onClick={() => void prompt()}>
            <Download /> Install {appName}
          </Button>
        </>
      ) : (
        <ol className="mt-3 space-y-2 text-sm text-ink-muted">
          <li className="flex items-center gap-2">
            1. Tap <Share className="size-4 text-primary" aria-label="Share" /> in Safari
          </li>
          <li className="flex items-center gap-2">
            2. Choose <SquarePlus className="size-4 text-primary" aria-hidden /> “Add to Home Screen”
          </li>
        </ol>
      )}
    </section>
  );
}
