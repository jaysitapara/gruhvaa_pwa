import * as React from "react";
import { cn } from "@/lib/utils";

export function Badge({ className, tone = "neutral", ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: "neutral" | "primary" | "accent" | "brass" | "brass-soft" | "success" | "danger" | "outline" }) {
  const tones = {
    neutral: "bg-muted/70 text-ink",
    primary: "bg-primary text-on-primary",
    accent: "bg-accent/15 text-accent-ink",
    brass: "rounded-full bg-bg px-[0.7rem] text-accent-ink uppercase tracking-[0.06em] text-[0.8rem] font-medium",
    "brass-soft": "rounded-full bg-bg px-[0.7rem] text-accent-ink uppercase tracking-[0.06em] text-[0.8rem] font-medium",
    success: "bg-success/12 text-success",
    danger: "bg-danger/10 text-danger",
    outline: "border border-rule text-ink-muted",
  } as const;
  return <span className={cn("inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-medium leading-5", tones[tone], className)} {...props} />;
}

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-lg border border-rule bg-surface", className)} {...props} />;
}

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("skeleton rounded-md", className)} aria-hidden {...props} />;
}

export function Separator({ className }: { className?: string }) {
  return <hr className={cn("border-0 border-t border-rule", className)} />;
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded-sm border border-rule bg-surface px-1.5 py-0.5 font-sans text-[0.7rem] text-ink-muted">{children}</kbd>;
}

export function EmptyState({ icon, title, description, action, className }: { icon?: React.ReactNode; title: string; description?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-md border border-dashed border-rule px-6 py-14 text-center", className)}>
      {icon && <div className="mb-4 text-accent [&_svg]:size-8">{icon}</div>}
      <h3 className="font-display text-xl">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm text-ink-muted">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
