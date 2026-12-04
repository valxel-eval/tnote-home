// @vitest-environment node
// NFR-2 static config check. This is NOT a load test and measures no latency.
// The p95 < 300 ms at 50 requests/second case (TC-38) is run by the platform suite
// "suite performance" against the deployed page after deploy. Here we only check that the
// nginx config keeps `GET /` a static-file path: no upstream and no rate limit on it.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const conf = readFileSync(resolve(process.cwd(), "nginx.conf"), "utf8");

function block(header: RegExp): string {
  const m = header.exec(conf);
  if (!m) throw new Error(`block not found: ${String(header)}`);
  let depth = 0;
  for (let i = conf.indexOf("{", m.index); i < conf.length; i++) {
    if (conf[i] === "{") depth++;
    if (conf[i] === "}" && --depth === 0) return conf.slice(m.index, i + 1);
  }
  throw new Error("unbalanced block");
}

describe("home path config (static; latency is measured by the platform performance suite)", () => {
  it("home_path_is_static_with_no_upstream_or_rate_limit", () => {
    const home = block(/location \/ \{/);
    expect(home).toContain("try_files $uri /index.html");
    expect(home).not.toMatch(/proxy_pass|fastcgi_pass|limit_req\s/);
    const assets = block(/location \/assets\/ \{/);
    expect(assets).not.toMatch(/proxy_pass|limit_req\s/);
  });
});
