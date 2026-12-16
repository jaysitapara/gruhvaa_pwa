import { CalendarClock, CheckCircle2, Info, Layers, Sparkles } from "lucide-react";
import type { MaterialGuide } from "@/lib/validation/schemas";

/**
 * "What we recommend" card on an item type page. Shows only the parts that have content.
 * When a variety is selected, the page passes that variety's merged guide.
 */
export function MaterialCard({ guide, variety, disclaimer }: { guide: MaterialGuide | null; variety?: string | null; disclaimer?: string }) {
  if (!guide) return null;
  const hasContent =
    guide.recommendedMaterials.length || guide.alternatives.length || guide.bestFor || guide.serviceLife.display || guide.serviceLife.note || guide.selectionNotes.length;
  if (!hasContent) return null;

  return (
    <section className="container-app mb-8" aria-label="Material recommendation">
      <div className="rounded-lg border border-rule bg-surface p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[1.35rem] sm:text-[1.6rem]">What we recommend</h2>
          {variety && <span className="text-xs font-medium uppercase tracking-[0.1em] text-accent-ink">For {variety}</span>}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {guide.recommendedMaterials.length > 0 && (
            <div>
              <p className="eyebrow mb-2 flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-accent" aria-hidden /> Recommended
              </p>
              <ul className="flex flex-wrap gap-2">
                {guide.recommendedMaterials.map((m) => (
                  <li key={m} className="rounded-full bg-primary px-3 py-1 text-sm text-bg">
                    {m}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {guide.alternatives.length > 0 && (
            <div>
              <p className="eyebrow mb-2 flex items-center gap-1.5">
                <Layers className="size-3.5 text-accent" aria-hidden /> Alternatives
              </p>
              <ul className="flex flex-wrap gap-2">
                {guide.alternatives.map((m) => (
                  <li key={m} className="rounded-full border border-rule bg-bg px-3 py-1 text-sm">
                    {m}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {guide.bestFor && (
            <div>
              <p className="eyebrow mb-1.5 flex items-center gap-1.5">
                <Sparkles className="size-3.5 text-accent" aria-hidden /> Best for
              </p>
              <p className="text-sm leading-relaxed">{guide.bestFor}</p>
            </div>
          )}
          {(guide.serviceLife.display || guide.serviceLife.note) && (
            <div>
              <p className="eyebrow mb-1.5 flex items-center gap-1.5">
                <CalendarClock className="size-3.5 text-accent" aria-hidden /> Service life
              </p>
              {guide.serviceLife.display && <p className="font-display text-xl">{guide.serviceLife.display}</p>}
              {guide.serviceLife.note && <p className="mt-0.5 text-sm text-ink-muted">{guide.serviceLife.note}</p>}
            </div>
          )}
        </div>

        {guide.selectionNotes.length > 0 && (
          <div className="mt-5 border-t border-rule pt-4">
            <p className="eyebrow mb-2">Selection notes</p>
            <ul className="space-y-1.5 text-sm leading-relaxed">
              {guide.selectionNotes.map((n) => (
                <li key={n} className="flex gap-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                  {n}
                </li>
              ))}
            </ul>
          </div>
        )}

        {disclaimer && (
          <p className="mt-5 flex gap-2 border-t border-rule pt-4 text-xs leading-relaxed text-ink-muted">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {disclaimer}
          </p>
        )}
      </div>
    </section>
  );
}
