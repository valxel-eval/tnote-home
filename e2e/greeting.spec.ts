import { expect, test } from "@playwright/test";

// The deployed page in dev (BASE_URL): a static page and a health check, nothing else.

test("@smoke the home page greets", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Tiny Notes" })).toBeVisible();
  await expect(page.getByText("Hello from Tiny Notes")).toBeVisible();
});

test("the health check answers", async ({ request }) => {
  const res = await request.get("/healthz");
  expect(res.status()).toBe(200);
  expect(await res.text()).toBe("ok");
});

test("every page carries the security headers", async ({ request }) => {
  const res = await request.get("/");
  const headers = res.headers();
  expect(headers["content-security-policy"]).toContain("default-src 'self'");
  expect(headers["strict-transport-security"]).toContain("max-age=");
});
