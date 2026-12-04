# TNOTE-FEAT-7 TASK-1: Add and list notes (run-4, measured)

Adds the tests for the notes storage and the local event log, plus `src/notes/instrumentation.ts`, to the notes store that TASK-3 already put on the branch. Pushed to feature/TNOTE-FEAT-7. All 106 unit tests pass, lint and typecheck are clean, and line coverage is 98.4%.

What changed:
- `src/notes/store.ts` is TASK-3's version, unchanged. It already did what AC-5, 6, 11–18 need: a typed `load`/`add`/`clear`, a re-read before every write, the bad value kept in `tnote.notes.v1.unreadable`, and a read-back after `clear`.
- `src/notes/store.test.ts` now holds the 11 TC-named tests, which prove AC-5, 6, 9, 11–18 and NFR-10, with TASK-3's existing store tests kept below them.
- `src/notes/instrumentation.ts` is new. `record(name, props)` calls the template's `track(name)` with the name only, then appends `{name, at, props}` to the local log `tnote.events.v1`. The log is capped at 2,000 entries, oldest dropped, and swallows its own storage errors. Props are numbers or a fixed reason, never note text.
- `src/notes/instrumentation.test.ts` holds TC-44, TC-45 and TC-58, plus a test that `record` counts each of the five events by name through `track()`.

Not done: `Notes.tsx` (TASK-3) calls `track()` directly and does not call `record()`, so nothing in the page writes the local log yet. The per-event attributes (`note_count`, `reason` and so on) reach only that log. `track()` takes the name alone.

Flags: none read by this task. TASK-3 owns `tnote.tnote-feat-7.add-and-list-notes`.
Audit records: none. Notes never leave the browser, as ADR-TNOTE-FEAT-7-1 decided.
Auth: the app holds no token and calls no API. The only server surface is the static page, so there is no caller to refuse.

Instrumentation: session_started, note_saved, note_rejected, notes_cleared, notes_load_failed