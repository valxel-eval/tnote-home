import axe from "axe-core";
import { handle, loadConfig } from "../helpers/nginx";

const cfg = loadConfig();
const html = handle(cfg, { url: "/" }).body;
const load = (): Document => new DOMParser().parseFromString(html, "text/html");

// AC-11
test("axe_finds_no_wcag_21_aa_violations", async () => {
  document.documentElement.innerHTML = load().documentElement.innerHTML;
  document.documentElement.setAttribute("lang", "en");
  const results = await axe.run(document, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    // jsdom has no layout, so axe cannot compute contrast here; text_contrast_at_least_4_5_to_1 does.
    rules: { "color-contrast": { enabled: false } },
  });
  expect(results.violations.map((v) => v.id)).toEqual([]);
});

test("page_has_lang_title_single_h1", () => {
  const doc = load();
  expect(doc.documentElement.getAttribute("lang")).toBe("en");
  expect(doc.title.trim()).not.toBe("");
  expect(doc.querySelectorAll("h1")).toHaveLength(1);
});

// NFR-5
const luminance = (rgb: number[]): number => {
  const [r = 0, g = 0, b = 0] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

test("text_contrast_at_least_4_5_to_1", () => {
  // The page sets no colours of its own (no style, no script): it uses the browser's default
  // black text on a white page. Check that, and the ratio of those defaults.
  const doc = load();
  expect(doc.querySelectorAll("style, link[rel=stylesheet]")).toHaveLength(0);
  expect(html).not.toMatch(/\bstyle=|\bcolor\s*:|background/i);
  const ratio = (luminance([255, 255, 255]) + 0.05) / (luminance([0, 0, 0]) + 0.05);
  expect(ratio).toBeGreaterThanOrEqual(4.5);
});

test("no_keyboard_traps_or_interactive_elements", () => {
  const doc = load();
  expect(
    doc.querySelectorAll(
      "a, button, input, select, textarea, iframe, [tabindex], [contenteditable], [onclick]",
    ),
  ).toHaveLength(0);
});
