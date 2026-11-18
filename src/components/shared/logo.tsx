"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";
import { useBranding } from "./branding-provider";
import { mediaUrl } from "@/lib/media/url";

/** The Gruhvaa arch mark — exact path from the website's lockup SVG. */
export function ArchMark({ className, strokeWidth = 8.5, color = "currentColor", dot = "var(--brand-accent)", width = 20, height = 30 }: { className?: string; strokeWidth?: number; color?: string; dot?: string; width?: number; height?: number }) {
  return (
    <svg width={width} height={height} viewBox="12 12 76 114" aria-hidden className={className}>
      <path d="M80 64 V50 A30 30 0 0 0 20 50 V122 H80 V84 H58" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="square" strokeLinejoin="miter" />
      <circle cx="50" cy="104" r={strokeWidth * 0.75} fill={dot} />
    </svg>
  );
}

export function Logo({
  size = "md",
  showTag = false,
  variant = "main",
  className,
}: {
  size?: "sm" | "md" | "lg";
  showTag?: boolean;
  variant?: "main" | "login";
  className?: string;
}) {
  const b = useBranding();
  const media = variant === "login" ? b.media.loginLogo ?? b.media.logo : b.media.logo;
  const dims = { sm: { w: 16, h: 24, text: "text-xl" }, md: { w: 20, h: 30, text: "text-[1.6rem]" }, lg: { w: 34, h: 52, text: "text-[2.6rem]" } }[size];

  if (media) {
    const h = dims.h + (size === "lg" ? 16 : 8);
    const src = mediaUrl(media, { w: 400 })!;
    return (
      <span className={cn("inline-flex items-center", className)}>
        <Image src={src} alt={b.brandName} height={h} width={Math.round((h * (media.width || 3)) / (media.height || 1))} className="h-auto w-auto object-contain" style={{ maxHeight: h }} priority />
      </span>
    );
  }

  return (
    <span className={cn("inline-flex items-center gap-[0.7rem] text-inherit", size === "lg" && "gap-4", className)}>
      <ArchMark width={dims.w} height={dims.h} strokeWidth={size === "lg" ? 7 : 8.5} />
      <span className="flex flex-col gap-1">
        <span className={cn("font-display leading-none tracking-[0.04em]", dims.text)}>{b.brandName}</span>
        {showTag && b.tagline && <span className="text-[0.8rem] tracking-[0.08em] opacity-85">{b.tagline}</span>}
      </span>
    </span>
  );
}
