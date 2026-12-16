"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, PencilLine } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { saveNoteAction } from "../actions";

/** The client's own note on a shortlisted item — saves when the field loses focus. */
export function NoteEditor({ itemId, initial }: { itemId: string; initial: string }) {
  const [note, setNote] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [open, setOpen] = useState(!!initial);
  const [pending, start] = useTransition();
  const dirty = note.trim() !== saved;

  const save = () => {
    if (!dirty) return;
    start(async () => {
      const res = await saveNoteAction({ itemId, note: note.trim() });
      if (!res.ok) return void toast.error(res.error);
      setSaved(res.data.note);
    });
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-accent-ink hover:underline">
        <PencilLine className="size-3.5" aria-hidden /> Add a note
      </button>
    );
  }

  return (
    <div className="mt-1.5">
      <label className="sr-only" htmlFor={`note-${itemId}`}>
        Your note
      </label>
      <textarea
        id={`note-${itemId}`}
        value={note}
        onChange={(e) => setNote(e.target.value.slice(0, 500))}
        onBlur={save}
        rows={2}
        placeholder="e.g. Prefer this in a lighter shade"
        className={cn(
          "w-full resize-none rounded-md border border-rule bg-surface px-2.5 py-1.5 text-xs leading-relaxed placeholder:text-ink-muted/70 focus:border-primary focus:outline-none",
          dirty && "border-accent/60",
        )}
      />
      <p className="mt-0.5 flex h-4 items-center gap-1 text-[0.68rem] text-ink-muted" aria-live="polite">
        {pending ? (
          <>
            <Loader2 className="size-3 animate-spin" /> Saving…
          </>
        ) : dirty ? (
          "Unsaved — tap outside to save"
        ) : saved ? (
          <>
            <Check className="size-3 text-success" /> Saved
          </>
        ) : null}
      </p>
    </div>
  );
}
