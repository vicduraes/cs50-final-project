"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DayDrawer } from "@/components/calendar/DayDrawer";
import { MonthCalendar } from "@/components/calendar/MonthCalendar";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui";
import { CATEGORY_STYLE } from "@/lib/category-style";
import { useEntries } from "@/lib/entries-store";
import { todayISO } from "@/lib/utils";
import { CATEGORY_LABELS, CulturalEntry, EntryCategory } from "@/types/entry";

interface MonthCursor {
  year: number;
  month: number; // 0-11
}

export default function CalendarPage() {
  const { entries, isLoading } = useEntries();
  // Começa nulo e é preenchido no cliente: evita divergência de hidratação com a data do build.
  const [cursor, setCursor] = useState<MonthCursor | null>(null);
  const [today, setToday] = useState("");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  useEffect(() => {
    const now = new Date();
    setCursor({ year: now.getFullYear(), month: now.getMonth() });
    setToday(todayISO());
  }, []);

  const entriesByDate = useMemo(() => {
    const map: Record<string, CulturalEntry[]> = {};
    for (const entry of entries) (map[entry.date] ??= []).push(entry);
    return map;
  }, [entries]);

  const monthEntries = useMemo(() => {
    if (!cursor) return {};
    const prefix = `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}-`;
    return Object.fromEntries(Object.entries(entriesByDate).filter(([date]) => date.startsWith(prefix)));
  }, [entriesByDate, cursor]);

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
          {!cursor || isLoading ? (
            <div className="h-96 animate-pulse rounded-2xl bg-paper-subtle" aria-busy="true" />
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
            {(Object.keys(CATEGORY_LABELS) as EntryCategory[]).map((cat) => (
              <li key={cat} className="flex items-center gap-2.5 text-sm text-ink">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full border text-base ${CATEGORY_STYLE[cat].cell}`}
                  aria-hidden
                >
                  {CATEGORY_STYLE[cat].icon}
                </span>
                <span className="flex-1">{CATEGORY_LABELS[cat]}</span>
                <span className="text-xs font-semibold text-ink-subtle">{monthCounts[cat] ?? 0}</span>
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
        entries={selectedDate ? entriesByDate[selectedDate] ?? [] : []}
        onClose={closeDrawer}
      />
    </AppShell>
  );
}
