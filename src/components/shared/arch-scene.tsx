"use client";

import { motion, useReducedMotion } from "motion/react";

/** Line-drawn arch doorway with a lamp — the website's hero motif, redrawn for the app. */
export function ArchScene({ className }: { className?: string }) {
  const reduce = useReducedMotion();
  const draw = (delay: number, duration = 1.4) =>
    reduce ? { initial: { pathLength: 1 }, animate: { pathLength: 1 } } : { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { delay, duration, ease: [0.65, 0, 0.35, 1] as const } };
  return (
    <svg viewBox="0 0 320 360" className={className} fill="none" aria-hidden>
      <motion.line x1="10" y1="340" x2="310" y2="340" stroke="var(--brand-accent)" strokeWidth="2" {...draw(0.2, 0.8)} />
      <motion.path d="M90 340 V150 A70 70 0 0 1 230 150 V340" stroke="var(--brand-accent)" strokeWidth="2.5" strokeLinecap="square" {...draw(0.7, 1.6)} />
      <motion.path d="M118 340 V160 A42 42 0 0 1 202 160 V340" stroke="var(--brand-on-primary-muted)" strokeOpacity="0.35" strokeWidth="1.2" {...draw(1.2, 1.4)} />
      <motion.g initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8, duration: 1 }}>
        <line x1="160" y1="90" x2="160" y2="150" stroke="var(--brand-on-primary-muted)" strokeOpacity="0.5" strokeWidth="1" />
        <rect x="128" y="290" width="64" height="50" stroke="var(--brand-on-primary-muted)" strokeOpacity="0.35" strokeWidth="1" />
      </motion.g>
      <motion.circle
        cx="160"
        cy="158"
        r="7"
        fill="var(--brand-accent)"
        initial={reduce ? false : { scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 2.3, type: "spring", stiffness: 260, damping: 14 }}
        style={{ transformOrigin: "160px 158px" }}
      />
      {!reduce && (
        <motion.circle
          cx="160"
          cy="158"
          r="7"
          stroke="var(--brand-accent)"
          strokeWidth="1.2"
          initial={{ scale: 1, opacity: 0 }}
          animate={{ scale: [1, 7], opacity: [0.7, 0] }}
          transition={{ delay: 2.5, duration: 1.6, ease: "easeOut" }}
          style={{ transformOrigin: "160px 158px" }}
        />
      )}
    </svg>
  );
}
