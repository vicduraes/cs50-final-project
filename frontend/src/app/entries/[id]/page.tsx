"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { EntryForm } from "@/components/entries/EntryForm";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card, CardContent, ConfirmDialog, StarRating } from "@/components/ui";
import { ApiError, describeError } from "@/lib/api";
import { useDeleteEntry, useEntry, useUpdateEntry } from "@/lib/entries-hooks";
import { formatEntryDate } from "@/lib/utils";
import { CATEGORY_FIELDS, CATEGORY_LABELS, EntryInput } from "@/types/entry";

export default function EntryDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { data: entry, isPending, error: loadError, refetch } = useEntry(params.id);
  const updateEntry = useUpdateEntry(params.id);
  const deleteEntry = useDeleteEntry(params.id);

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isPending) {
    return (
      <AppShell size="narrow">
      <div className="px-5 py-6" aria-busy="true">
        <div className="h-4 w-16 animate-pulse rounded bg-paper-subtle" />
        <div className="mt-8 h-7 w-3/4 animate-pulse rounded bg-paper-subtle" />
        <div className="mt-3 h-4 w-1/2 animate-pulse rounded bg-paper-subtle" />
        <div className="mt-6 h-32 animate-pulse rounded-2xl bg-paper-subtle" />
      </div>
      </AppShell>
    );
  }

  if (!entry) {
    // 404 = it does not exist (or belongs to someone else); anything else is a load failure
    const notFound = loadError instanceof ApiError && loadError.status === 404;
    return (
      <AppShell size="narrow">
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-5 text-center">
        <p role="alert" className="font-serif text-xl font-bold text-ink">
          {notFound ? "Entry not found" : "Could not load this entry"}
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          {notFound
            ? "It may have been deleted or the link is wrong."
            : "Check your connection and try again."}
        </p>
        <div className="mt-5 flex gap-2">
          {!notFound && (
            <Button variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          )}
          <Link href="/">
            <Button>Back to journal</Button>
          </Link>
        </div>
      </div>
      </AppShell>
    );
  }

  const fields = CATEGORY_FIELDS[entry.category];

  const handleSave = async (values: EntryInput) => {
    setIsSaving(true);
    setError(null);
    try {
      await updateEntry.mutateAsync(values);
      setIsEditing(false);
    } catch (error) {
      setError(describeError(error, "Could not save your changes. Please try again."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      await deleteEntry.mutateAsync();
      router.replace("/");
    } catch (error) {
      setError(describeError(error, "Could not delete this entry. Please try again."));
      setIsDeleting(false);
      setConfirmingDelete(false);
    }
  };

  return (
    <AppShell size="narrow">
    <div className="px-5 py-6">
      <header className="flex items-center justify-between pb-6">
        <button
          type="button"
          onClick={() => (isEditing ? setIsEditing(false) : router.back())}
          className="text-sm font-medium text-ink-muted"
        >
          ← {isEditing ? "Cancel" : "Back"}
        </button>
        {isEditing ? (
          <h1 className="font-serif text-lg font-bold text-ink">Edit Entry</h1>
        ) : (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
              Edit
            </Button>
            <Button variant="danger" size="sm" onClick={() => setConfirmingDelete(true)}>
              Delete
            </Button>
          </div>
        )}
      </header>

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {error}
        </p>
      )}

      {isEditing ? (
        <EntryForm
          key={entry.id}
          initialValues={{
            category: entry.category,
            title: entry.title,
            creatorOrVenue: entry.creatorOrVenue,
            date: entry.date,
            rating: entry.rating,
            notes: entry.notes,
          }}
          submitLabel="Save changes"
          isSubmitting={isSaving}
          onSubmit={handleSave}
          onCancel={() => setIsEditing(false)}
        />
      ) : (
        <article className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <Badge variant={entry.category}>{CATEGORY_LABELS[entry.category]}</Badge>
            <time dateTime={entry.date} className="text-xs font-medium text-ink-muted">
              {fields.dateLabel} {formatEntryDate(entry.date)}
            </time>
          </div>

          <h1 className="font-serif text-2xl font-bold leading-snug text-ink">{entry.title}</h1>

          {entry.creatorOrVenue && (
            <p className="text-sm font-medium text-ink-muted">
              <span className="text-ink-subtle">{fields.creatorLabel}: </span>
              {entry.creatorOrVenue}
            </p>
          )}

          <div className="flex items-center gap-2">
            <StarRating value={entry.rating} className="text-xl" />
            <span className="text-xs text-ink-subtle">({entry.rating}/5)</span>
          </div>

          <Card className="mt-2">
            <CardContent>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                Journal Notes
              </h2>
              {entry.notes ? (
                <p className="whitespace-pre-line text-sm leading-relaxed text-ink">{entry.notes}</p>
              ) : (
                <p className="text-sm italic text-ink-subtle">No notes yet. Tap Edit to add some.</p>
              )}
            </CardContent>
          </Card>
        </article>
      )}

      <ConfirmDialog
        open={confirmingDelete}
        title="Delete this entry?"
        description={`"${entry.title}" will be removed from your journal. This can't be undone.`}
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmingDelete(false)}
      />
    </div>
    </AppShell>
  );
}
