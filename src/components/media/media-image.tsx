"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { MediaLike } from "@/lib/media/url";

/**
 * Responsive, lazy-loaded image, resized and converted to AVIF/WebP by Next's image optimiser.
 * When no image exists we show a neutral architectural placeholder — never stock imagery.
 */
export function MediaImage({
  media,
  alt,
  sizes = "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw",
  className,
  imgClassName,
  priority,
  fit = "cover",
  placeholderLabel,
}: {
  media: MediaLike | null | undefined;
  alt: string;
  sizes?: string;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  fit?: "cover" | "contain";
  placeholderLabel?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!media?.url || failed) return <ImagePlaceholder className={className} label={placeholderLabel} />;

  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      {!loaded && <div className="skeleton absolute inset-0" aria-hidden />}
      <Image
        src={media.url}
        alt={alt || media.alt || ""}
        fill
        sizes={sizes}
        priority={priority}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={cn(
          "transition-[opacity,transform] duration-500 ease-out",
          fit === "cover" ? "object-cover" : "object-contain",
          loaded ? "opacity-100" : "opacity-0",
          imgClassName,
        )}
      />
    </div>
  );
}

/**
 * Shown wherever no image has been set: solid Gruhvaa green with faint arch lines
 * and the launch-screen logo in the top-right corner.
 */
export function ImagePlaceholder({ className, label }: { className?: string; label?: string }) {
  return (
    <div
      className={cn("relative overflow-hidden bg-primary", className)}
      aria-hidden={!label}
    >
      {/* faint concentric arches for texture */}
      <svg className="absolute -bottom-[18%] -left-[22%] h-[95%] w-auto text-bg/[0.07]" viewBox="0 0 200 200" fill="none" aria-hidden>
        <path d="M20 200 V95 A80 80 0 0 1 180 95 V200" stroke="currentColor" strokeWidth="2" />
        <path d="M45 200 V100 A55 55 0 0 1 155 100 V200" stroke="currentColor" strokeWidth="2" />
        <path d="M70 200 V105 A30 30 0 0 1 130 105 V200" stroke="currentColor" strokeWidth="2" />
      </svg>
      {/* logo, top-right */}
      <svg viewBox="12 12 76 114" className="absolute right-[9%] top-[9%] h-[24%] max-h-16 min-h-5 w-auto" aria-hidden>
        <path d="M80 64 V50 A30 30 0 0 0 20 50 V122 H80 V84 H58" fill="none" stroke="var(--brand-bg)" strokeWidth="8" strokeLinecap="square" strokeLinejoin="miter" />
        <circle cx="50" cy="104" r="6" fill="var(--brand-accent)" />
      </svg>
      {label && (
        <span className="absolute inset-x-0 bottom-[10%] truncate px-3 text-center text-[0.62rem] uppercase tracking-[0.16em] text-on-primary-muted/90">{label}</span>
      )}
    </div>
  );
}
