import * as React from "react";
import { cn } from "@/lib/utils";

/** A pulsing placeholder rectangle, used while real content is still loading. */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div aria-hidden className={cn("animate-pulse rounded-md bg-paper-subtle", className)} {...props} />
  );
}
