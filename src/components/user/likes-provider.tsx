"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

type LikesCtx = {
  count: number;
  /** Optimistic overrides keyed by item id so every card for the same item stays in sync. */
  overrides: Record<string, boolean>;
  /** Optimistically mark an item; `wasLiked` lets us adjust the badge count. */
  setLiked: (itemId: string, liked: boolean, wasLiked: boolean) => void;
  /** Reconcile with the authoritative count returned by the server. */
  syncCount: (count: number) => void;
};

const Ctx = createContext<LikesCtx | null>(null);

export function LikesProvider({ initialCount, children }: { initialCount: number; children: React.ReactNode }) {
  const [count, setCount] = useState(initialCount);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const setLiked = useCallback((itemId: string, liked: boolean, wasLiked: boolean) => {
    setOverrides((o) => ({ ...o, [itemId]: liked }));
    if (liked !== wasLiked) setCount((c) => Math.max(0, c + (liked ? 1 : -1)));
  }, []);
  const syncCount = useCallback((n: number) => setCount(n), []);
  const value = useMemo(() => ({ count, overrides, setLiked, syncCount }), [count, overrides, setLiked, syncCount]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLikes() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useLikes must be used within LikesProvider");
  return ctx;
}
