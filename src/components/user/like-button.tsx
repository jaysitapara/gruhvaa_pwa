"use client";

import { useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { toggleLikeAction } from "@/app/(user)/actions";
import { useLikes } from "./likes-provider";

export function LikeButton({
  itemId,
  initialLiked,
  size = "md",
  variant = "overlay",
  className,
  label,
}: {
  itemId: string;
  initialLiked: boolean;
  size?: "sm" | "md" | "lg";
  variant?: "overlay" | "plain" | "button";
  className?: string;
  label?: string;
}) {
  const { overrides, setLiked, syncCount } = useLikes();
  const liked = overrides[itemId] ?? initialLiked;
  const [, start] = useTransition();

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const next = !liked;
    setLiked(itemId, next, liked);
    if (next && "vibrate" in navigator) navigator.vibrate?.(8);
    start(async () => {
      const res = await toggleLikeAction(itemId, next);
      if (!res.ok) {
        setLiked(itemId, liked, next); // roll back
        toast.error(res.error);
        return;
      }
      syncCount(res.data.count);
    });
  };

  const dim = { sm: "size-8", md: "size-10", lg: "size-12" }[size];
  const icon = { sm: "size-4", md: "size-[18px]", lg: "size-6" }[size];

  if (variant === "button") {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-pressed={liked}
        className={cn(
          "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border-[1.5px] px-5 text-[0.95rem] font-medium transition-colors active:scale-[0.98]",
          liked ? "border-accent bg-accent/10 text-accent-ink" : "border-primary text-primary hover:bg-primary hover:text-on-primary",
          className,
        )}
      >
        <HeartIcon liked={liked} className="size-[18px]" />
        {label ?? (liked ? "Liked" : "Like")}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={liked}
      aria-label={liked ? "Remove from My Likes" : "Add to My Likes"}
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-full transition-colors",
        dim,
        variant === "overlay" ? "glass glass-clear glass-press text-primary" : "text-primary hover:bg-primary/5",
        className,
      )}
    >
      <HeartIcon liked={liked} className={icon} />
    </button>
  );
}

function HeartIcon({ liked, className }: { liked: boolean; className?: string }) {
  return (
    <span className="relative inline-flex">
      <motion.span key={liked ? "on" : "off"} initial={{ scale: liked ? 0.5 : 1 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 520, damping: 14 }} className="inline-flex">
        <Heart className={cn(className, liked ? "fill-accent text-accent" : "")} strokeWidth={1.8} aria-hidden />
      </motion.span>
      <AnimatePresence>
        {liked && (
          <motion.span
            key="burst"
            className="pointer-events-none absolute inset-0 rounded-full border border-accent"
            initial={{ scale: 0.6, opacity: 0.9 }}
            animate={{ scale: 2.4, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>
    </span>
  );
}
