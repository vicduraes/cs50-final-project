"use client";

import { useEffect, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, Card, Skeleton } from "@/components/ui";
import { CATEGORY_STYLE } from "@/lib/category-style";
import { useStats } from "@/lib/entries-hooks";
import { todayISO } from "@/lib/utils";
import { CATEGORY_LABELS, ENTRY_CATEGORIES } from "@/types/entry";

function Avatar({ name, image }: { name: string; image?: string | null }) {
  const [failed, setFailed] = useState(false);

  if (image && !failed) {
    return (
      // Plain <img>: Google profile photos do not need an allowed domain in next/image
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image}
        alt={`Photo of ${name}`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-24 w-24 rounded-full border-4 border-paper-surface object-cover shadow-card"
      />
    );
  }

  return (
    <div
      aria-hidden
      className="flex h-24 w-24 items-center justify-center rounded-full bg-brand font-serif text-3xl font-bold text-white shadow-card"
    >
      {name[0]?.toUpperCase() || "C"}
    </div>
  );
}

function StatCard({
  value,
  label,
  tone,
  loading,
}: {
  value: string;
  label: string;
  tone: string;
  loading?: boolean;
}) {
  return (
    <Card className="text-center">
      {loading ? (
        <Skeleton className="mx-auto h-8 w-14" />
      ) : (
        <span className={`font-serif text-3xl font-bold ${tone}`}>{value}</span>
      )}
      <p className="mt-1 text-xs text-ink-muted">{label}</p>
    </Card>
  );
}

export default function ProfilePage() {
  const { data: session } = useSession();
  // `today` is the user's local date; the API uses it for "this month" and the streak.
  // It starts empty and is filled in on the client to avoid a hydration mismatch.
  const [today, setToday] = useState("");
  useEffect(() => setToday(todayISO()), []);
  const { data: stats, isPending: statsPending, isError, refetch } = useStats(today);

  const name = session?.user?.name || "Cultural Explorer";
  const maxCount = Math.max(1, ...ENTRY_CATEGORIES.map((c) => stats?.byCategory[c] ?? 0));

  return (
    <AppShell>
      <div className="grid gap-5 px-5 pt-6 md:px-8 md:pt-8 lg:grid-cols-3">
        <Card className="flex h-fit flex-col items-center py-8 text-center">
          <Avatar name={name} image={session?.user?.image} />
          <h1 className="mt-4 font-serif text-xl font-bold text-ink">{name}</h1>
          {session?.user?.email && <p className="text-xs text-ink-muted">{session.user.email}</p>}
          <Button variant="outline" className="mt-6 w-full" onClick={() => signOut({ callbackUrl: "/login" })}>
            Sign Out
          </Button>
        </Card>

        <div className="flex flex-col gap-5 lg:col-span-2">
          <section aria-label="Stats" className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard
              value={stats ? String(stats.total) : "–"}
              label="Total entries"
              tone="text-brand"
              loading={statsPending}
            />
            <StatCard
              value={
                stats
                  ? stats.averageRating === null
                    ? "—"
                    : `${stats.averageRating.toFixed(1)} ★`
                  : "–"
              }
              label="Average rating"
              tone="text-accent"
              loading={statsPending}
            />
            <StatCard
              value={stats ? String(stats.thisMonth) : "–"}
              label="This month"
              tone="text-brand"
              loading={statsPending}
            />
            <StatCard
              value={stats ? `${stats.streak} 🔥` : "–"}
              label="Day streak"
              tone="text-accent"
              loading={statsPending}
            />
          </section>

          <Card>
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">By category</h2>
            {statsPending ? (
              <ul className="flex flex-col gap-3" aria-hidden>
                {ENTRY_CATEGORIES.map((cat) => (
                  <li key={cat} className="flex items-center gap-3 text-sm">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-2.5 flex-1 rounded-full" />
                    <Skeleton className="h-3 w-6" />
                  </li>
                ))}
              </ul>
            ) : isError ? (
              <div className="flex items-center justify-between gap-3">
                <p role="alert" className="text-sm text-ink-subtle">
                  Could not load your stats.
                </p>
                <Button size="sm" variant="outline" onClick={() => refetch()}>
                  Try again
                </Button>
              </div>
            ) : stats && stats.total === 0 ? (
              <p className="text-sm text-ink-subtle">Log your first entry to see your stats here.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {ENTRY_CATEGORIES.map((cat) => {
                  const count = stats?.byCategory[cat] ?? 0;
                  return (
                    <li key={cat} className="flex items-center gap-3 text-sm">
                      <span className="w-32 shrink-0 text-ink">
                        <span aria-hidden>{CATEGORY_STYLE[cat].icon}</span> {CATEGORY_LABELS[cat]}
                      </span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-paper-subtle">
                        {/* maxCount is the count of the "most logged" category (see above),
                            so that category's bar always reaches 100% and the rest scale
                            relative to it; the transition animates the bar as stats change. */}
                        <div
                          className={`h-full rounded-full transition-[width] duration-500 ease-out ${CATEGORY_STYLE[cat].bar}`}
                          style={{ width: `${(count / maxCount) * 100}%` }}
                        />
                      </div>
                      <span className="w-6 text-right text-xs font-semibold text-ink-muted">{count}</span>
                    </li>
                  );
                })}
              </ul>
            )}
            {stats?.topCategory && (
              <p className="mt-4 text-xs text-ink-subtle">
                Most logged: {CATEGORY_STYLE[stats.topCategory].icon} {CATEGORY_LABELS[stats.topCategory]}
              </p>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
