"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";

/**
 * Screen transition — "focus pull" reveal, like an interior photograph coming into focus:
 * the new screen rises a few pixels while going from soft-focus to sharp.
 *
 * Blur/transform on an ancestor would break `position: fixed` children (like bars),
 * so once the reveal finishes those styles are cleared completely.
 */
export default function UserTemplate({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const [done, setDone] = useState(false);

  if (reduce) {
    return (
      <motion.div className="min-h-dvh" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}>
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      className="min-h-dvh"
      initial={{ opacity: 0, y: 18, filter: "blur(8px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{
        duration: 0.7,
        ease: [0.16, 1, 0.3, 1],
        opacity: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
        filter: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
      }}
      onAnimationComplete={() => setDone(true)}
      style={done ? { filter: "none", transform: "none", willChange: "auto" } : { transformOrigin: "50% 0%", willChange: "opacity, transform, filter" }}
    >
      {children}
    </motion.div>
  );
}
