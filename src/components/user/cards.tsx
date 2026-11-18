"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowUpRight, Images } from "lucide-react";
import { cn, plural } from "@/lib/utils";
import { ImagePlaceholder, MediaImage } from "@/components/media/media-image";
import { LikeButton } from "./like-button";
import type { CategoryDTO, ItemCardDTO, ModuleCardDTO, SubmoduleCardDTO } from "@/types/dto";

const aspectClass = { square: "aspect-square", portrait: "aspect-[4/5]", landscape: "aspect-[4/3]" };

export const cardMotion = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: false, amount: 0.2, margin: "0px 0px -4% 0px" },
  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const },
};

export function ItemCard({ item, index = 0, priority }: { item: ItemCardDTO; index?: number; priority?: boolean }) {
  return (
    <motion.article {...cardMotion} transition={{ ...cardMotion.transition, delay: (index % 4) * 0.06 }} className="group relative">
      <Link href={`/item/${encodeURIComponent(item.code)}`} className="pressable block focus-visible:outline-offset-4">
        <div className="relative overflow-hidden rounded-md">
          <MediaImage
            media={item.image}
            alt={item.name}
            priority={priority}
            className={cn(aspectClass[item.aspect], "w-full")}
            imgClassName="group-hover:scale-[1.03]"
            placeholderLabel={item.image ? undefined : "Image coming soon"}
          />
          {item.imageCount > 1 && (
            <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-sm bg-primary-deep/70 px-1.5 py-0.5 text-[0.68rem] text-bg backdrop-blur-sm">
              <Images className="size-3" aria-hidden /> {item.imageCount}
            </span>
          )}
        </div>
        <div className="mt-2.5 pr-10">
          {item.showCode && <p className="text-[0.7rem] font-medium uppercase tracking-[0.12em] text-accent-ink">{item.code}</p>}
          <h3 className="mt-0.5 line-clamp-2 font-sans text-[0.95rem] font-normal leading-snug text-primary">{item.name}</h3>
          {item.badges.length > 0 && <p className="mt-1 truncate text-xs text-ink-muted">{item.badges.join(" · ")}</p>}
        </div>
      </Link>
      <LikeButton itemId={item._id} initialLiked={item.liked} size="sm" className="absolute right-2 top-2" />
    </motion.article>
  );
}

export function ItemGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 2xl:grid-cols-5">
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
    <motion.div {...cardMotion} transition={{ ...cardMotion.transition, delay: (index % 4) * 0.07 }}>
      <Link
        href={`/m/${module.slug}`}
        className={cn("group relative flex overflow-hidden rounded-md bg-primary text-bg transition-transform duration-300 active:scale-[0.99]", variant === "feature" ? "aspect-[16/10] sm:aspect-[16/9]" : "aspect-[4/5] sm:aspect-[3/4]")}
      >
        {module.cover ? (
          <MediaImage media={module.cover} alt="" className="absolute inset-0" imgClassName="group-hover:scale-[1.04] duration-700" sizes="(max-width: 640px) 50vw, 33vw" />
        ) : (
          <ImagePlaceholder className="absolute inset-0" />
        )}
        <div className={cn("absolute inset-0 bg-gradient-to-t", module.cover ? "from-primary-deep/90 via-primary-deep/35 to-transparent" : "from-primary-deep/95 via-primary-deep/40 via-35% to-transparent to-60%")} />
        <div className="relative mt-auto flex w-full flex-col p-4 sm:p-5">
          <h3 className={cn("leading-tight text-bg", variant === "feature" ? "text-2xl sm:text-3xl" : "text-lg sm:text-xl")}>{module.name}</h3>
          {variant === "feature" && module.description && <p className="mt-1.5 line-clamp-2 max-w-md text-sm text-on-primary-muted">{module.description}</p>}
          <div className="mt-2 flex items-center justify-between text-xs text-on-primary-muted">
            <span>
              {plural(module.submoduleCount, "collection")}
              {module.itemCount > 0 && ` · ${plural(module.itemCount, "item")}`}
            </span>
            <ArrowUpRight className="size-4 text-accent transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

