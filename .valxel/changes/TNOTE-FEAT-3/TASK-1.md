# TNOTE-FEAT-3 TASK-1: Walking skeleton: Tiny Notes home page

Per the product owner's ruling, tnote-home is now the template plus the smallest change. Everything I had rewritten or deleted is back to what main has: nginx.conf, Dockerfile, docker/30-flags.sh, 31-otel.sh and 32-sentry.sh, package.json, package-lock.json and e2e. nginx-main.conf, docs/slo.md, src/smoke.ts, tests/helpers/nginx.ts and every other test suite are deleted, along with all OTel config.

What differs from main now:
- **index.html:** a static page with `<h1>Tiny Notes</h1>` and `<p>Hello from Tiny Notes</p>`. It has no script, so a client without JavaScript sees both.
- **workload.yaml:** the endpoint visibility is `external` (dev only, ADR-TNOTE-FEAT-3-3).
- **src/errors.test.ts:** the component name is `tnote-home`.
- **tests/http/routes.test.ts:** four vitest tests: `root_body_has_heading_and_greeting`, `root_content_needs_no_javascript`, `healthz_returns_200_ok` and `healthz_has_no_upstream_dependency`.
- **vite.config.ts and tsconfig.app.json:** one line each, so vitest, eslint and tsc pick up `tests/`. Without this the new tests don't run and lint fails.
- **Change note and catalog:** `.valxel/changes/TNOTE-FEAT-3/TASK-1.md` is rewritten to match, and `catalog-info.yaml` is unchanged from the earlier push.

I ran `npm run format`, then `format:check`, `lint`, `typecheck`, `build` and `npm test` locally. All pass: 11 test files, 55 tests, 97.89% line coverage against the 90% floor. The build emits only `dist/index.html`. I pushed to `feature/TNOTE-FEAT-3` and have not seen CI results for this push. The image now builds from the template's own Dockerfile and nginx config, but I couldn't check that locally because there is no Docker or nginx here.

The four routes tests read `index.html` and `nginx.conf` as text. They don't send HTTP requests to a running server.

I did not add the `/healthz` location to nginx.conf. The template's nginx.conf already has `location = /healthz { access_log off; default_type text/plain; return 200 "ok\n"; }`, and a second one would stop nginx from starting.

Flags, audit records and event types used: none. No feature flag and no audit record, because no records change and the data class is general. No events.

## CI fixes (product owner ruling)
- `.valxel/` is in `.prettierignore`, so `format:check` skips change notes.
- `index.html` keeps the template's Vite entry script and `#root`, so the build emits `/assets/*.js`. The "Tiny Notes" heading and greeting stay as static markup outside `#root`.
- No `/healthz` added to nginx.conf: it already has one on 8080.
- Added the named test cases that the template's config can honestly satisfy. They read `index.html`, `nginx.conf` and `security-headers.conf` as text; none sends HTTP requests.
