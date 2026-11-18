"use client";

import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Reveals content as it scrolls into view — in both directions. Scrolling down, content
 * rises in from below; scrolling back up, it settles in again from above.
 */
export function Reveal({ children, className, delay = 0, y = 28, as = "div" }: { children: React.ReactNode; className?: string; delay?: number; y?: number; as?: "div" | "section" | "li" }) {
  const reduce = useReducedMotion();
  const Comp = motion[as];
  return (
    <Comp
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: false, amount: 0.15, margin: "0px 0px -6% 0px" }}
      transition={{ duration: 0.6, ease: EASE, delay }}
    >
      {children}
    </Comp>
  );
}

/** Large page title that drifts up, shrinks and fades as you scroll — like iOS large titles. */
export function CollapsingTitle({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 160], [0, -36]);
  const scale = useTransform(scrollY, [0, 160], [1, 0.9]);
  const opacity = useTransform(scrollY, [0, 140], [1, 0]);
  return (
    <motion.div className={cn("origin-left", className)} style={reduce ? undefined : { y, scale, opacity }}>
      {children}
    </motion.div>
  );
}

/** Background layer that moves slower than the page (depth / parallax). */
export function Parallax({ children, className, strength = 0.25 }: { children: React.ReactNode; className?: string; strength?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", `${strength * 100}%`]);
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1 + strength * 0.4]);
  return (
    <div ref={ref} className={cn("absolute inset-0 overflow-hidden", className)}>
      <motion.div className="absolute inset-0" style={reduce ? undefined : { y, scale }}>
        {children}
      </motion.div>
    </div>
  );
}

/** Hero content that lifts and fades as the hero scrolls away. */
export function HeroContent({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 300], [0, -50]);
  const opacity = useTransform(scrollY, [0, 260], [1, 0.15]);
  return (
    <motion.div className={className} style={reduce ? undefined : { y, opacity }}>
      {children}
    </motion.div>
  );
}

/** Thin brass progress line under the app bar showing how far you've scrolled. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 32, restDelta: 0.001 });
  return <motion.div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px] origin-left bg-accent" style={{ scaleX }} />;
}

/** Words animate in one after another (used for big headings). */
export function WordsIn({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  if (reduce) return <span className={className}>{text}</span>;
  return (
    <span className={className} aria-label={text}>
      {text.split(" ").map((w, i) => (
        <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-bottom" aria-hidden>
          <motion.span className="inline-block" initial={{ y: "105%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.7, ease: EASE, delay: delay + i * 0.07 }}>
            {w}
            {" "}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

export type { MotionValue };
