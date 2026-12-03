# TNOTE-FEAT-3 TASK-1: Walking skeleton: Tiny Notes home page

tnote-home now serves one static page and a health check, and every other path or method is refused. `npm test` passes: 22 files, 91 tests, 96.91% line coverage against the 90% floor. lint, typecheck, format:check and build also pass, and the build emits only `dist/index.html`. The tests run the repo's nginx config through a small interpreter, so no real nginx or Docker ran in this session. Pushed to `feature/TNOTE-FEAT-3`.

**What changed**

- **Page:** `index.html` is static and has no script or CSS. It has an `<h1>Tiny Notes</h1>`, `<p>Hello from Tiny Notes</p>`, `lang="en"`, a title and a `data:,` favicon.
- **Routes:** `nginx.conf` has exact locations for `/` and `/healthz`.
  - GET and HEAD return 200; `/healthz` returns "ok" as plain text.
  - Any other method returns 405 with `Allow: GET, HEAD`.
  - Any other path returns 404 with the body "Not found".
  - `/../x` and `/%2e%2e/` would get a 400 from real nginx, so `error_page 400 =404` maps them to 404.
  - The config has `server_tokens off`, no cookies, no auth and no upstream, and the security headers are kept.
- **Logs:** one JSON line per request with `time`, `method`, `path` (no query string), `status`, `duration_ms` and `trace_id`. `trace_id` is the caller's id only when `traceparent` is strictly well-formed (lowercase hex, non-zero); otherwise it is nginx's 32-hex `$request_id`. The line has no client address, cookie, user agent, referer or body.
- **OTel (VX-8):** new `nginx-main.conf` loads `ngx_otel_module`. The Dockerfile base is now `nginxinc/nginx-unprivileged:1.31-alpine-otel`. `docker/31-otel.sh` writes `conf.d/otel.conf` with `otel_trace_context propagate` when `OTEL_COLLECTOR_ENDPOINT` is set.
- **Removed:** the flags and Sentry entrypoint scripts, the telemetry rate limits, the gzip config, and the includes for flags, OTLP and Sentry.
- **`workload.yaml`:** the `web` endpoint is `external` (ADR-TNOTE-FEAT-3-3, dev only).
- **SLO:** `docs/slo.md` states 99.5% availability, p95 ≤ 300 ms and p99 ≤ 1 s over 7 days.
- **AC-4:** `src/smoke.ts` (`verifyDevRelease`) checks the dev release image tag equals the merged commit SHA and that `GET /` returns 200.
- **Stale tests:** `src/errors.test.ts` now expects the component name `tnote-home`. The pact consumer in `src/api/client.pact.test.ts` is renamed to `tnote-home`. `e2e/greeting.spec.ts` now checks the new page.

**Tests:** all 40 planned test cases are written under `tests/` with the exact names you gave. `package.json` and `package-lock.json` gain the `axe-core` dev dependency, and the unit project now includes `tests/**` (`vite.config.ts`, `tsconfig.app.json`).

**Flags, audit records and event types:** none. No feature flag, no audit record (no records are changed, data class general) and no events. The "flag off" state is undeploying the release or setting the endpoint back to `project`.
