"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEntriesFeed } from "@/lib/entries-hooks";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { formatEntryDate } from "@/lib/utils";
import {
  CATEGORY_LABELS,
  ENTRY_CATEGORIES,
  type EntryCategory,
  type EntryFilters,
  type EntrySort,
} from "@/types/entry";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  StarRating,
} from "@/components/ui";
import { AppShell } from "@/components/layout/AppShell";

export default function HomePage() {
  const { data: session } = useSession();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<EntryCategory | "all">("all");
  const [minRating, setMinRating] = useState(0);
  const [sortBy, setSortBy] = useState<EntrySort>("recent");

  // The API does the filtering. The search box waits for a pause in typing before asking.
  const debouncedSearch = useDebouncedValue(search, 300);
  const filters = useMemo<EntryFilters>(
    () => ({
      category: selectedCategory === "all" ? undefined : selectedCategory,
      q: debouncedSearch.trim() || undefined,
      minRating: minRating > 0 ? minRating : undefined,
      sort: sortBy,
    }),
    [selectedCategory, debouncedSearch, minRating, sortBy]
  );

  const feed = useEntriesFeed(filters);
  const entries = feed.data?.pages.flatMap((page) => page.items) ?? [];
  const total = feed.data?.pages[0]?.total ?? 0;
  const hasActiveFilters = search !== "" || selectedCategory !== "all" || minRating > 0;

  const firstName = session?.user?.name?.split(" ")[0] || "Explorer";

  // Carries the active category filter into the "new entry" form, so creating the first
  // entry of an empty category (e.g. filtering by Movies with none logged yet) starts
  // with that category already selected instead of defaulting back to Movies.
  const newEntryHref =
    selectedCategory === "all" ? "/entries/new" : `/entries/new?category=${selectedCategory}`;

  return (
    <AppShell>
      <header className="sticky top-0 z-10 border-b border-paper-border bg-paper/95 px-5 pb-4 pt-6 backdrop-blur md:px-8">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-muted">
              Hello, {firstName}
            </p>
            <h1 className="font-serif text-2xl font-bold tracking-tight text-ink">
              My Journal
            </h1>
          </div>

          <Link href={newEntryHref}>
            <Button size="sm" variant="primary">
              + New
            </Button>
          </Link>
        </div>

        <div className="mt-3.5 md:max-w-lg">
          <Input
            type="search"
            placeholder="Search by title, creator, venue, or notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search entries"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className="shrink-0"
          >
            <Badge
              variant={selectedCategory === "all" ? "accent" : "default"}
              className="cursor-pointer py-1 px-3"
            >
              All
            </Badge>
          </button>

          {ENTRY_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat;
            return (
              <button
                type="button"
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className="shrink-0"
              >
                <Badge
                  variant={isSelected ? cat : "default"}
                  className={`cursor-pointer py-1 px-3 ${
                    isSelected ? "ring-1 ring-ink/20 font-semibold" : ""
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </Badge>
              </button>
            );
          })}
        </div>

        <div className="mt-2 flex items-center gap-1.5 text-xs text-ink-muted" role="group" aria-label="Minimum rating">
          <span className="mr-1 font-medium">Rating</span>
          {[0, 3, 4, 5].map((value) => (
            <button
              type="button"
              key={value}
              aria-pressed={minRating === value}
              onClick={() => setMinRating(value)}
              className={`rounded-full border px-2.5 py-0.5 font-medium transition ${
                minRating === value
                  ? "border-accent/30 bg-accent-soft text-accent"
                  : "border-paper-border bg-paper-subtle text-ink-muted"
              }`}
            >
              {value === 0 ? "Any" : value === 5 ? "5★" : `${value}★+`}
            </button>
          ))}
        </div>

        <div className="mt-2.5 flex items-center justify-between text-xs text-ink-muted">
          <span aria-live="polite">
            {feed.isPending
              ? "Loading..."
              : `${total} ${total === 1 ? "entry found" : "entries found"}`}
          </span>

          <button
            type="button"
            onClick={() => setSortBy(sortBy === "recent" ? "rating" : "recent")}
            className="font-semibold text-brand hover:underline"
          >
            Sort: {sortBy === "recent" ? "Most recent ↓" : "Top rated ★"}
          </button>
        </div>
      </header>

      <main
        className={`grid grid-cols-1 gap-3.5 px-5 pt-4 transition-opacity md:grid-cols-2 md:px-8 lg:grid-cols-3 ${
          feed.isPlaceholderData ? "opacity-60" : ""
        }`}
        aria-busy={feed.isFetching}
      >
        {feed.isPending ? (
          [1, 2, 3].map((i) => (
            // One pulsing wrapper per card (keeps a single, consistent pulse instead of
            // many small ones) shaped like a real entry card, for a calmer loading state.
            <Card key={i} aria-hidden className="h-full animate-pulse">
              <div className="flex items-center justify-between">
                <div className="h-5 w-16 rounded-full bg-paper-subtle" />
                <div className="h-3 w-14 rounded bg-paper-subtle" />
              </div>
              <div className="mt-2.5 h-5 w-3/4 rounded bg-paper-subtle" />
              <div className="mt-2 h-3 w-1/2 rounded bg-paper-subtle" />
              <div className="mt-4 h-3 w-full rounded bg-paper-subtle" />
              <div className="mt-1.5 h-3 w-5/6 rounded bg-paper-subtle" />
              <div className="mt-4 flex items-center justify-between border-t border-paper-subtle pt-2.5">
                <div className="h-4 w-20 rounded bg-paper-subtle" />
                <div className="h-3 w-10 rounded bg-paper-subtle" />
              </div>
            </Card>
          ))
        ) : feed.isError ? (
          <Card className="mt-4 flex flex-col items-center py-10 text-center md:col-span-2 lg:col-span-3">
            <p role="alert" className="font-serif text-base font-semibold text-ink">
              Could not load your entries
            </p>
            <p className="mt-1 max-w-xs text-xs text-ink-muted">
              Check your connection and try again.
            </p>
            <Button size="sm" variant="outline" className="mt-4" onClick={() => feed.refetch()}>
              Try again
            </Button>
          </Card>
        ) : entries.length === 0 ? (
          <Card className="mt-4 flex flex-col items-center py-10 text-center md:col-span-2 lg:col-span-3">
            <p className="font-serif text-base font-semibold text-ink">
              No entries found
            </p>
            <p className="mt-1 max-w-xs text-xs text-ink-muted">
              Try clearing your search filters or log a new cultural experience in your journal.
            </p>
            <div className="mt-4 flex gap-2">
              {hasActiveFilters && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setSelectedCategory("all");
                    setMinRating(0);
                  }}
                >
                  Clear filters
                </Button>
              )}
              <Link href={newEntryHref}>
                <Button size="sm" variant="primary">
                  Create entry
                </Button>
              </Link>
            </div>
          </Card>
        ) : (
          <>
            {entries.map((entry) => (
              <Link key={entry.id} href={`/entries/${entry.id}`} className="block">
                <Card className="h-full transition hover:border-brand/40 active:scale-[0.99]">
                  <CardHeader className="mb-2">
                    <div className="flex items-center justify-between">
                      <Badge variant={entry.category}>
                        {CATEGORY_LABELS[entry.category]}
                      </Badge>
                      <time
                        dateTime={entry.date}
                        className="text-xs font-medium text-ink-subtle"
                      >
                        {formatEntryDate(entry.date)}
                      </time>
                    </div>

                    <CardTitle className="mt-1.5">{entry.title}</CardTitle>
                    {entry.creatorOrVenue && (
                      <p className="text-xs font-medium text-ink-muted">
                        {entry.creatorOrVenue}
                      </p>
                    )}
                  </CardHeader>

                  <CardContent>
                    <p className="line-clamp-2 text-xs leading-relaxed text-ink-muted">
                      {entry.notes}
                    </p>

                    <div className="mt-3 flex items-center justify-between border-t border-paper-subtle pt-2.5">
                      <StarRating value={entry.rating} className="text-sm" />
                      <span className="text-xs font-semibold text-ink-subtle">
                        {entry.rating}.0 / 5
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}

            {feed.hasNextPage && (
              <div className="flex justify-center pb-6 md:col-span-2 lg:col-span-3">
                <Button
                  variant="outline"
                  onClick={() => feed.fetchNextPage()}
                  disabled={feed.isFetchingNextPage}
                >
                  {feed.isFetchingNextPage ? "Loading..." : "Load more"}
                </Button>
              </div>
            )}
          </>
        )}
      </main>
    </AppShell>
  );
}
