import type { Metadata } from "next";
import Link from "next/link";
import { Download, Heart } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { roomShortlist } from "@/services/shortlist";
import { AppBar, PageTitle } from "@/components/layout/app-bar";
import { ItemCard } from "@/components/user/cards";
import { EmptyState, Badge } from "@/components/ui/misc";
import { buttonVariants } from "@/components/ui/button";
import { SendToGruhvaaButton } from "@/components/user/send-to-gruhvaa";
import { ConsultationButton } from "@/components/user/consultation-dialog";
import { MyHomeToolbar } from "./my-home-toolbar";
import { NoteEditor } from "./note-editor";
import { cn, plural } from "@/lib/utils";
import type { ShortlistEntryDTO } from "@/types/dto";

export const metadata: Metadata = { title: "My Home" };

const STATUS_LABEL = { shortlisted: "Shortlisted", discussed: "Discussed", approved: "Approved" } as const;

export default async function MyHomePage({ searchParams }: { searchParams: Promise<{ room?: string; q?: string }> }) {
  const sp = await searchParams;
  const user = (await getCurrentUser())!;
  const data = await roomShortlist(user.id, { room: sp.room, q: sp.q?.slice(0, 80) });

  return (
    <>
      <AppBar
        title="My Home"
        crumbs={[{ label: "Rooms", href: "/" }, { label: "My Home" }]}
        actions={
          data.total > 0 ? (
            <a href="/api/likes/pdf" className={cn(buttonVariants({ variant: "outline", size: "sm" }))} target="_blank" rel="noopener">
              <Download /> <span className="hidden sm:inline">Download PDF</span>
            </a>
          ) : null
        }
      />
      <PageTitle
        eyebrow="Your selection"
        title="My Home"
        description={data.total ? `${plural(data.total, "saved design")} across ${plural(data.rooms.length, "room")}.` : undefined}
      />
      <div className="container-app">
        {data.total === 0 ? (
          <>
            <EmptyState
              icon={<Heart />}
              title="Your home is empty"
              description="Tap the heart on any design to add it here, room by room. Your selection is saved to your account on every device."
              action={
                <Link href="/" className={buttonVariants()}>
                  Browse rooms
                </Link>
              }
            />
            <div className="mt-6 flex justify-center">
              <ConsultationButton defaults={{ name: user.name, city: user.city }} />
            </div>
          </>
        ) : (
          <>
            <div className="mb-6 flex flex-col gap-2 rounded-lg border border-rule bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-ink-muted">Ready to discuss? Send your selection to the studio on WhatsApp, download it as a PDF, or book a call.</p>
              <div className="flex flex-wrap gap-2">
                <SendToGruhvaaButton />
                <a href="/api/likes/pdf" target="_blank" rel="noopener" className={buttonVariants({ variant: "outline" })}>
                  <Download /> PDF
                </a>
                <ConsultationButton defaults={{ name: user.name, city: user.city }} label="Consultation" />
              </div>
            </div>

            <MyHomeToolbar modules={data.rooms} activeModule={sp.room ?? ""} q={sp.q ?? ""} />

            {data.groups.length === 0 ? (
              <EmptyState className="mt-6" title="No matches" description="Nothing in your home matches this search." />
            ) : (
              <div className="mt-6 space-y-12">
                {data.groups.map((g) => (
                  <section key={g.room._id}>
                    <div className="mb-4 flex items-baseline justify-between gap-4 border-b border-rule pb-3">
                      <h2 className="text-[1.5rem] sm:text-[1.8rem]">
                        <Link href={`/m/${g.room.slug}`} className="hover:text-accent-ink">
                          {g.room.name}
                        </Link>
                      </h2>
                      <span className="text-sm text-ink-muted">{plural(g.entries.length, "design")}</span>
                    </div>
                    {groupByType(g.entries).map((t) => (
                      <div key={t.key} className="mb-8 last:mb-0">
                        <h3 className="mb-3 font-sans text-sm font-medium uppercase tracking-[0.12em] text-ink-muted">
                          <Link href={`/m/${g.room.slug}/${t.slug}`} className="hover:text-ink">
                            {t.name}
                          </Link>
                          {t.shortTag && <span className="ml-2 normal-case tracking-normal text-accent-ink">· {t.shortTag}</span>}
                        </h3>
                        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 2xl:grid-cols-5">
                          {t.entries.map((e, i) => (
                            <div key={e._id}>
                              <ItemCard item={e} index={i} />
                              {e.status !== "shortlisted" && (
                                <Badge tone={e.status === "approved" ? "success" : "accent"} className="mt-1.5">
                                  {STATUS_LABEL[e.status]}
                                </Badge>
                              )}
                              <NoteEditor itemId={e._id} initial={e.note} />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

/** Within a room, group entries by item type (submodule). */
function groupByType(entries: ShortlistEntryDTO[]) {
  const out: { key: string; name: string; slug: string; shortTag: string; entries: ShortlistEntryDTO[] }[] = [];
  for (const e of entries) {
    const key = e.submodule.slug;
    let g = out.find((x) => x.key === key);
    if (!g) out.push((g = { key, name: e.submodule.name, slug: e.submodule.slug, shortTag: e.shortTag, entries: [] }));
    g.entries.push(e);
  }
  return out;
}
