# TNOTE-FEAT-7 TASK-3: Add and list notes (run-4, measured)

Fixes the review findings on PR #20 so product events follow ADR-TNOTE-FEAT-7-2. Events now go only to the local log `tnote.events.v1`, and the template's `track()` is never called for them.

- `src/notes/instrumentation.ts`: `record(name, props, storage?)` writes only the capped local log. The `track()` call is removed. I added an `isoWeek()` helper for `iso_year` and `iso_week`.
- `src/notes/Notes.tsx`: the page now calls `record()` with the PRD props instead of `track()`.
- `src/notes/Notes.test.tsx`: TC-46 now reads `tnote.events.v1` from the fake storage and checks the following:
  - `note_length` equals the typed text's length.
  - `note_count`, `iso_year` and `iso_week` are numbers.
  - The raw log does not contain the note text.
- `reason` is asserted for empty, whitespace_only, storage_refused, storage_unavailable and unreadable_data, and `cleared_count` for notes_cleared.
- New tests assert that `track()` is never called, both at page level (`events_never_go_through_track`) and in `record()` (`record_never_calls_track`).
- NFR-2: NFR-2 / TC-38 (p95 < 300 ms at 50 rps) is not tested in this repo. `tests/perf/home.load.test.ts` is deleted, because without a deployed URL it measured a Node stand-in and not nginx. NFR-2 maps to the platform suite 'suite performance', which runs against the deployed page after deploy.
- `e2e/notes.spec.ts`: the test is renamed to the planned TC-47 name, `note_text_absent_from_all_requests_and_other_origins`.

The planned TC names for TASK-3 (TC-2, 3, 4, 5, 9, 10, 11, 12, 14, 18, 21, 23, 25, 27, 30, 46, 49, 50) were all present on the branch except TC-47, which is now renamed in. Run on this head: unit suite `npm test` — 15 files, 109 tests passed, line coverage 98.41% (branch 91.74%); `npm run lint` and `npm run typecheck` clean; e2e `npx playwright test` (chromium only, against `vite preview` of the built app) — 14 passed.


Instrumentation: session_started, note_saved, note_rejected, notes_cleared, notes_load_failed. All are recorded locally only, with no flags and no audit records.