"use client";

import Link from "next/link";
import { ArrowRight, Images } from "lucide-react";
import { cn, plural } from "@/lib/utils";
import { ImagePlaceholder, MediaImage } from "@/components/media/media-image";
import { LikeButton } from "./like-button";
import { Badge } from "@/components/ui/misc";
import type { CategoryDTO, ItemCardDTO, ModuleCardDTO, SubmoduleCardDTO } from "@/types/dto";

const aspectClass = { square: "aspect-square", portrait: "aspect-[4/5]", landscape: "aspect-[4/3]" };
const TIER_LABEL = { basic: "Basic", standard: "Standard", premium: "Premium" } as const;

/** Brass "Gruhvaa Pick" badge. */
export function PickBadge({ className }: { className?: string }) {
  return (
    <Badge tone="brass" className={cn("whitespace-nowrap", className)}>
      Gruhvaa Pick
    </Badge>
  );
}

/** Basic / Standard / Premium tag on gallery items. */
export function TierTag({ tier, className }: { tier: ItemCardDTO["tier"]; className?: string }) {
  if (!tier) return null;
  return <span className={cn("inline-flex items-center rounded-full border border-rule bg-surface px-2 py-0.5 text-[0.68rem] font-medium uppercase tracking-[0.08em] text-ink-muted", className)}>{TIER_LABEL[tier]}</span>;
}

/** Website card image hover/press: scale(1.03) over 0.6s cubic-bezier(0.22, 1, 0.36, 1). */
const imgZoom = "transition-transform duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] group-active:scale-[1.03]";
/** Website card arrow: → in brass-ink, nudges 5px right on hover over 0.3s ease. */
const arrow = "size-4 transition-transform duration-300 ease-[ease] group-hover:translate-x-[5px]";

export function ItemCard({ item, index = 0, priority }: { item: ItemCardDTO; index?: number; priority?: boolean }) {
  return (
    <article className="group relative" data-index={index}>
      <Link href={`/item/${encodeURIComponent(item.code)}`} className="block focus-visible:outline-offset-4">
        <div className="card-image">
          <MediaImage
            media={item.image}
            alt={item.name}
            priority={priority}
            className={cn(aspectClass[item.aspect], "w-full")}
            imgClassName={imgZoom}
            placeholderLabel={item.image ? undefined : "Image coming soon"}
          />
          {(item.isGruhvaaPick || item.tier) && (
            <span className="absolute left-2 top-2 flex flex-wrap gap-1">
              {item.isGruhvaaPick && <PickBadge />}
              <TierTag tier={item.tier} />
            </span>
          )}
          {item.imageCount > 1 && (
            <span className="badge absolute bottom-2 left-2">
              <Images className="size-3" aria-hidden /> {item.imageCount}
            </span>
          )}
        </div>
        <div className="mt-2.5 pr-10">
          {item.showCode && <p className="text-[0.7rem] font-medium uppercase tracking-[0.12em] text-accent-ink">{item.code}</p>}
          <h3 className="mt-0.5 line-clamp-2 font-sans text-[0.95rem] font-normal leading-snug text-ink">{item.name}</h3>
          {item.badges.length > 0 && <p className="mt-1 truncate text-xs text-ink-muted">{item.badges.join(" · ")}</p>}
        </div>
      </Link>
      <LikeButton itemId={item._id} initialLiked={item.liked} size="sm" className="absolute right-2 top-2" />
    </article>
  );
}

export function ItemGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 2xl:grid-cols-5">
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <div className="skeleton aspect-[4/5] rounded-md" />
          <div className="skeleton mt-3 h-3 w-16 rounded-sm" />
          <div className="skeleton mt-2 h-4 w-3/4 rounded-sm" />
        </div>
      ))}
    </div>
  );
}

