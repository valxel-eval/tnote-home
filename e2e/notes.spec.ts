import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test, type Page } from "@playwright/test";

const FLAG = "tnote.tnote-feat-7.add-and-list-notes";
const KEY = "tnote.notes.v1";
const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

/**
 * Turn the feature flag on without a Flipt: answer OFREP bulk evaluations from inside the page.
 * (page.route can't be used: the OFREP provider sends fetch(Request, {signal}) and Chromium
 * rejects that once Playwright intercepts it, "Request object that has already been used".)
 */
async function flagOn(page: Page) {
  await page.addInitScript((flag) => {
    const real = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input);
      if (new URL(url, location.href).pathname.startsWith("/ofrep/")) {
        const flags = [{ key: flag, value: true, reason: "STATIC", variant: "on" }];
        return Promise.resolve(
          new Response(JSON.stringify({ flags }), {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
        );
      }
      return real(input, init);
    };
  }, FLAG);
}

async function open(page: Page) {
  await flagOn(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Save" })).toBeVisible();
}

/** Past the 500 ms double-click guard (AC-7), so a second deliberate save isn't ignored. */
const GUARD_MS = 520;

async function save(page: Page, text: string) {
  await page.getByRole("textbox", { name: "Note" }).fill(text);
  await page.waitForTimeout(GUARD_MS);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("textbox", { name: "Note" })).toHaveValue("");
}

const items = (page: Page) => page.getByRole("list", { name: "Saved notes" }).getByRole("listitem");

function seed(page: Page, count: number, length = 10) {
  return page.addInitScript(
    ([key, n, len]) => {
      if (localStorage.getItem(key) !== null) return;
      const notes = Array.from({ length: n }, (_, i) => ({
        id: "id-" + String(n - i),
        text: String(n - i)
          .padStart(4, "0")
          .padEnd(len, "x"),
        createdAt: new Date(2026, 0, 1).toISOString(),
      }));
      localStorage.setItem(key, JSON.stringify({ v: 1, notes }));
    },
    [KEY, count, length] as const,
  );
}

test("world_listed_above_hello", async ({ page }) => {
  await open(page);
  await save(page, "hello");
  await save(page, "world");
  await expect(items(page)).toHaveText(["world", "hello"]);
});

test("notes_survive_reload_in_order", async ({ page }) => {
  await open(page);
  await save(page, "hello");
  await save(page, "world");
  await page.reload();
  await expect(items(page)).toHaveText(["world", "hello"]);
});

test("delete_all_stays_empty_after_reload", async ({ page }) => {
  await open(page);
  await save(page, "hello");
  await page.getByRole("button", { name: "Delete all notes" }).click();
  await expect(items(page)).toHaveCount(0);
  await expect(page.getByRole("status")).toBeVisible();
  await page.reload();
  await expect(items(page)).toHaveCount(0);
  await expect(page.getByRole("status")).toBeVisible();
});

test("page_loads_with_storage_blocked", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
  });
  await flagOn(page);
  const res = await page.goto("/");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Tiny Notes" })).toBeVisible();
  await expect(page.getByRole("status")).toBeVisible();
  await expect(page.getByText(/cannot be stored/)).toBeVisible();
});

test("two_tabs_both_notes_listed_after_reload", async ({ context }) => {
  const a = await context.newPage();
  const b = await context.newPage();
  await open(a);
  await open(b);
  await save(a, "from a");
  await save(b, "from b");
  await a.reload();
  await b.reload();
  for (const p of [a, b]) await expect(items(p)).toHaveText(["from b", "from a"]);
});

test("storage_event_refreshes_other_tab", async ({ context }) => {
  const a = await context.newPage();
  const b = await context.newPage();
  await open(a);
  await open(b);
  await save(a, "shared");
  await expect(items(b)).toHaveText(["shared"]);
});

test("note_text_absent_from_all_requests_and_other_origins", async ({ page, baseURL }) => {
  const origin = new URL(baseURL ?? "http://localhost:4173").origin;
  const secret = "zq-secret-note-text";
  const seen: { url: string; body: string }[] = [];
  page.on("request", (r) => seen.push({ url: r.url(), body: r.postData() ?? "" }));
  await open(page);
  await save(page, secret);
  await page.reload();
  await expect(items(page)).toHaveText([secret]);
  await page.getByRole("button", { name: "Delete all notes" }).click();
  const allowed = [
    /^\/$/,
    /^\/assets\//,
    /^\/sentry\.json$/,
    /^\/ofrep\//,
    /^\/otlp\//,
    /^\/sentry\//,
    /^\/flag-cohorts$/,
  ];
  expect(seen.length).toBeGreaterThan(0);
  for (const r of seen) {
    const u = new URL(r.url);
    if (u.protocol === "data:" || u.protocol === "blob:") continue;
    expect(u.origin, r.url).toBe(origin);
    expect(
      allowed.some((re) => re.test(u.pathname)),
      r.url,
    ).toBe(true);
    expect(r.url + r.body).not.toContain(secret);
  }
});

