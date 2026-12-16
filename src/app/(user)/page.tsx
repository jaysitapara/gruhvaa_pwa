import { Suspense } from "react";
import Link from "next/link";
import { Search, UserRound } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { gruhvaaPicks, listModules, recentlyAdded, recentlyViewed } from "@/services/catalog";
import { roomShortlist } from "@/services/shortlist";
import { getBranding } from "@/services/branding";
import { AppBar } from "@/components/layout/app-bar";
import { ItemCard, ModuleCard, Rail, SubmoduleCard } from "@/components/user/cards";
import { EmptyState } from "@/components/ui/misc";
import { ArchMark } from "@/components/shared/logo";
import { CollapsingTitle, Reveal, WordsIn } from "@/components/motion/scroll-motion";

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function HomePage() {
  const user = (await getCurrentUser())!;
  const [modules, branding] = await Promise.all([listModules(), getBranding()]);
  const featured = modules.filter((m) => m.isFeatured);
  const firstName = user.name.split(" ")[0];

  return (
    <>
      <AppBar
        showLogo
        title={branding.brandName}
        actions={
          <>
            <Link href="/search" className="flex size-10 items-center justify-center rounded-md hover:bg-primary/5 lg:hidden" aria-label="Search">
              <Search className="size-5" strokeWidth={1.7} />
            </Link>
            <Link href="/profile" className="flex size-10 items-center justify-center rounded-full border border-rule bg-surface" aria-label="Profile">
              <UserRound className="size-[18px]" strokeWidth={1.7} />
            </Link>
          </>
        }
      />

      <section className="container-app pb-5 pt-2 lg:pb-6 lg:pt-6">
        <CollapsingTitle>
        <p className="eyebrow">{greeting()}</p>
        <h1 className="mt-2 text-[clamp(2.6rem,5.2vw,4.4rem)]">
          <WordsIn text={`Welcome, ${firstName}`} />
        </h1>
        </CollapsingTitle>
        <form action="/search" className="relative mt-6 max-w-2xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-ink-muted" aria-hidden />
          <input
            name="q"
            type="search"
            placeholder="Search rooms, items, materials…"
            className="h-12 w-full rounded-md border border-rule bg-surface pl-11 pr-4 text-[0.95rem] placeholder:text-ink-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-accent/25"
            aria-label="Search rooms and items"
          />
        </form>
      </section>

      {modules.length === 0 ? (
        <div className="container-app">
          <EmptyState icon={<ArchMark width={28} height={42} />} title="Rooms are being prepared" description="The studio is setting up your rooms. Please check back soon." />
        </div>
      ) : (
        <>
          {featured.length > 0 && (
            <section className="mb-6">
              <div className="scrollbar-none overflow-x-auto">
                <div className="container-app flex snap-x snap-mandatory gap-3 sm:gap-4 [&>*]:w-[86%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-[60%] lg:[&>*]:w-[46%]">
                  {featured.map((m, i) => (
                    <ModuleCard key={m._id} module={m} index={i} variant="feature" />
                  ))}
                </div>
              </div>
            </section>
          )}

          <section className="mt-1">
            <Reveal className="container-app mb-4 flex items-end justify-between" y={16}>
              <h2 className="text-[1.45rem] sm:text-[1.7rem]">Rooms</h2>
              <span className="text-sm text-ink-muted">{modules.length}</span>
            </Reveal>
            <div className="container-app grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
              {modules.map((m, i) => (
                <ModuleCard key={m._id} module={m} index={i} />
              ))}
            </div>
          </section>

          <Suspense fallback={<RailSkeleton title="Gruhvaa Picks" />}>
            <PicksRail userId={user.id} />
          </Suspense>
          <Suspense fallback={null}>
            <RecentlyAddedRail userId={user.id} />
          </Suspense>
          <Suspense fallback={null}>
            <RecentlyViewedRail userId={user.id} />
          </Suspense>
          <Suspense fallback={null}>
            <LikesRail userId={user.id} />
          </Suspense>
        </>
      )}
    </>
  );
}

/** The studio's chosen item types (one per room) and picked designs. */
async function PicksRail({ userId }: { userId: string }) {
  const { types, items } = await gruhvaaPicks(userId);
  if (!types.length && !items.length) return null;
  return (
    <Rail title="Gruhvaa Picks">
      {types.map((t, i) => (
        <SubmoduleCard key={t._id} sub={t} index={i} />
      ))}
      {items.map((it, i) => (
        <ItemCard key={it._id} item={it} index={types.length + i} />
      ))}
    </Rail>
  );
}

async function RecentlyAddedRail({ userId }: { userId: string }) {
  const items = await recentlyAdded(userId, 12);
  if (!items.length) return null;
  return (
    <Rail title="Recently added">
      {items.map((it, i) => (
        <ItemCard key={it._id} item={it} index={i} />
      ))}
    </Rail>
  );
}

async function RecentlyViewedRail({ userId }: { userId: string }) {
  const items = await recentlyViewed(userId, 12);
  if (!items.length) return null;
  return (
    <Rail title="Recently viewed">
      {items.map((it, i) => (
        <ItemCard key={it._id} item={it} index={i} />
      ))}
    </Rail>
  );
}

async function LikesRail({ userId }: { userId: string }) {
  const { groups } = await roomShortlist(userId);
  const items = groups.flatMap((g) => g.entries).slice(0, 12);
  if (!items.length) return null;
  return (
    <Rail title="My Home" href="/my-home" action="View all">
      {items.map((it, i) => (
        <ItemCard key={it._id} item={{ ...it, liked: true }} index={i} />
      ))}
    </Rail>
  );
}

function RailSkeleton({ title }: { title: string }) {
  return (
    <section className="mt-10">
      <div className="container-app mb-4">
        <h2 className="text-[1.45rem] sm:text-[1.7rem]">{title}</h2>
      </div>
      <div className="container-app flex gap-3 overflow-hidden">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="w-[44%] shrink-0 sm:w-[30%] lg:w-[22%]">
            <div className="skeleton aspect-[4/5] rounded-md" />
            <div className="skeleton mt-3 h-4 w-3/4 rounded-sm" />
          </div>
        ))}
      </div>
    </section>
  );
}
