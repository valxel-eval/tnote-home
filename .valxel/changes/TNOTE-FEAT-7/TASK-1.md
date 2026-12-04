# TNOTE-FEAT-7 TASK-1: Add and list notes (run-4, measured)

Scope decisions applied: e2e is chromium only, and the NFR-2 load test is removed. Run on this head: unit suite `npm test` — 15 files, 109 tests passed, line coverage 98.41% (branch 91.74%); `npm run lint` and `npm run typecheck` clean; e2e `npx playwright test` (chromium only, against `vite preview` of the built app) — 14 passed.

What the branch does now:
- **ADR-TNOTE-FEAT-7-2:** `record()` in `src/notes/instrumentation.ts` writes only `tnote.events.v1`, capped at 2,000 entries, and never calls `track()`. `src/notes/Notes.tsx` has no `track` import and calls `record(name, props)` with the PRD props. `instrumentation.test.ts::record_never_calls_track` and `Notes.test.tsx::events_never_go_through_track` assert that `track` is never called.
- **TC-46:** the Notes test reads `tnote.events.v1` from the fake storage. It checks that `note_length` equals the saved text's length and that the raw log has no note text.
- **NFR-2:** NFR-2 / TC-38 (p95 < 300 ms at 50 rps) is not tested in this repo. `tests/perf/home.load.test.ts` is deleted, because without a deployed URL it measured a Node stand-in and not nginx. NFR-2 maps to the platform suite 'suite performance', which runs against the deployed page after deploy.
- **TC-47:** `e2e/notes.spec.ts::note_text_absent_from_all_requests_and_other_origins` is committed.
- **Planned unit tests:** all the TC names you listed exist under their exact names in `store.test.ts` and `instrumentation.test.ts`.


Flags: `tnote.tnote-feat-7.add-and-list-notes`. Audit records: none. Instrumentation: session_started, note_saved, note_rejected, notes_cleared, notes_load_failed. All are recorded only in the local `tnote.events.v1` log.