export function ModuleCard({ module, index = 0, variant = "grid" }: { module: ModuleCardDTO; index?: number; variant?: "grid" | "feature" }) {
  return (
    <div data-index={index}>
      <Link
        href={`/m/${module.slug}`}
        className={cn("group relative flex overflow-hidden rounded-md bg-primary text-bg", variant === "feature" ? "aspect-[16/10] sm:aspect-[16/9]" : "aspect-[4/5] sm:aspect-[3/4]")}
      >
        {module.cover ? (
          <MediaImage media={module.cover} alt="" className="absolute inset-0" imgClassName={imgZoom} sizes="(max-width: 640px) 50vw, 33vw" />
        ) : (
          <ImagePlaceholder className="absolute inset-0" />
        )}
        <div className="relative mt-auto flex w-full flex-col border-t border-[rgba(236,234,228,0.16)] bg-primary p-4 sm:p-5">
          <h3 className={cn("leading-tight text-bg", variant === "feature" ? "text-2xl sm:text-3xl" : "text-lg sm:text-xl")}>{module.name}</h3>
          {variant === "feature" && module.description && <p className="mt-1.5 line-clamp-2 max-w-md text-sm text-on-primary-muted">{module.description}</p>}
          <div className="mt-2 flex items-center justify-between text-xs text-on-primary-muted">
            <span>
              {plural(module.submoduleCount, "item type")}
              {module.itemCount > 0 && ` · ${plural(module.itemCount, "design")}`}
            </span>
            <ArrowRight className={cn(arrow, "text-accent")} aria-hidden />
          </div>
        </div>
      </Link>
    </div>
  );
}

export function SubmoduleCard({ sub, index = 0 }: { sub: SubmoduleCardDTO; index?: number }) {
  return (
    <div data-index={index}>
      <Link href={`/m/${sub.module.slug}/${sub.slug}`} className="group flex h-full flex-col overflow-hidden rounded-md border border-rule bg-muted transition-[border-color] duration-200 ease-[ease] hover:border-ink-muted">
        <div className="overflow-hidden">
          <MediaImage media={sub.image} alt="" className="aspect-[4/3] w-full" imgClassName={imgZoom} sizes="(max-width: 640px) 50vw, 25vw" />
        </div>
        <div className="flex flex-1 flex-col p-4 sm:p-5">
          {sub.isGruhvaaPick && <PickBadge className="mb-2 self-start" />}
          <h3 className="font-display text-[1.05rem] leading-snug sm:text-lg">{sub.name}</h3>
          {sub.shortTag ? (
            <p className="mt-1 line-clamp-2 text-xs font-medium text-accent-ink">{sub.shortTag}</p>
          ) : (
            sub.description && <p className="mt-1 line-clamp-2 text-xs text-ink-muted">{sub.description}</p>
          )}
          <p className="mt-auto flex items-center justify-between pt-3 text-xs text-ink-muted">
            <span>{sub.itemCount > 0 ? plural(sub.itemCount, "design") : sub.categoryCount > 0 ? plural(sub.categoryCount, "variety", "varieties") : "Designs coming soon"}</span>
            <ArrowRight className={cn(arrow, "text-accent-ink")} aria-hidden />
          </p>
        </div>
      </Link>
    </div>
  );
}

export function Rail({ title, href, children, action }: { title: string; href?: string; children: React.ReactNode; action?: string }) {
  return (
    <section className="mt-10 first:mt-0">
      <div className="container-app mb-4 flex items-end justify-between gap-4">
        <h2 className="text-[1.45rem] sm:text-[1.7rem]">{title}</h2>
        {href && (
          <Link href={href} className="shrink-0 text-sm font-medium text-ink-muted underline-offset-4 hover:text-ink hover:underline">
            {action ?? "See all"}
          </Link>
        )}
      </div>
      <div className="scrollbar-none overflow-x-auto overscroll-x-contain">
        <div className="container-app flex snap-x snap-mandatory gap-3 sm:gap-4 [&>*]:w-[44%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-[30%] lg:[&>*]:w-[22%] 2xl:[&>*]:w-[18%]">{children}</div>
      </div>
    </section>
  );
}

/** Category shown as a card (alongside the chips at the top of a collection). */
export function CategoryCard({ category, index = 0, onOpen }: { category: CategoryDTO; index?: number; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} data-index={index} className="group relative flex aspect-[4/5] w-full overflow-hidden rounded-md bg-primary text-left text-bg sm:aspect-[4/3]">
      {category.image ? (
        <MediaImage media={category.image} alt="" className="absolute inset-0" imgClassName={imgZoom} sizes="(max-width: 640px) 50vw, 25vw" />
      ) : (
        <ImagePlaceholder className="absolute inset-0" />
      )}
      <div className="relative mt-auto w-full border-t border-[rgba(236,234,228,0.16)] bg-primary p-3.5 sm:p-4">
        <h3 className="line-clamp-2 font-display text-[1.05rem] leading-snug text-bg sm:text-lg">{category.name}</h3>
        <p className="mt-1 flex items-center justify-between text-xs text-on-primary-muted">
          <span>{category.itemCount ? plural(category.itemCount, "item") : "Coming soon"}</span>
          <ArrowRight className={cn(arrow, "text-accent")} aria-hidden />
        </p>
      </div>
    </button>
  );
}
