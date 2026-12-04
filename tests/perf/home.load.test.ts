// NFR-2 (GET / p95 under 300 ms at 50 requests/second) is NOT measured here: there is no nginx in
// the unit run. It is a platform performance-suite case run against the deployed page in dev (the
// post-deploy load test); this repo has no workflow of its own for it. This file only guards the
// static precondition: `/` is a plain file with no upstream, rate limit or auth call in its path.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const nginx = readFileSync(resolve(process.cwd(), "nginx.conf"), "utf8");

describe("home page latency", () => {
  it("home_path_is_static_with_no_upstream_or_rate_limit", () => {
    const start = nginx.indexOf("location / {");
    expect(start).toBeGreaterThan(-1);
    const block = nginx.slice(start, nginx.indexOf("\n    }", start));
    expect(block).toMatch(/try_files \$uri \/index\.html;/);
    expect(block).not.toMatch(/proxy_pass|auth_request|mirror|limit_req|sub_filter/);
    // The throttled zones cover telemetry, errors and flags only, never `/`.
    expect(nginx).not.toMatch(/limit_req\s+zone=\w+;\s*\n\s*try_files/);
    expect(nginx).toMatch(/gzip_static on;/);
  });
});
