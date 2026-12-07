import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Date local -> "YYYY-MM-DD" (mesmo formato do <input type="date">, sem passar por UTC). */
export function dateToISO(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Data de hoje (fuso local) em YYYY-MM-DD. */
export function todayISO(): string {
  return dateToISO(new Date());
}

/** "YYYY-MM-DD" -> Date local (meia-noite). */
export function parseISODate(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** "2026-11-11" -> "Nov 11, 2026" (sem passar por UTC, evita o bug do dia anterior). */
export function formatEntryDate(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(parseISODate(isoDate));
}

/** "2026-11-21" -> "Saturday, November 21, 2026". */
export function formatLongDate(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(parseISODate(isoDate));
}

/** (2026, 10) -> "November 2026". `monthIndex` é 0-11, como no Date. */
export function formatMonthTitle(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(
    new Date(year, monthIndex, 1)
  );
}

/** (2026, 10, 21) -> "2026-11-21". `monthIndex` é 0-11, como no Date. */
export function toISODateParts(year: number, monthIndex: number, day: number): string {
  return dateToISO(new Date(year, monthIndex, day));
}
