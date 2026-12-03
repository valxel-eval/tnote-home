import { readdirSync } from "node:fs";
import path from "node:path";
import { read } from "../helpers/nginx";

// NFR-3
test("slo_document_defines_targets", () => {
  const slo = read("docs/slo.md");
  expect(slo).toMatch(/99\.5\s*%/);
  expect(slo).toMatch(/p95[^\n]*300\s*ms/i);
  expect(slo).toMatch(/p99[^\n]*1\s*s\b/i);
  expect(slo).toMatch(/7 days/);
});

// NFR-6: coverage floor and traceability
test("coverage_threshold_is_90_percent", () => {
  const cfg = read("vite.config.ts");
  expect(cfg).toMatch(
    /thresholds:\s*\{\s*lines:\s*90,\s*functions:\s*90,\s*branches:\s*90,\s*statements:\s*90\s*\}/,
  );
  expect(cfg).toContain('provider: "v8"');
  expect(read("package.json")).toContain("vitest run --project unit --coverage");
});

test("every_acceptance_criterion_has_a_test", () => {
  const walk = (dir: string): string[] =>
    readdirSync(path.join(import.meta.dirname, "..", dir), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
    );
  const own = walk(".").filter((f) => f.endsWith(".test.ts"));
  const text = own.map((f) => read(path.join("tests", f))).join("\n");
  const ids = [
    ...Array.from({ length: 12 }, (_, i) => `AC-${String(i + 1)}`),
    ...Array.from({ length: 7 }, (_, i) => `NFR-${String(i + 1)}`),
  ];
  const missing = ids.filter((id) => !new RegExp(`\\b${id}\\b`).test(text));
  expect(missing).toEqual([]);
});
