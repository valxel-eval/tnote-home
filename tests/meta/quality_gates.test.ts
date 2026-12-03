import { viteConfig } from "../helpers";

test("coverage_threshold_is_90_percent", () => {
  expect(viteConfig).toMatch(/thresholds: \{ lines: 90, functions: 90, branches: 90, statements: 90 \}/);
});
