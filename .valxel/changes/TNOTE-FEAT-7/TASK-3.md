# TNOTE-FEAT-7 TASK-3: Add and list notes (run-4, measured)

Adds the notes page behind flag `tnote.tnote-feat-7.add-and-list-notes`. Flag off renders today's skeleton ("Hello from Tiny Notes"). Flag on renders `<Notes/>`.

- Notes live in the browser's `localStorage` (key `tnote.notes.v1`, newest first) through a new store in `src/notes/store.ts`.
- The page (`src/notes/Notes.tsx`) has a labelled textarea, Save, and Delete all notes. Notes render as text nodes. Empty state is `role=status`. Errors are `role=alert`, linked to the textarea by `aria-describedby`.
- Guards: empty or whitespace-only Save shows "Type a note first". A second Save within 500 ms is ignored. Refused saves and failed deletes keep the data and show a message. Blocked or unreadable storage shows the empty state plus a message. A bad stored value is copied to `tnote.notes.v1.unreadable` on the next save. A `storage` event reloads the list from another tab.
- ESLint now bans `dangerouslySetInnerHTML` via `no-restricted-syntax`.
- Existing `tests/http/home.test.ts` renders now wrap `App` in `OpenFeatureProvider`, because `useFeature` needs one (`main.tsx` already provides it).

Flags used: `tnote.tnote-feat-7.add-and-list-notes`.
Audit records: none (no server records, ADR-TNOTE-FEAT-7-1).
Authorization: no endpoints or tokens; static page only, notes stay in the owner's browser. No network request is made by the notes code.
Instrumentation: session_started, note_saved, note_rejected, notes_cleared, notes_load_failed. They are recorded with `track(name)` (names only, no attributes). The unit tests mock `track` and assert the names.

Tests I ran: `npm test` (vitest unit with coverage) gave 14 files and 89 tests passed, branch coverage 91.03% (floor is 90%). `npm run lint`, `npm run typecheck` and prettier are clean. e2e and the contract project were not run.