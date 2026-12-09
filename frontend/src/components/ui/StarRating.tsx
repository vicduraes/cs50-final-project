"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface StarRatingProps {
  value: number;
  onChange?: (value: number) => void; 
  label?: string;
  error?: string;
  className?: string;
}

const STARS = [1, 2, 3, 4, 5];

export function StarRating({ value, onChange, label, error, className }: StarRatingProps) {
  const labelId = React.useId();
  const interactive = Boolean(onChange);

  if (!interactive) {
    return (
      <div
        className={cn("flex items-center gap-0.5 text-base", className)}
        role="img"
        aria-label={`Rating: ${value} out of 5 stars`}
      >
        {STARS.map((star) => (
          <span key={star} aria-hidden className={star <= value ? "text-accent" : "text-paper-border"}>
            ★
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <span id={labelId} className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          {label}
        </span>
      )}
      <div
        role="radiogroup"
        aria-labelledby={label ? labelId : undefined}
        className={cn(
          "flex h-11 items-center justify-between rounded-xl border bg-paper-surface px-2",
          error ? "border-red-500" : "border-paper-border"
        )}
      >
        {STARS.map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} ${star === 1 ? "star" : "stars"}`}
            onClick={() => onChange?.(value === star ? 0 : star)}
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-lg text-2xl transition active:scale-90",
              star <= value ? "text-accent" : "text-paper-border hover:text-ink-subtle"
            )}
          >
            ★
          </button>
        ))}
      </div>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
