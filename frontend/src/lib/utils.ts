import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Local Date -> "YYYY-MM-DD" (same format as <input type="date">, never goes through UTC). */
export function dateToISO(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Today's date (local time zone) as YYYY-MM-DD. */
export function todayISO(): string {
  return dateToISO(new Date());
}

/** "YYYY-MM-DD" -> local Date (midnight). */
export function parseISODate(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** "2026-11-11" -> "Nov 11, 2026" (never goes through UTC, which avoids the off-by-one-day bug). */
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

/** (2026, 10) -> "November 2026". `monthIndex` is 0-11, like in Date. */
export function formatMonthTitle(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(
    new Date(year, monthIndex, 1)
  );
}

/** (2026, 10, 21) -> "2026-11-21". `monthIndex` is 0-11, like in Date. */
export function toISODateParts(year: number, monthIndex: number, day: number): string {
  return dateToISO(new Date(year, monthIndex, day));
}

/** (2026, 10) -> "2026-11": the `month` param of GET /entries/calendar. `monthIndex` is 0-11. */
export function toMonthParam(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
}

/**
 * True for a real calendar date written as YYYY-MM-DD, with the year exactly 4 digits
 * ("2026-02-30" and "2026-13-01" are not real dates, and "20266-11-08" is not this shape).
 */
export function isValidISODate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  // An impossible day rolls over (Feb 30 -> Mar 2); a real date comes back unchanged.
  return dateToISO(parseISODate(text)) === text;
}

/**
 * True when `text` has 3 or more CONSECUTIVE lines made only of symbols and punctuation
 * (no letters or digits) — the shape of a hand-drawn ASCII picture. A single separator
 * line ("----") or an occasional emoji does not trigger it; a picture built line by line
 * does.
 */
export function containsAsciiArt(text: string): boolean {
  const isArtLine = (line: string) => {
    const trimmed = line.trim();
    return trimmed.length >= 3 && !/[\p{L}\p{N}]/u.test(trimmed);
  };
  let consecutive = 0;
  for (const line of text.split(/\r?\n/)) {
    consecutive = isArtLine(line) ? consecutive + 1 : 0;
    if (consecutive >= 3) return true;
  }
  return false;
}