export function SubmoduleCard({ sub, index = 0 }: { sub: SubmoduleCardDTO; index?: number }) {
  return (
    <motion.div {...cardMotion} transition={{ ...cardMotion.transition, delay: (index % 4) * 0.06 }}>
      <Link href={`/m/${sub.module.slug}/${sub.slug}`} className="pressable group flex h-full flex-col overflow-hidden rounded-md border border-rule bg-surface transition-colors hover:border-primary/30">
        <MediaImage media={sub.image} alt="" className="aspect-[4/3] w-full" imgClassName="group-hover:scale-[1.03]" sizes="(max-width: 640px) 50vw, 25vw" />
        <div className="flex flex-1 flex-col p-3.5 sm:p-4">
          <h3 className="font-display text-[1.05rem] leading-snug sm:text-lg">{sub.name}</h3>
          {sub.description && <p className="mt-1 line-clamp-2 text-xs text-ink-muted">{sub.description}</p>}
          <p className="mt-auto pt-3 text-xs text-ink-muted">
            {sub.itemCount > 0 ? plural(sub.itemCount, "item") : sub.categoryCount > 0 ? plural(sub.categoryCount, "category", "categories") : "Coming soon"}
          </p>
        </div>
      </Link>
    </motion.div>
  );
}

export function Rail({ title, href, children, action }: { title: string; href?: string; children: React.ReactNode; action?: string }) {
  return (
    <section className="mt-10 first:mt-0">
      <motion.div
        className="container-app mb-4 flex items-end justify-between gap-4"
        initial={{ opacity: 0, x: -18 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: false, amount: 0.6 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <h2 className="text-[1.45rem] sm:text-[1.7rem]">{title}</h2>
        {href && (
          <Link href={href} className="shrink-0 text-sm font-medium text-ink-muted underline-offset-4 hover:text-primary hover:underline">
            {action ?? "See all"}
          </Link>
        )}
      </motion.div>
      <div className="scrollbar-none overflow-x-auto overscroll-x-contain">
        <div className="container-app flex snap-x snap-mandatory gap-3 sm:gap-4 [&>*]:w-[44%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-[30%] lg:[&>*]:w-[22%] 2xl:[&>*]:w-[18%]">{children}</div>
      </div>
    </section>
  );
}

/** Category shown as a card (alongside the chips at the top of a collection). */
export function CategoryCard({ category, index = 0, onOpen }: { category: CategoryDTO; index?: number; onOpen: () => void }) {
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      {...cardMotion}
      transition={{ ...cardMotion.transition, delay: (index % 4) * 0.06 }}
      className="pressable group relative flex aspect-[4/5] w-full overflow-hidden rounded-md bg-primary text-left text-bg sm:aspect-[4/3]"
    >
      {category.image ? (
        <MediaImage media={category.image} alt="" className="absolute inset-0" imgClassName="group-hover:scale-[1.04] duration-700" sizes="(max-width: 640px) 50vw, 25vw" />
      ) : (
        <ImagePlaceholder className="absolute inset-0" />
      )}
      <div className={cn("absolute inset-0 bg-gradient-to-t", category.image ? "from-primary-deep/90 via-primary-deep/30 to-transparent" : "from-primary-deep/95 via-primary-deep/40 via-35% to-transparent to-60%")} />
      <div className="relative mt-auto w-full p-3.5 sm:p-4">
        <h3 className="line-clamp-2 font-display text-[1.05rem] leading-snug text-bg sm:text-lg">{category.name}</h3>
        <p className="mt-1 flex items-center justify-between text-xs text-on-primary-muted">
          <span>{category.itemCount ? plural(category.itemCount, "item") : "Coming soon"}</span>
          <ArrowUpRight className="size-4 text-accent transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
        </p>
      </div>
    </motion.button>
  );
}
