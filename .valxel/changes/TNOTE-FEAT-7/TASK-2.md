# TNOTE-FEAT-7 TASK-2: Add and list notes (run-4, measured)

TASK-2: nginx.conf changes for the notes feature, with tests for AC-1, AC-20, NFR-2, NFR-3 and NFR-9. This branch/PR carries the whole feature (TASK-1 to TASK-4), so review and gate it as one merge.

Changes in nginx.conf:
- A `map $http_traceparent $trace_id` takes the caller's W3C trace id, or falls back to `$request_id` (32 hex). The JSON access log now carries `"trace_id"` (NFR-9, log half).
- `/healthz` is now access-logged: `access_log off` is removed (AC-20, NFR-3).
- New `location = /flag-cohorts`. POST returns 204, so the page's minute-by-minute flag and event counts no longer show up as errors on route `app`. Any other method returns 405. The route is logged as `cohorts` (NFR-3).
- `/` and `/assets/` are untouched.

Tests (all 8 planned names exist and pass): TC-1, TC-35, TC-39, TC-40, TC-41, TC-54 and TC-55 are in tests/http/home.test.ts, and TC-38 is in tests/perf/home.load.test.ts: it now sends 200 requests at 50 rps and asserts p95 < 300 ms. The post-deploy dev job runs it with BASE_URL set to the deployed page; locally it hits a stand-in static server. They are static checks of nginx.conf, which is how this repo's existing http tests work. TC-54/55 also run the map's regex in JS. No live nginx was available here, so the deployed image's real log lines and the 50 rps / p95 latency are not measured.

Flags: none used. Audit records: none, since no records are held server-side (ADR-TNOTE-FEAT-7-1).
Instrumentation: session_started, note_saved, note_rejected, notes_cleared, notes_load_failed. All are written only to the local log tnote.events.v1 via record(); track() is never called (ADR-TNOTE-FEAT-7-2), asserted by tests.

Authorization: the endpoints stay static, public and GET-only, and a caller can touch nothing beyond their own browser's storage. The one refused caller is a non-POST request to `/flag-cohorts`, tested by TC-41. No token or X-XSRF-TOKEN is involved in this task.