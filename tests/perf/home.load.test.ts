// @vitest-environment node
// NFR-2 / TC-38: drives `GET /` at 50 requests/second and asserts the p95 latency is under 300 ms.
// BASE_URL is the deployed page (the post-deploy "dev" job sets it, so the measured server is the
// real nginx image). Without BASE_URL, the page's index.html is served by a local static server so
// the harness itself stays covered in the unit run; that run says nothing about nginx.
import { createServer, type Server } from "node:http";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const RPS = 50;
const SECONDS = 4;
const P95_MS = 300;

function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)] ?? Infinity;
}

describe("home page latency", () => {
  let server: Server | undefined;
  // Vite sets BASE_URL to "/" when it is not a deployed address.
  let base = /^https?:\/\//.test(process.env.BASE_URL ?? "")
    ? (process.env.BASE_URL ?? "").replace(/\/$/, "")
    : "";

  beforeAll(async () => {
    if (base) return;
    const html = readFileSync(resolve(process.cwd(), "index.html"));
    server = createServer((_req, res) => {
      res.writeHead(200, { "content-type": "text/html" });
      res.end(html);
    });
    await new Promise<void>((ok) => server?.listen(0, "127.0.0.1", ok));
    const addr = server.address();
    base = `http://127.0.0.1:${String(typeof addr === "object" && addr ? addr.port : 0)}`;
  });

  afterAll(() => {
    server?.close();
  });

  it("home_p95_under_300ms_at_50_rps", async () => {
    const total = RPS * SECONDS;
    const latencies: number[] = [];
    const failures: number[] = [];
    const inflight: Promise<void>[] = [];
    const t0 = performance.now();
    for (let i = 0; i < total; i++) {
      const due = t0 + (i * 1000) / RPS;
      const wait = due - performance.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      inflight.push(
        (async () => {
          const start = performance.now();
          const res = await fetch(`${base}/`);
          await res.arrayBuffer();
          latencies.push(performance.now() - start);
          if (res.status !== 200) failures.push(res.status);
        })().catch(() => {
          failures.push(0);
        }),
      );
    }
    await Promise.all(inflight);
    expect(failures).toEqual([]);
    expect(latencies).toHaveLength(total);
    expect(p95(latencies)).toBeLessThan(P95_MS);
  }, 60_000);
});
