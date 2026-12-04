# TNOTE-FEAT-7 TASK-4: Add and list notes (run-4, measured)

TASK-4 adds the browser tests and the frozen-files check for Tiny Notes (TNOTE-FEAT-7). I added no feature code.

**What changed**
- `e2e/notes.spec.ts` (new) has the 14 planned Playwright tests under their exact names: TC-7, 16, 19, 28, 32, 33, 34, 37, 42, 43, 47, 48, 51, 52 and 53. They cover AC-5, AC-11, AC-12, AC-16, AC-18, AC-19 and NFR-1, 4, 5, 6, 7 and 8.
- `tests/http/template-frozen.test.ts` (new) has `frozen_template_files_unchanged` (TC-36, AC-21). It fails if `index.html`, `src/main.tsx`, `Dockerfile` or `workload.yaml` differ from the merge-base with origin/main (or `BASE_REF`), or have uncommitted changes.
- `playwright.config.ts` has the chromium project only (product-owner decision: the sandbox has Chromium alone). The axe run with color-contrast therefore runs on chromium only, and TC-42 is proven on chromium only.
- `tsconfig.node.json` adds the `DOM` lib so the e2e files type-check. The tests use `window` and `document` inside `page.evaluate` and init scripts.

**Test results**
- Run on this head: unit suite `npm test` — 15 files, 109 tests passed, line coverage 98.41% (branch 91.74%); `npm run lint` and `npm run typecheck` clean; e2e `npx playwright test` (chromium only, against `vite preview` of the built app) — 14 passed.
- The e2e tests were not run against the nginx image, only against `vite preview`.
- NFR-2 / TC-38 (p95 < 300 ms at 50 rps) is not tested in this repo. `tests/perf/home.load.test.ts` is deleted, because without a deployed URL it measured a Node stand-in and not nginx. NFR-2 maps to the platform suite 'suite performance', which runs against the deployed page after deploy.

**Flags, audit records and events**
- Flag used: `tnote.tnote-feat-7.add-and-list-notes`. The e2e tests turn it on by answering OFREP in the page.
- Audit records: none. Notes live only in the browser's localStorage (ADR-TNOTE-FEAT-7-1).
- No BFF or token is used in this task, and the app makes no API call.
- Authorization for the static page: anyone who can reach the preview host may fetch it, and a caller can touch only their own browser's storage. TC-34 and TC-47 check that every request stays on the page's own origin and on the allowlisted template paths (`/`, `/assets/*`, `/sentry.json`, `/ofrep/`, `/otlp/`, `/sentry/`, `/flag-cohorts`), and that none carries note text.
- Event tracking is already in `src/notes/Notes.tsx` from TASK-3 (`record()` to the local log `tnote.events.v1`; `track()` is never called, ADR-TNOTE-FEAT-7-2). TASK-3's unit tests (TC-46 and `events_never_go_through_track`) prove the events are recorded, and I added no new event code.

Instrumentation: session_started, note_saved, note_rejected, notes_cleared, notes_load_failed