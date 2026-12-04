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
- `tests/perf/home.load.test.ts`: the NFR-2 test is renamed `home_path_is_static_with_no_upstream_or_rate_limit`, since it only checks nginx.conf. It measures no latency. The p95 at 50 rps (TC-38) is a case of the platform "suite performance" against the deployed page after deploy.
- `e2e/notes.spec.ts`: the test is renamed to the planned TC-47 name, `note_text_absent_from_all_requests_and_other_origins`.

The planned TC names for TASK-3 (TC-2, 3, 4, 5, 9, 10, 11, 12, 14, 18, 21, 23, 25, 27, 30, 46, 49, 50) were all present on the branch except TC-47, which is now renamed in. Unit and e2e results are in TASK-2.md: 110 unit tests passed (lines 98.41%, branches 91.74%) and 14 chromium e2e tests passed. The e2e suite is chromium-only by product-owner decision.

Instrumentation: session_started, note_saved, note_rejected, notes_cleared, notes_load_failed. All are recorded locally only, with no flags and no audit records.