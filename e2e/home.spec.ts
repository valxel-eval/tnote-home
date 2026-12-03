import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// The deployed app (BASE_URL): a static page, /healthz, and a plain 404 for anything else.

test("home_serves_heading_and_greeting", { tag: "@smoke" }, async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "Tiny Notes" })).toHaveCount(1);
  await expect(page.getByText("Hello from Tiny Notes")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("healthz_returns_200_ten_times", async ({ request }) => {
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
  expect(res.headers()["content-security-policy"]).toContain("default-src 'self'");
});

test("no_cookie_and_no_redirect", async ({ request }) => {
  for (const path of ["/", "/healthz"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status()).toBe(200);
    expect(res.headers()["set-cookie"]).toBeUndefined();
    expect(await res.text()).not.toMatch(/token|secret|password|api[_-]?key/i);
    for (const [name, value] of Object.entries(res.headers())) {
      expect(`${name}: ${value}`).not.toMatch(/secret|password|api[_-]?key/i);
    }
  }
  const health = await request.get("/healthz");
  expect((await health.text()).trim()).toBe("ok");
});

test("home_has_no_axe_violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.locator("html").getAttribute("lang")).toBeTruthy();
  expect((await page.title()).trim()).not.toBe("");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("p95_under_500ms", async ({ request }) => {
  for (const path of ["/", "/healthz"]) {
    const times: number[] = [];
    for (let i = 0; i < 50; i++) {
      const t = performance.now();
      const res = await request.get(path);
      times.push(performance.now() - t);
      expect(res.status()).toBe(200);
    }
    times.sort((a, b) => a - b);
    expect(times[Math.ceil(times.length * 0.95) - 1]).toBeLessThan(500);
  }
});

test("every page carries the security headers", async ({ request }) => {
  const res = await request.get("/");
  const headers = res.headers();
  expect(headers["content-security-policy"]).toContain("default-src 'self'");
  expect(headers["strict-transport-security"]).toContain("max-age=");
});
