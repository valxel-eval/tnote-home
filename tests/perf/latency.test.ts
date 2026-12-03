import { handle, loadConfig } from "../helpers/nginx";

const cfg = loadConfig();
const pct = (xs: number[], p: number): number =>
  [...xs].sort((a, b) => a - b)[Math.ceil(xs.length * p) - 1] ?? 0;

// NFR-1: against the config interpreter, this guards the per-request work (no upstream, no
// file scans); the dev latency SLO itself is measured from the platform's request metrics.
test("p95_under_300ms_p99_under_1s_over_100_requests", () => {
  for (const url of ["/", "/healthz"]) {
    const times: number[] = [];
    for (let i = 0; i < 100; i++) {
      const t = performance.now();
      expect(handle(cfg, { url }).status).toBe(200);
      times.push(performance.now() - t);
    }
    expect(pct(times, 0.95)).toBeLessThanOrEqual(300);
    expect(pct(times, 0.99)).toBeLessThanOrEqual(1000);
  }
});
