"use client";

import { CATEGORY_STYLE } from "@/lib/category-style";
import { cn, formatLongDate, formatMonthTitle, toISODateParts } from "@/lib/utils";
import type { CulturalEntry } from "@/types/entry";

const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface MonthCalendarProps {
  year: number;
  month: number; // 0-11
  entriesByDate: Record<string, CulturalEntry[]>;
  selectedDate: string | null;
  today: string;
  onSelectDate: (isoDate: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onToday: () => void;
}

export function MonthCalendar({
  year,
  month,
  entriesByDate,
  selectedDate,
  today,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
  onToday,
}: MonthCalendarProps) {
  const leadingBlanks = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const monthCount = Object.values(entriesByDate).reduce((sum, list) => sum + list.length, 0);

  return (
    <section aria-label="Monthly calendar" className="rounded-2xl border border-paper-border bg-paper-surface p-4 shadow-card md:p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="font-serif text-xl font-bold text-ink md:text-2xl" aria-live="polite">
            {formatMonthTitle(year, month)}
          </h2>
          <p className="text-xs text-ink-muted">
            {monthCount} {monthCount === 1 ? "entry" : "entries"} this month
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-sm text-ink-muted">
          <button
            type="button"
            onClick={onToday}
            className="rounded-lg border border-paper-border px-2.5 py-1 text-xs font-semibold hover:bg-paper-subtle"
          >
            Today
          </button>
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label="Previous month"
            className="rounded-lg border border-paper-border px-3 py-1 hover:bg-paper-subtle"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            aria-label="Next month"
            className="rounded-lg border border-paper-border px-3 py-1 hover:bg-paper-subtle"
          >
            ›
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-ink-subtle md:gap-2 md:text-xs">
        {WEEK_DAYS.map((d) => (
          <div key={d} className="py-1">
            <span className="md:hidden">{d[0]}</span>
            <span className="hidden md:inline">{d}</span>
          </div>
        ))}
      </div>

      <div className="mt-1.5 grid grid-cols-7 gap-1.5 md:gap-2">
        {cells.map((day, index) => {
          if (day === null) return <div key={`blank-${index}`} aria-hidden />;

          const iso = toISODateParts(year, month, day);
          const dayEntries = entriesByDate[iso] ?? [];
          const hasEntries = dayEntries.length > 0;
          const isSelected = selectedDate === iso;
          const isToday = today === iso;
          const style = hasEntries ? CATEGORY_STYLE[dayEntries[0].category] : null;

          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDate(iso)}
              aria-pressed={isSelected}
              aria-label={`${formatLongDate(iso)}${
                hasEntries ? `, ${dayEntries.length} ${dayEntries.length === 1 ? "entry" : "entries"}` : ""
              }`}
              className={cn(
                "relative flex aspect-square items-center justify-center rounded-full border text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
                hasEntries
                  ? cn(style?.cell, "hover:brightness-95")
                  : "border-transparent text-ink-muted hover:bg-paper-subtle",
                isToday && "ring-2 ring-brand ring-offset-1",
                isSelected && "ring-2 ring-ink ring-offset-2"
              )}
            >
              {hasEntries ? (
                <>
                  <span className="text-lg leading-none md:text-2xl" aria-hidden>
                    {style?.icon}
                  </span>
                  <span className="absolute left-1.5 top-0.5 text-[10px] font-semibold text-ink/60 md:left-2.5 md:top-1.5 md:text-xs">
                    {day}
                  </span>
                  {dayEntries.length > 1 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 text-[10px] font-bold text-white">
                      {dayEntries.length}
                    </span>
                  )}
                </>
              ) : (
                <span className={cn(isToday && "font-bold text-brand")}>{day}</span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
