"use client";

import { MotionConfig } from "motion/react";

/** Respects the OS "reduce motion" preference everywhere. */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ ease: [0.22, 1, 0.36, 1], duration: 0.35 }}>
      {children}
    </MotionConfig>
  );
}
