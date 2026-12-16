"use client";

import { motion, useReducedMotion } from "motion/react";

/**
 * Screen reveal (website): the new screen fades in, opacity 0 → 1, 280ms ease.
 * The doorway arch (DoorwayTransition) covers forward navigation; back/forward only fade.
 * Reduced motion: a 120ms fade.
 */
export default function UserTemplate({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className="min-h-dvh" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduce ? 0.12 : 0.28, ease: "easeInOut" }}>
      {children}
    </motion.div>
  );
}
