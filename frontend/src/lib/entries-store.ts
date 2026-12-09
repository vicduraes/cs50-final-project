"use client";

import { useCallback, useEffect, useState } from "react";
import { MOCK_ENTRIES } from "@/mocks/entries";
import type { CulturalEntry, EntryInput } from "@/types/entry";

const STORAGE_KEY = "culturetrack:entries";
const CHANGE_EVENT = "culturetrack:entries-changed";

function readAll(): CulturalEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as CulturalEntry[];
  } catch {
    // JSON inválido ou storage indisponível: cai no seed
  }
  return [...MOCK_ENTRIES];
}

function writeAll(entries: CulturalEntry[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // modo privado/quota: segue só em memória nesta sessão
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : String(Date.now());
}

export async function getEntries(): Promise<CulturalEntry[]> {
  return readAll();
}

export async function getEntry(id: string): Promise<CulturalEntry | null> {
  return readAll().find((e) => e.id === id) ?? null;
}

export async function createEntry(input: EntryInput): Promise<CulturalEntry> {
  const entry: CulturalEntry = { id: newId(), ...input };
  writeAll([entry, ...readAll()]);
  return entry;
}

export async function updateEntry(id: string, input: EntryInput): Promise<CulturalEntry | null> {
  const all = readAll();
  const index = all.findIndex((e) => e.id === id);
  if (index === -1) return null;
  const updated: CulturalEntry = { id, ...input };
  all[index] = updated;
  writeAll(all);
  return updated;
}

export async function deleteEntry(id: string): Promise<boolean> {
  const all = readAll();
  const next = all.filter((e) => e.id !== id);
  if (next.length === all.length) return false;
  writeAll(next);
  return true;
}

/* ------------------------------ hooks ------------------------------ */

/** Lista reativa: re-renderiza quando qualquer tela cria/edita/deleta. */
export function useEntries() {
  const [entries, setEntries] = useState<CulturalEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    setEntries(await getEntries());
    setIsLoading(false);
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener(CHANGE_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(CHANGE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [refresh]);

  return { entries, isLoading };
}

/** Uma entrada por id. `entry === null` com isLoading=false significa "não encontrada". */
export function useEntry(id: string | undefined) {
  const { entries, isLoading } = useEntries();
  const entry = id ? entries.find((e) => e.id === id) ?? null : null;
  return { entry, isLoading };
}

/*
 * Exemplo de troca para a API real (token vem de useSession().data.apiToken):
 *
 * const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
 * export async function createEntry(input: EntryInput, token: string) {
 *   const res = await fetch(`${API_URL}/entries`, {
 *     method: "POST",
 *     headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
 *     body: JSON.stringify(toApi(input)),   // mapeia category -> type, creatorOrVenue -> venue
 *   });
 *   if (!res.ok) throw new Error(`API ${res.status}`);
 *   return fromApi(await res.json());
 * }
 */
