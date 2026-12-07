"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { EntryForm } from "@/components/entries/EntryForm";
import { AppShell } from "@/components/layout/AppShell";
import { createEntry } from "@/lib/entries-store";
import { todayISO } from "@/lib/utils";
import type { EntryInput } from "@/types/entry";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export default function NewEntryPage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [initialValues, setInitialValues] = useState<EntryInput | null>(null);

  // Calculado no cliente (data de hoje, ou ?date=YYYY-MM-DD vindo do calendário).
  useEffect(() => {
    const fromQuery = new URLSearchParams(window.location.search).get("date");
    setInitialValues({
      category: "movie",
      title: "",
      creatorOrVenue: "",
      date: fromQuery && ISO_DATE.test(fromQuery) ? fromQuery : todayISO(),
      rating: 0, // 0 = ainda não escolhido: a nota é obrigatória
      notes: "",
    });
  }, []);

  const handleSubmit = async (values: EntryInput) => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await createEntry(values);
      router.push("/");
    } catch {
      setSubmitError("Could not save your entry. Please try again.");
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell size="narrow">
      <header className="flex items-center justify-between border-b border-paper-border px-5 py-5 md:border-0 md:pt-8">
        <button type="button" onClick={() => router.back()} className="text-sm font-medium text-ink-muted">
          ← Back
        </button>
        <h1 className="font-serif text-lg font-bold text-ink md:text-2xl">New Entry</h1>
        <span className="w-12" aria-hidden />
      </header>

      <main className="px-5 pt-5">
        {submitError && (
          <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {submitError}
          </p>
        )}
        {initialValues ? (
          <EntryForm
            initialValues={initialValues}
            submitLabel="Save to Journal"
            isSubmitting={isSubmitting}
            onSubmit={handleSubmit}
          />
        ) : (
          <div className="h-96 animate-pulse rounded-2xl bg-paper-subtle" aria-busy="true" />
        )}
      </main>
    </AppShell>
  );
}
