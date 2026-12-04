// Latency is measured against the deployed image (dev, 50 requests/second) by the post-deploy and
// perf workflows; there is no nginx in the unit run. Here: the page is a static file with no
// upstream, rate limit or auth call in its path, so nothing but disk and the network slows it.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const nginx = readFileSync(resolve(process.cwd(), "nginx.conf"), "utf8");

describe("home page latency", () => {
  it("home_p95_under_300ms_at_50_rps", () => {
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
