"use client";

import { useEffect, useState } from "react";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { signOut, useSession } from "next-auth/react";
import { ApiError } from "@/lib/api";

/** 401 = the API JWT is invalid or expired: sign out and go back to the login screen. */
function handleError(error: unknown) {
  if (error instanceof ApiError && error.status === 401) {
    void signOut({ callbackUrl: "/login" });
  }
}

/** NextAuth could not exchange the Google token for an API token, or it has expired. */
function SessionGuard() {
  const { data: session } = useSession();
  const hasError = Boolean(session?.error);

  useEffect(() => {
    if (hasError) void signOut({ callbackUrl: "/login" });
  }, [hasError]);

  return null;
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({ onError: handleError }),
        mutationCache: new MutationCache({ onError: handleError }),
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            // Retrying a 4xx (not found, validation, unauthorized) can never succeed
            retry: (failureCount, error) =>
              !(error instanceof ApiError && error.status >= 400 && error.status < 500) &&
              failureCount < 2,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={client}>
      <SessionGuard />
      {children}
    </QueryClientProvider>
  );
}
