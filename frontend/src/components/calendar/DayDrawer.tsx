"use client";

import * as React from "react";
import Link from "next/link";
import { Badge, Button, StarRating } from "@/components/ui";
import { CATEGORY_STYLE } from "@/lib/category-style";
import { formatLongDate } from "@/lib/utils";
import { CATEGORY_LABELS, type CulturalEntry } from "@/types/entry";

interface DayDrawerProps {
  open: boolean;
  date: string | null; // YYYY-MM-DD
  entries: CulturalEntry[];
  onClose: () => void;
}

export function DayDrawer({ open, date, entries, onClose }: DayDrawerProps) {
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const titleId = React.useId();

  React.useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; 
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || !date) return null;

  return (
    <div className="fixed inset-0 z-40 bg-ink/40" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="absolute inset-x-0 bottom-0 flex max-h-[80vh] flex-col rounded-t-3xl bg-paper shadow-card md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[26rem] md:rounded-none md:rounded-l-3xl"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-paper-border md:hidden" aria-hidden />

        <header className="flex items-start justify-between gap-3 px-5 pb-3 pt-4 md:pt-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              {entries.length} {entries.length === 1 ? "entry" : "entries"}
            </p>
            <h2 id={titleId} className="font-serif text-xl font-bold text-ink">
              {formatLongDate(date)}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-2 text-ink-muted hover:bg-paper-subtle"
          >
            ✕
          </button>
        </header>

        <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-5 pb-4">
          {entries.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-paper-border p-6 text-center text-sm text-ink-subtle">
              No cultural activities logged on this day.
            </p>
          ) : (
            entries.map((entry) => (
              <Link
                key={entry.id}
                href={`/entries/${entry.id}`}
                className="flex gap-3 rounded-2xl border border-paper-border bg-paper-surface p-3.5 shadow-card transition hover:border-brand/40"
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-xl ${CATEGORY_STYLE[entry.category].cell}`}
                  aria-hidden
                >
                  {CATEGORY_STYLE[entry.category].icon}
                </span>
                <div className="min-w-0 flex-1">
                  <Badge variant={entry.category}>{CATEGORY_LABELS[entry.category]}</Badge>
                  <p className="mt-1 truncate font-serif text-base font-semibold text-ink">{entry.title}</p>
                  {entry.creatorOrVenue && (
                    <p className="truncate text-xs text-ink-muted">{entry.creatorOrVenue}</p>
                  )}
                  <StarRating value={entry.rating} className="mt-1 text-sm" />
                </div>
              </Link>
            ))
          )}
        </div>

        <footer className="border-t border-paper-border px-5 py-4">
          <Link href={`/entries/new?date=${date}`}>
            <Button className="w-full">+ Add entry for this day</Button>
          </Link>
        </footer>
      </aside>
    </div>
  );
}
