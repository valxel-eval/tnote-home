# TNOTE-FEAT-7 TASK-1: Add and list notes (run-4, measured)

I made no new commits this round. The three scope decisions were already on origin/feature/TNOTE-FEAT-7 (c9cff64, a64e30f), and I fast-forwarded to that head. I re-ran the unit suite and the e2e suite there, and both pass.

1. **Browsers.** `playwright.config.ts` has the chromium project only. Firefox and WebKit are removed.
2. **NFR-2 / TC-38.** `tests/perf/home.load.test.ts` is now a static config test, `home_path_is_static_with_no_upstream_or_rate_limit`. It reads `nginx.conf` only and measures no latency. It checks that `location /` and `/assets/` have no proxy_pass or limit_req, and that `/` uses try_files. The p95 < 300 ms at 50 rps case maps to the platform suite 'suite performance', which runs against the deployed page after deploy.
3. **Change notes.** The TASK-1 to TASK-4 notes describe the code as it is. Events go only to the local log `tnote.events.v1` through `record()`, and `track()` is never called (ADR-TNOTE-FEAT-7-2).

Flag: `tnote.tnote-feat-7.add-and-list-notes`. Audit records: none (ADR-TNOTE-FEAT-7-1).

Instrumentation: session_started, note_saved, note_rejected, notes_cleared, notes_load_failed. All are recorded only in the local `tnote.events.v1` log.

The store and instrumentation unit tests have the planned TC names, and `e2e/notes.spec.ts` has the TC-47 name. The app has no token, BFF call or XSRF header. The one refused caller is a non-POST request to `/flag-cohorts`, covered by TC-41.