test("save_visible_under_100ms_p95_with_500_notes", async ({ page }) => {
  await seed(page, 500);
  await open(page);
  await expect(items(page)).toHaveCount(500);
  const times: number[] = [];
  for (let i = 0; i < 20; i++) {
    await page.getByRole("textbox", { name: "Note" }).fill("timed " + String(i));
    // Past the 500 ms double-click guard, then time click to the note being in the list.
    await page.waitForTimeout(GUARD_MS);
    const ms = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const list = document.querySelector('ul[aria-label="Saved notes"]');
          const t0 = performance.now();
          const obs = new MutationObserver(() => {
            obs.disconnect();
            resolve(performance.now() - t0);
          });
          if (list) obs.observe(list, { childList: true });
          (document.querySelector('button[type="submit"]') as HTMLButtonElement).click();
        }),
    );
    times.push(ms);
  }
  times.sort((x, y) => x - y);
  const p95 = times[Math.ceil(times.length * 0.95) - 1];
  expect(p95, `timings ${times.join(",")}`).toBeLessThan(100);
});

test("five_hundred_notes_survive_reload_in_order", async ({ page }) => {
  await seed(page, 500, 1000);
  await open(page);
  await expect(items(page)).toHaveCount(500);
  await page.reload();
  await expect(items(page)).toHaveCount(500);
  const texts = await items(page).allTextContents();
  expect(texts[0]).toBe("0500".padEnd(1000, "x"));
  expect(texts[499]).toBe("0001".padEnd(1000, "x"));
  expect(texts.every((t) => t.length === 1000)).toBe(true);
});

test("refused_write_never_shown_as_saved", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = function (k: string) {
      if (k.startsWith("tnote.notes")) throw new DOMException("quota", "QuotaExceededError");
    };
  });
  await open(page);
  await page.getByRole("textbox", { name: "Note" }).fill("will not fit");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert")).toContainText("could not be saved");
  await expect(items(page)).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Note" })).toHaveValue("will not fit");
  await page.reload();
  await expect(items(page)).toHaveCount(0);
});

test("five_xss_payloads_execute_nothing", async ({ page }) => {
  const payloads = [
    "<img src=x onerror=alert(1)>",
    "<script>alert(1)</script>",
    "<svg onload=alert(1)>",
    '<a href="javascript:alert(1)">click</a>',
    '"><iframe srcdoc="<script>alert(1)</script>">',
  ];
  const dialogs: string[] = [];
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  await page.addInitScript(() => {
    window.addEventListener("error", () => ((window as unknown as { __x: number }).__x = 1));
  });
  await open(page);
  for (const p of payloads) await save(page, p);
  await page.reload();
  await expect(items(page)).toHaveText([...payloads].reverse());
  await page.waitForTimeout(300);
  expect(dialogs).toEqual([]);
  const list = page.getByRole("list", { name: "Saved notes" });
  for (const sel of ["img", "script", "svg", "a", "iframe"]) {
    await expect(list.locator(sel)).toHaveCount(0);
  }
});

test("axe_with_color_contrast_has_no_violations", async ({ page }) => {
  await open(page);
  await save(page, "a note");
  // Also scan the error state.
  await page.waitForTimeout(GUARD_MS);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.evaluate(axeSource);
  const violations = await page.evaluate(async () => {
    const axe = (
      window as unknown as { axe: { run: (c: unknown, o: unknown) => Promise<{ violations: unknown[] }> } }
    ).axe;
    const r = await axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
      rules: { "color-contrast": { enabled: true } },
    });
    return r.violations;
  });
  expect(violations).toEqual([]);
});

test("keyboard_only_save_and_delete_all", async ({ page }) => {
  await open(page);
  await page.getByRole("textbox", { name: "Note" }).focus();
  await page.keyboard.type("typed by keyboard");
  await page.keyboard.press("Tab"); // Delete all notes
  await page.keyboard.press("Tab"); // Save
  await expect(page.getByRole("button", { name: "Save" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(items(page)).toHaveText(["typed by keyboard"]);
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Delete all notes" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(items(page)).toHaveCount(0);
  await expect(page.getByRole("status")).toBeVisible();
});

test("phone_width_single_column_44px_targets", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await open(page);
  await save(page, "one");
  await save(page, "two");
  const box = async (l: ReturnType<Page["locator"]>) => {
    const b = await l.boundingBox();
    if (!b) throw new Error("not visible");
    return b;
  };
  for (const name of ["Save", "Delete all notes"]) {
    expect((await box(page.getByRole("button", { name }))).height).toBeGreaterThanOrEqual(44);
  }
  const ta = await box(page.getByRole("textbox", { name: "Note" }));
  const first = await box(items(page).first());
  const second = await box(items(page).nth(1));
  expect(Math.abs(first.x - second.x)).toBeLessThan(1);
  expect(second.y).toBeGreaterThan(first.y);
  expect(Math.abs(first.x - ta.x)).toBeLessThan(1);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});
