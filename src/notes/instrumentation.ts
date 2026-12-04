/**
 * Product events for Tiny Notes, kept only in a capped local log, `tnote.events.v1`, that the owner
 * reads by hand (ADR-TNOTE-FEAT-7-2). Never sent through the template's track(): nothing leaves
 * the browser. Properties are numbers or a fixed reason: never note text.
 */
import type { StoreLike } from "./store";

export const EVENTS_KEY = "tnote.events.v1";
export const MAX_LOG = 2000;

export type EventName =
  "session_started" | "note_saved" | "note_rejected" | "notes_cleared" | "notes_load_failed";

export type Reason =
  "empty" | "whitespace_only" | "storage_refused" | "storage_unavailable" | "unreadable_data";
export type Props = Record<string, number | Reason>;

export interface LoggedEvent {
  name: EventName;
  at: string;
  props: Props;
}

export function record(name: EventName, props: Props = {}, storage?: StoreLike): void {
  try {
    const s = storage ?? window.localStorage;
    let log: LoggedEvent[] = [];
    try {
      const parsed: unknown = JSON.parse(s.getItem(EVENTS_KEY) ?? "[]");
      if (Array.isArray(parsed)) log = parsed as LoggedEvent[];
    } catch {
      // a damaged log starts over
    }
    log.push({ name, at: new Date().toISOString(), props });
    if (log.length > MAX_LOG) log = log.slice(log.length - MAX_LOG);
    s.setItem(EVENTS_KEY, JSON.stringify(log));
  } catch {
    // storage unavailable or full: the log is best effort
  }
}

/** ISO-8601 week-numbering year and week of a date (UTC). */
export function isoWeek(d: Date): { iso_year: number; iso_week: number } {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(t.getUTCFullYear(), 0, 1);
  return {
    iso_year: t.getUTCFullYear(),
    iso_week: Math.ceil(((t.getTime() - yearStart) / 86400000 + 1) / 7),
  };
}
