"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DayDrawer } from "@/components/calendar/DayDrawer";
import { MonthCalendar } from "@/components/calendar/MonthCalendar";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Card, Skeleton } from "@/components/ui";
import { CATEGORY_STYLE } from "@/lib/category-style";
import { useCalendar } from "@/lib/entries-hooks";
import { todayISO, toMonthParam } from "@/lib/utils";
import { CATEGORY_LABELS, ENTRY_CATEGORIES, type EntryCategory } from "@/types/entry";

interface MonthCursor {
  year: number;
  month: number; // 0-11
}

/** Shaped like MonthCalendar's own header and 7-column grid, so the page does not jump. */
function MonthCalendarSkeleton() {
  return (
    <section aria-busy="true" className="rounded-2xl border border-paper-border bg-paper-surface p-4 shadow-card md:p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <Skeleton className="h-6 w-36" />
          <Skeleton className="mt-2 h-3 w-24" />
        </div>
        <div className="flex items-center gap-1.5">
          <Skeleton className="h-7 w-14 rounded-lg" />
          <Skeleton className="h-7 w-8 rounded-lg" />
          <Skeleton className="h-7 w-8 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1.5 md:gap-2">
        {Array.from({ length: 35 }, (_, i) => (
          <Skeleton key={i} className="aspect-square rounded-full" />
        ))}
      </div>
    </section>
  );
}

export default function CalendarPage() {
  // Starts null and is filled in on the client: avoids a hydration mismatch with the build date.
  const [cursor, setCursor] = useState<MonthCursor | null>(null);
  const [today, setToday] = useState("");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  useEffect(() => {
    const now = new Date();
    setCursor({ year: now.getFullYear(), month: now.getMonth() });
    setToday(todayISO());
  }, []);

  // One request per month shown: GET /entries/calendar?month=YYYY-MM
  const month = cursor ? toMonthParam(cursor.year, cursor.month) : "";
  const calendar = useCalendar(month);
  const monthEntries = useMemo(() => calendar.data ?? {}, [calendar.data]);

  const isLoadingMonth = !cursor || calendar.isPending;

  const monthCounts = useMemo(() => {
    const counts = {} as Record<EntryCategory, number>;
    for (const list of Object.values(monthEntries)) {
      for (const e of list) counts[e.category] = (counts[e.category] ?? 0) + 1;
    }
    return counts;
  }, [monthEntries]);

  const shiftMonth = (delta: number) =>
    setCursor((prev) => {
      if (!prev) return prev;
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  const closeDrawer = useCallback(() => setSelectedDate(null), []);

  return (
    <AppShell>
      <header className="border-b border-paper-border px-5 py-6 md:border-0 md:px-8 md:pb-2 md:pt-8">
        <span className="text-xs font-semibold uppercase tracking-wider text-accent">Timeline</span>
        <h1 className="mt-1 font-serif text-2xl font-bold text-ink md:text-3xl">Calendar</h1>
      </header>

      <main className="grid gap-5 px-5 pt-5 md:px-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {calendar.isError ? (
            <Card className="flex flex-col items-center py-10 text-center">
              <p role="alert" className="font-serif text-base font-semibold text-ink">
                Could not load this month
              </p>
              <p className="mt-1 max-w-xs text-xs text-ink-muted">
                Check your connection and try again.
              </p>
              <Button size="sm" variant="outline" className="mt-4" onClick={() => calendar.refetch()}>
                Try again
              </Button>
            </Card>
          ) : !cursor || calendar.isPending ? (
            <MonthCalendarSkeleton />
          ) : (
            <MonthCalendar
              year={cursor.year}
              month={cursor.month}
              entriesByDate={monthEntries}
              selectedDate={selectedDate}
              today={today}
              onSelectDate={setSelectedDate}
              onPrevMonth={() => shiftMonth(-1)}
              onNextMonth={() => shiftMonth(1)}
              onToday={() => {
                const now = new Date();
                setCursor({ year: now.getFullYear(), month: now.getMonth() });
                setToday(todayISO());
              }}
            />
          )}
        </div>

        <Card className="h-fit">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">Legend</h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5 lg:grid-cols-1">
            {ENTRY_CATEGORIES.map((cat) => (
              <li key={cat} className="flex items-center gap-2.5 text-sm text-ink">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full border text-base ${CATEGORY_STYLE[cat].cell}`}
                  aria-hidden
                >
                  {CATEGORY_STYLE[cat].icon}
                </span>
                <span className="flex-1">{CATEGORY_LABELS[cat]}</span>
                {isLoadingMonth ? (
                  <Skeleton className="h-3 w-4" />
                ) : (
                  <span className="text-xs font-semibold text-ink-subtle">{monthCounts[cat] ?? 0}</span>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-ink-subtle">
            Each day shows the type of your first entry. A number badge means more than one. Tap a day to see them.
          </p>
        </Card>
      </main>

      <DayDrawer
        open={selectedDate !== null}
        date={selectedDate}
        entries={selectedDate ? monthEntries[selectedDate] ?? [] : []}
        onClose={closeDrawer}
      />
    </AppShell>
  );
}
