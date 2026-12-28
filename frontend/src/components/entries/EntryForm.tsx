"use client";

import { useState } from "react";
import {
  CATEGORY_FIELDS,
  CATEGORY_LABELS,
  ENTRY_CATEGORIES,
  EntryInput,
  MAX_NOTES_LENGTH,
  MAX_TITLE_LENGTH,
} from "@/types/entry";
import { Badge, Button, Input, StarRating, Textarea } from "@/components/ui";
import { cn, containsAsciiArt, isValidISODate } from "@/lib/utils";

type FieldErrors = Partial<Record<"title" | "date" | "rating" | "notes", string>>;

interface EntryFormProps {
  initialValues: EntryInput;
  submitLabel: string;
  isSubmitting?: boolean;
  onSubmit: (values: EntryInput) => void | Promise<void>;
  onCancel?: () => void;
}

function validate(values: EntryInput): FieldErrors {
  const errors: FieldErrors = {};

  if (!values.title.trim()) errors.title = "Give this entry a title.";
  else if (values.title.length > MAX_TITLE_LENGTH) errors.title = `Max ${MAX_TITLE_LENGTH} characters.`;

  if (!values.date) errors.date = "Pick a date.";
  else if (!isValidISODate(values.date)) errors.date = "Enter a valid date (4-digit year).";

  if (!Number.isInteger(values.rating) || values.rating < 1 || values.rating > 5) {
    errors.rating = "Choose a rating from 1 to 5.";
  }

  if (values.notes.length > MAX_NOTES_LENGTH) errors.notes = `Max ${MAX_NOTES_LENGTH} characters.`;
  else if (containsAsciiArt(values.notes)) errors.notes = "ASCII art isn't allowed in notes.";

  return errors;
}

export function EntryForm({ initialValues, submitLabel, isSubmitting, onSubmit, onCancel }: EntryFormProps) {
  const [values, setValues] = useState<EntryInput>(initialValues);
  const [errors, setErrors] = useState<FieldErrors>({});

  const fields = CATEGORY_FIELDS[values.category];

  const set = <K extends keyof EntryInput>(key: K, value: EntryInput[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (key in errors) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    onSubmit({
      ...values,
      title: values.title.trim(),
      creatorOrVenue: values.creatorOrVenue.trim(),
      notes: values.notes.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5" role="group" aria-label="Category">
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Category</span>
        <div className="flex flex-wrap gap-2">
          {ENTRY_CATEGORIES.map((cat) => {
            const selected = values.category === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={selected}
                onClick={() => set("category", cat)}
                className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              >
                <Badge
                  variant={selected ? cat : "default"}
                  className={cn("cursor-pointer px-3.5 py-1.5 text-sm", selected && "font-semibold ring-2 ring-brand/30")}
                >
                  {CATEGORY_LABELS[cat]}
                </Badge>
              </button>
            );
          })}
        </div>
      </div>

      <Input
        label={fields.titleLabel}
        placeholder={fields.titlePlaceholder}
        value={values.title}
        onChange={(e) => set("title", e.target.value)}
        error={errors.title}
        maxLength={MAX_TITLE_LENGTH + 20}
        autoComplete="off"
      />

      <Input
        label={fields.creatorLabel}
        placeholder={fields.creatorPlaceholder}
        value={values.creatorOrVenue}
        onChange={(e) => set("creatorOrVenue", e.target.value)}
        autoComplete="off"
      />

      <div className="grid grid-cols-1 gap-4 min-[380px]:grid-cols-2">
        <Input
          label={fields.dateLabel}
          type="date"
          value={values.date}
          onChange={(e) => set("date", e.target.value)}
          error={errors.date}
        />
        <StarRating
          label="Rating"
          value={values.rating}
          onChange={(v) => set("rating", v)}
          error={errors.rating}
        />
      </div>

      <Textarea
        label="Notes & reflections"
        rows={5}
        placeholder={fields.notesPlaceholder}
        value={values.notes}
        onChange={(e) => set("notes", e.target.value)}
        error={errors.notes}
        hint={`${values.notes.length}/${MAX_NOTES_LENGTH}`}
      />

      <div className="mt-1 flex flex-col gap-2">
        <Button type="submit" size="lg" className="w-full" isLoading={isSubmitting}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" size="lg" variant="ghost" className="w-full" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
