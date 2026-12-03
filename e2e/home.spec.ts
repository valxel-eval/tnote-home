import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";

const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

test("home_serves_heading_and_greeting", { tag: "@smoke" }, async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "Tiny Notes" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByText("Hello from Tiny Notes")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("healthz_returns_200_ten_times", { tag: "@smoke" }, async ({ request }) => {
  for (let i = 0; i < 10; i++) {
    const res = await request.get("/healthz");
    expect(res.status()).toBe(200);
    expect((await res.text()).trim()).toBe("ok");
  }
  expect((await request.get("/")).status()).toBe(200);
});

test("unknown_path_returns_plain_404", async ({ request }) => {
  const res = await request.get("/no/such/path");
  expect(res.status()).toBe(404);
  const body = await res.text();
  expect(body).not.toMatch(/stack|Error:|\/usr\/|\/etc\/|nginx\/\d/i);
  expect(res.headers()["server"] ?? "").not.toMatch(/\d/);
});

test("no_cookie_and_no_redirect", async ({ request }) => {
  for (const path of ["/", "/healthz"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status()).toBe(200);
    expect(res.headers()["set-cookie"]).toBeUndefined();
  }
  const home = await (await request.get("/")).text();
  expect(home).not.toMatch(/secret|password|api[_-]?key|token/i);
  expect((await request.get("/healthz")).headers()["set-cookie"]).toBeUndefined();
});

test("home_has_no_axe_violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.addScriptTag({ content: axeSource });
  const violations = await page.evaluate(
    `axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } }).then((r) => r.violations)`,
  );
  expect(violations).toEqual([]);
});

test("p95_under_500ms", async ({ request }) => {
  for (const path of ["/", "/healthz"]) {
    const times: number[] = [];
    for (let i = 0; i < 50; i++) {
      const t = Date.now();
      await request.get(path);
      times.push(Date.now() - t);
    }
    times.sort((a, b) => a - b);
    expect(times[Math.floor(times.length * 0.95) - 1]).toBeLessThan(500);
  }
});
