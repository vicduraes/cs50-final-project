import * as React from "react";
import { BottomNav, TopNav } from "./BottomNav";
import { cn } from "@/lib/utils";

interface AppShellProps {
  children: React.ReactNode;
  size?: "wide" | "narrow";
  className?: string;
}

export function AppShell({ children, size = "wide", className }: AppShellProps) {
  return (
    <div className="min-h-screen">
      <TopNav />
      <div
        className={cn(
          "mx-auto w-full pb-24 md:pb-12",
          size === "wide" ? "max-w-md md:max-w-3xl lg:max-w-6xl" : "max-w-md md:max-w-xl",
          className
        )}
      >
        {children}
      </div>
      <BottomNav />
    </div>
  );
}
