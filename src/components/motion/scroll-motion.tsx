import { cn } from "@/lib/utils";

/*
 * Scroll effects (reveal-on-scroll, collapsing titles, parallax, word-by-word headings,
 * progress line) are not part of the Gruhvaa website's motion system, so these are now
 * static pass-throughs. The exports stay so screens keep their markup unchanged.
 */

export function Reveal({ children, className, as = "div" }: { children: React.ReactNode; className?: string; delay?: number; y?: number; as?: "div" | "section" | "li" }) {
  const Comp = as;
  return <Comp className={className}>{children}</Comp>;
}

export function CollapsingTitle({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}

export function Parallax({ children, className }: { children: React.ReactNode; className?: string; strength?: number }) {
  return <div className={cn("absolute inset-0 overflow-hidden", className)}>{children}</div>;
}

export function HeroContent({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}

export function ScrollProgress() {
  return null;
}

export function WordsIn({ text, className }: { text: string; className?: string; delay?: number }) {
  return <span className={className}>{text}</span>;
}
