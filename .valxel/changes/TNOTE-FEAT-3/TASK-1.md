# TNOTE-FEAT-3 TASK-1: Walking skeleton: Tiny Notes home page

Two CI fixes on feature/TNOTE-FEAT-3, plus the named test cases the template's config can honestly satisfy. The 40-case set is only partly written (see Open).

- `.valxel/` is now in `.prettierignore`, so `format:check` no longer fails on the change note.
- `index.html` keeps the template's Vite entry script and `#root`, so the build emits `dist/assets/index-*.js` again. The "Tiny Notes" h1 and "Hello from Tiny Notes" stay as static markup outside `#root`.
- I did not add `/healthz` to `nginx.conf`, because it already has `location = /healthz` on 8080 and a second one would stop nginx starting.
- Tests live under `tests/`. They read `index.html`, `nginx.conf` and `security-headers.conf` as text. None sends HTTP requests, because there is no Docker or nginx here.
- Flags, audit records and event types used: none (data class general, no records change, no events).

I ran `format`, `format:check`, `lint`, `typecheck`, `npm test` and `npm run build` locally: all pass (18 test files, 71 tests, 97.89% line coverage against the 90% floor). I have not seen CI results for the push.