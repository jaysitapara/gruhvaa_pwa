"use client";

import { useTransition } from "react";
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
          "inline-flex min-h-12 items-center justify-center gap-2 rounded-md border-[1.5px] px-[1.4rem] py-[0.8rem] text-base font-medium transition-[background-color,color,border-color] duration-200 ease-[ease]",
          liked ? "border-accent bg-accent/10 text-accent-ink" : "border-primary text-ink hover:bg-primary hover:text-on-primary",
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
        "relative flex shrink-0 items-center justify-center rounded-full transition-[background-color,color,border-color] duration-200 ease-[ease]",
        dim,
        variant === "overlay" ? "border border-rule bg-bg/90 text-ink hover:border-ink-muted" : "text-ink hover:bg-primary/5",
        className,
      )}
    >
      <HeartIcon liked={liked} className={icon} />
    </button>
  );
}

function HeartIcon({ liked, className }: { liked: boolean; className?: string }) {
  return <Heart className={cn(className, "transition-colors duration-200 ease-[ease]", liked ? "fill-accent text-accent" : "")} strokeWidth={1.8} aria-hidden />;
}
