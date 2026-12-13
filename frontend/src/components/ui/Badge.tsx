import * as React from "react";
import { cn } from "@/lib/utils";
import { CATEGORY_STYLE } from "@/lib/category-style";
import type { EntryCategory } from "@/types/entry";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** A category id uses that category's colors (see CATEGORY_STYLE). */
  variant?: "default" | "accent" | EntryCategory;
}

const BASE_VARIANTS = {
  default: "bg-paper-subtle text-ink-muted border-paper-border",
  accent: "bg-accent-soft text-accent border-accent/20",
} as const;

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  const variantClasses =
    variant === "default" || variant === "accent"
      ? BASE_VARIANTS[variant]
      : CATEGORY_STYLE[variant].badge;

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        variantClasses,
        className
      )}
      {...props}
    />
  );
}
