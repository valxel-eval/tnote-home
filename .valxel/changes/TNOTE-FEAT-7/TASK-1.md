# TNOTE-FEAT-7 TASK-1: Add and list notes (run-4, measured)

The review fixes were already on feature/TNOTE-FEAT-7 at 6f8ac46, so I made no new commits. I checked them and re-ran the unit suite, which passed. Push was a no-op because the branch is already up to date. The e2e suite was not run.

What the branch does now:
- **ADR-TNOTE-FEAT-7-2:** `record()` in `src/notes/instrumentation.ts` writes only `tnote.events.v1`, capped at 2,000 entries, and never calls `track()`. `src/notes/Notes.tsx` has no `track` import and calls `record(name, props)` with the PRD props. `instrumentation.test.ts::record_never_calls_track` and `Notes.test.tsx::events_never_go_through_track` assert that `track` is never called.
- **TC-46:** the Notes test reads `tnote.events.v1` from the fake storage. It checks that `note_length` equals the saved text's length and that the raw log has no note text.
- **NFR-2:** `tests/perf/home.load.test.ts` is now a static check named `home_path_is_static_with_no_upstream_or_rate_limit`. Its header says that p95 latency is not measured in this repo and belongs to the platform performance suite against the deployed page in dev.
- **TC-47:** `e2e/notes.spec.ts::note_text_absent_from_all_requests_and_other_origins` is committed.
- **Planned unit tests:** all the TC names you listed exist under their exact names in `store.test.ts` and `instrumentation.test.ts`.

Test run: `npm ci`, then `npx vitest run --coverage`. 17 test files and 111 tests passed. Line coverage is 98.41% (VX-11 needs 90% or more). Branch coverage is 91.74%.

Flags: `tnote.tnote-feat-7.add-and-list-notes`. Audit records: none. Instrumentation: session_started, note_saved, note_rejected, notes_cleared, notes_load_failed. All are recorded only in the local `tnote.events.v1` log.