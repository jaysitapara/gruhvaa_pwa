import { cn } from "@/lib/utils";

/** The website's doorway mark as a looping loader: the G draws itself, the lamp breathes. */
export function ArchLoader({ size = 44, className, label = "Loading" }: { size?: number; className?: string; label?: string }) {
  return (
    <span role="status" aria-label={label} className={cn("inline-flex", className)}>
      <svg className="arch-loader" width={(size * 76) / 114} height={size} viewBox="12 12 76 114" fill="none">
        <path d="M80 67.5 V50 A30 30 0 0 0 20 50 V122 H80 V84 H54.5" pathLength={1} stroke="currentColor" strokeWidth={7} strokeLinecap="butt" strokeLinejoin="miter" />
        <circle cx="50" cy="104" r="5.25" fill="var(--brand-accent)" />
      </svg>
    </span>
  );
}
