import { readFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");
const conf = readFileSync("nginx.conf", "utf8");

test("root_body_has_heading_and_greeting", () => {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const h1 = doc.querySelectorAll("h1");
  expect(h1).toHaveLength(1);
  expect(h1[0]?.textContent).toBe("Tiny Notes");
  expect(doc.body.textContent).toContain("Hello from Tiny Notes");
});

test("root_content_needs_no_javascript", () => {
  expect(html).not.toMatch(/<script/i);
  expect(html).toContain("<h1>Tiny Notes</h1>");
  expect(html).toContain("<p>Hello from Tiny Notes</p>");
});

test("healthz_returns_200_ok", () => {
  expect(conf).toMatch(/location = \/healthz \{[^}]*default_type text\/plain;[^}]*return 200 "ok/);
});

test("healthz_has_no_upstream_dependency", () => {
  expect(conf).not.toMatch(/proxy_pass|upstream/);
});
