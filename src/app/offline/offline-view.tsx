"use client";

import { WifiOff } from "lucide-react";
import { ArchMark } from "@/components/shared/logo";

export function OfflineView() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-bg px-6 text-center">
      <ArchMark width={40} height={60} strokeWidth={7} />
      <h1 className="mt-8 text-3xl">You&apos;re offline</h1>
      <p className="mt-3 max-w-sm text-ink-muted">Check your internet connection. Your likes and selections are safe in your account and will be here when you reconnect.</p>
      <button onClick={() => window.location.reload()} className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-5 font-medium text-bg hover:bg-primary-deep">
        <WifiOff className="size-4" /> Try again
      </button>
    </main>
  );
}
