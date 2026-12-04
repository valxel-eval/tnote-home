# TNOTE-FEAT-7 TASK-4: Add and list notes (run-4, measured)

TASK-4 adds the browser tests and the frozen-files check for Tiny Notes (TNOTE-FEAT-7). The pushed commit is df2a112 on feature/TNOTE-FEAT-7. I added no feature code.

**What changed**
- `e2e/notes.spec.ts` (new) has the 14 planned Playwright tests under their exact names: TC-7, 16, 19, 28, 32, 33, 34, 37, 42, 43, 47, 48, 51, 52 and 53. They cover AC-5, AC-11, AC-12, AC-16, AC-18, AC-19 and NFR-1, 4, 5, 6, 7 and 8.
- `tests/http/template-frozen.test.ts` (new) has `frozen_template_files_unchanged` (TC-36, AC-21). It fails if `index.html`, `src/main.tsx`, `Dockerfile` or `workload.yaml` differ from the merge-base with origin/main (or `BASE_REF`), or have uncommitted changes.
- `playwright.config.ts` now has firefox and webkit projects next to chromium.
- `tsconfig.node.json` adds the `DOM` lib so the e2e files type-check. The tests use `window` and `document` inside `page.evaluate` and init scripts.

**Test results**
- Playwright, chromium, against `vite preview` of the built app: 14 passed.
- Unit suite (`npm test`): 107 passed in 16 files, and the coverage thresholds held (90% floor).
- `npm run lint` and `npm run typecheck` are clean. `prettier --check` was clean before the rebase.
- Firefox and webkit were not run. Only chromium exists in this sandbox and browser downloads fail, so TC-42's firefox and webkit parts are unproven.
- The e2e tests were not run against the nginx image, only against `vite preview`.

**Flags, audit records and events**
- Flag used: `tnote.tnote-feat-7.add-and-list-notes`. The e2e tests turn it on by answering OFREP in the page.
- Audit records: none. Notes live only in the browser's localStorage (ADR-TNOTE-FEAT-7-1).
- No BFF or token is used in this task, and the app makes no API call.
- Authorization for the static page: anyone who can reach the preview host may fetch it, and a caller can touch only their own browser's storage. TC-34 and TC-47 check that every request stays on the page's own origin and on the allowlisted template paths (`/`, `/assets/*`, `/sentry.json`, `/ofrep/`, `/otlp/`, `/sentry/`, `/flag-cohorts`), and that none carries note text.
- Event tracking is already in `src/notes/Notes.tsx` from TASK-3 (`track()`, names only, no attributes). TASK-3's unit tests prove the events are recorded, and I added no new event code.

Instrumentation: session_started, note_saved, note_rejected, notes_cleared, notes_load_failed