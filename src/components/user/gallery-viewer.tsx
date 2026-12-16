"use client";

/* eslint-disable @next/next/no-img-element -- lightbox needs raw <img> for pinch/pan transforms */
import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog as D } from "radix-ui";
import { AnimatePresence, motion, useMotionValue, animate, type PanInfo } from "motion/react";
import { ChevronLeft, ChevronRight, Expand, X, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { MediaImage, ImagePlaceholder } from "@/components/media/media-image";
import { mediaUrl, type MediaLike } from "@/lib/media/url";

type Img = MediaLike & { alt: string };

export function ItemGalleryViewer({ images, name }: { images: Img[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== index) setIndex(i);
  };
  const goTo = (i: number) => {
    setIndex(i);
    scroller.current?.scrollTo({ left: i * (scroller.current?.clientWidth ?? 0), behavior: "smooth" });
  };

  if (!images.length) return <ImagePlaceholder className="aspect-[4/5] w-full sm:rounded-md" label="Images coming soon" />;

  return (
    <div>
      <div className="relative">
        <div ref={scroller} onScroll={onScroll} className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto sm:rounded-md">
          {images.map((img, i) => (
            <button key={img._id ?? i} type="button" onClick={() => { setIndex(i); setOpen(true); }} className="relative w-full shrink-0 snap-center" aria-label={`Open image ${i + 1} of ${images.length}`}>
              <MediaImage media={img} alt={img.alt || name} priority={i === 0} className="aspect-[4/5] w-full sm:aspect-[5/4] lg:aspect-[4/5]" sizes="(max-width: 1024px) 100vw, 60vw" />
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setOpen(true)} className="absolute right-3 top-3 hidden size-10 items-center justify-center rounded-full border border-[rgba(236,234,228,0.35)] bg-[rgba(21,48,42,0.7)] text-bg sm:flex" aria-label="View full screen">
          <Expand className="size-4" />
        </button>
        {images.length > 1 && (
          <>
            <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5 sm:hidden">
              {images.map((_, i) => (
                <span key={i} className={cn("h-1.5 rounded-full bg-surface transition-all", i === index ? "w-5 opacity-100" : "w-1.5 opacity-60")} />
              ))}
            </div>
            <button type="button" onClick={() => goTo(Math.max(0, index - 1))} disabled={index === 0} className="absolute left-3 top-1/2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full border border-[rgba(236,234,228,0.35)] bg-[rgba(21,48,42,0.7)] text-bg disabled:opacity-0 sm:flex" aria-label="Previous image">
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" onClick={() => goTo(Math.min(images.length - 1, index + 1))} disabled={index === images.length - 1} className="absolute right-3 top-1/2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full border border-[rgba(236,234,228,0.35)] bg-[rgba(21,48,42,0.7)] text-bg disabled:opacity-0 sm:flex" aria-label="Next image">
              <ChevronRight className="size-5" />
            </button>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="scrollbar-none mt-3 hidden gap-2 overflow-x-auto sm:flex">
          {images.map((img, i) => (
            <button key={img._id ?? i} type="button" onClick={() => goTo(i)} className={cn("relative w-20 shrink-0 overflow-hidden rounded-sm border-2 transition-colors", i === index ? "border-accent" : "border-transparent opacity-70 hover:opacity-100")} aria-label={`Show image ${i + 1}`}>
              <MediaImage media={img} alt="" className="aspect-square w-full" sizes="80px" />
            </button>
          ))}
        </div>
      )}
      <Lightbox images={images} name={name} open={open} onOpenChange={setOpen} index={index} onIndex={goTo} />
    </div>
  );
}

function Lightbox({ images, name, open, onOpenChange, index, onIndex }: { images: Img[]; name: string; open: boolean; onOpenChange: (o: boolean) => void; index: number; onIndex: (i: number) => void }) {
  const [zoom, setZoom] = useState(1);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);
  const lastTap = useRef(0);

  const reset = useCallback(() => {
    setZoom(1);
    animate(x, 0, { duration: 0.2 });
    animate(y, 0, { duration: 0.2 });
  }, [x, y]);

  const go = useCallback(
    (dir: number) => {
      const n = index + dir;
      if (n < 0 || n >= images.length) return;
      reset();
      onIndex(n);
    },
    [index, images.length, onIndex, reset],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, go]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (zoom > 1) return;
    if (Math.abs(info.offset.x) > 80 || Math.abs(info.velocity.x) > 500) go(info.offset.x < 0 ? 1 : -1);
    else if (info.offset.y > 120) onOpenChange(false);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const [a, b] = [e.touches[0], e.touches[1]];
      pinch.current = { dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), zoom };
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTap.current < 280) {
        if (zoom > 1) reset();
        else setZoom(2.5);
      }
      lastTap.current = now;
    }
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinch.current) {
      const [a, b] = [e.touches[0], e.touches[1]];
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      setZoom(Math.min(4, Math.max(1, (pinch.current.zoom * d) / pinch.current.dist)));
    }
  };
  const onTouchEnd = () => {
    pinch.current = null;
    if (zoom <= 1.02) reset();
  };

  const img = images[index];
  const src = img ? mediaUrl(img, { w: 2000 }) : null;

  return (
    <D.Root open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <AnimatePresence>
        {open && (
          <D.Portal forceMount>
            <D.Content forceMount asChild aria-describedby={undefined}>
              <motion.div className="fixed inset-0 z-[90] flex flex-col bg-[rgba(21,48,42,0.96)] text-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                <D.Title className="sr-only">{name}</D.Title>
                <div className="flex items-center justify-between px-4 pt-[calc(var(--safe-top)+0.5rem)] pb-2">
                  <span className="text-sm text-on-primary-muted">
                    {index + 1} / {images.length}
                  </span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => (zoom > 1 ? reset() : setZoom(2.5))} className="flex size-10 items-center justify-center rounded-full border border-[rgba(236,234,228,0.35)] bg-[rgba(21,48,42,0.7)] text-bg" aria-label={zoom > 1 ? "Zoom out" : "Zoom in"}>
                      {zoom > 1 ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}
                    </button>
                    <D.Close className="flex size-10 items-center justify-center rounded-full border border-[rgba(236,234,228,0.35)] bg-[rgba(21,48,42,0.7)] text-bg" aria-label="Close">
                      <X className="size-5" />
                    </D.Close>
                  </div>
                </div>
                <div className="relative flex min-h-0 flex-1 touch-none items-center justify-center overflow-hidden" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
                  <AnimatePresence mode="popLayout" initial={false}>
                    {src && (
                      <motion.img
                        key={src}
                        src={src}
                        alt={img.alt || name}
                        draggable={false}
                        drag={zoom > 1 ? true : "x"}
                        dragConstraints={zoom > 1 ? { left: -400 * zoom, right: 400 * zoom, top: -400 * zoom, bottom: 400 * zoom } : { left: 0, right: 0, top: 0, bottom: 0 }}
                        dragElastic={zoom > 1 ? 0.15 : 0.6}
                        onDragEnd={onDragEnd}
                        onDoubleClick={() => (zoom > 1 ? reset() : setZoom(2.5))}
                        style={{ x: zoom > 1 ? x : undefined, y: zoom > 1 ? y : undefined }}
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: zoom }}
                        exit={{ opacity: 0 }}
                        transition={{ type: "spring", stiffness: 300, damping: 32 }}
                        className={cn("max-h-full max-w-full select-none object-contain", zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in")}
                      />
                    )}
                  </AnimatePresence>
                  {images.length > 1 && (
                    <>
                      <button type="button" onClick={() => go(-1)} disabled={index === 0} className="absolute left-3 hidden size-12 items-center justify-center rounded-full border border-[rgba(236,234,228,0.35)] bg-[rgba(21,48,42,0.7)] text-bg disabled:opacity-0 sm:flex" aria-label="Previous">
                        <ChevronLeft className="size-6" />
                      </button>
                      <button type="button" onClick={() => go(1)} disabled={index === images.length - 1} className="absolute right-3 hidden size-12 items-center justify-center rounded-full border border-[rgba(236,234,228,0.35)] bg-[rgba(21,48,42,0.7)] text-bg disabled:opacity-0 sm:flex" aria-label="Next">
                        <ChevronRight className="size-6" />
                      </button>
                    </>
                  )}
                </div>
                {images.length > 1 && (
                  <div className="scrollbar-none flex justify-center gap-2 overflow-x-auto px-4 pb-[calc(var(--safe-bottom)+1rem)] pt-3">
                    {images.map((im, i) => (
                      <button key={im._id ?? i} type="button" onClick={() => { reset(); onIndex(i); }} className={cn("size-14 shrink-0 overflow-hidden rounded-sm border-2", i === index ? "border-accent" : "border-transparent opacity-60")} aria-label={`Image ${i + 1}`}>
                        <img src={mediaUrl(im, { w: 160, h: 160, crop: "fill" }) ?? ""} alt="" className="size-full object-cover" loading="lazy" />
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            </D.Content>
          </D.Portal>
        )}
      </AnimatePresence>
    </D.Root>
  );
}
