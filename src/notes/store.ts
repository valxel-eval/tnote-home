/**
 * Notes kept in this browser's localStorage (ADR-TNOTE-FEAT-7-1), key `tnote.notes.v1`:
 * {"v":1,"notes":[{"id","text","createdAt"}]}, newest first. Results are typed, never thrown.
 */
export const NOTES_KEY = "tnote.notes.v1";
export const UNREADABLE_KEY = "tnote.notes.v1.unreadable";

export type Note = { id: string; text: string; createdAt: string };
export type StoreLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type LoadResult = { notes: Note[] } | { error: "storage_unavailable" | "unreadable_data" };
export type AddResult = { notes: Note[] } | { error: "storage_refused" };
export type ClearResult = { ok: true; cleared: number } | { error: "delete_failed" };

function parse(raw: string): Note[] | null {
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null) return null;
    const d = data as { v?: unknown; notes?: unknown };
    if (d.v !== 1 || !Array.isArray(d.notes)) return null;
    const out: Note[] = [];
    for (const n of d.notes as unknown[]) {
      if (typeof n !== "object" || n === null) return null;
      const { id, text, createdAt } = n as Record<string, unknown>;
      if (typeof id !== "string" || typeof text !== "string" || typeof createdAt !== "string") return null;
      out.push({ id, text, createdAt });
    }
    return out;
  } catch {
    return null;
  }
}

export function createNoteStore(storage?: StoreLike) {
  const get = (): StoreLike => storage ?? window.localStorage;

  /** Reads the raw value: `null` when none, throws when storage is unreachable. */
  function read(): { notes: Note[] } | { bad: string } {
    const raw = get().getItem(NOTES_KEY);
    if (raw === null) return { notes: [] };
    const notes = parse(raw);
    return notes ? { notes } : { bad: raw };
  }

  return {
    load(): LoadResult {
      try {
        const r = read();
        return "bad" in r ? { error: "unreadable_data" } : r;
      } catch {
        return { error: "storage_unavailable" };
      }
    },
    /** Re-reads storage, prepends and writes back, so another tab's notes are never overwritten. */
    add(text: string): AddResult {
      try {
        const s = get();
        const r = read();
        let current: Note[] = [];
        if ("bad" in r) s.setItem(UNREADABLE_KEY, r.bad);
        else current = r.notes;
        const note: Note = { id: crypto.randomUUID(), text, createdAt: new Date().toISOString() };
        const notes = [note, ...current];
        s.setItem(NOTES_KEY, JSON.stringify({ v: 1, notes }));
        return { notes };
      } catch {
        return { error: "storage_refused" };
      }
    },
    clear(): ClearResult {
      try {
        const s = get();
        const r = read();
        const cleared = "notes" in r ? r.notes.length : 0;
        s.removeItem(NOTES_KEY);
        if (s.getItem(NOTES_KEY) !== null) return { error: "delete_failed" };
        return { ok: true, cleared };
      } catch {
        return { error: "delete_failed" };
      }
    },
  };
}
