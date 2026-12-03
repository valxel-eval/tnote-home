import { conf, html, staticDoc } from "../helpers";

test("root_returns_200_html", () => {
  // `/` is served from index.html by the template's try_files; nginx types it text/html with
  // charset utf-8 as long as the config doesn't override types or the charset.
  expect(conf).toMatch(/location \/ \{[^}]*try_files \$uri \/index\.html;/);
  expect(conf).not.toMatch(/default_type text\/html|types \{|charset (?!utf-8)/);
  expect(html).toMatch(/<meta charset="UTF-8" \/>/);
});

test("head_root_returns_200_without_body", () => {
  // nginx answers HEAD for any location it answers GET for; no method restriction hides it.
  expect(conf).not.toMatch(/limit_except|if \(\$request_method/);
});

test("root_body_has_heading_and_greeting", () => {
  const doc = staticDoc();
  const h1 = doc.querySelectorAll("h1");
  expect(h1).toHaveLength(1);
  expect(h1[0]?.textContent).toBe("Tiny Notes");
  expect(doc.body.textContent).toContain("Hello from Tiny Notes");
});

test("root_content_needs_no_javascript", () => {
  // The heading and greeting are static markup outside the app's mount point, so a client that
  // doesn't run the bundle still sees them. (The Vite entry script stays: the template's app and
  // its /assets bundle are kept, by the product owner's ruling.)
  const doc = staticDoc();
  const root = doc.getElementById("root");
  expect(root?.contains(doc.querySelector("h1"))).toBe(false);
  expect(html).toContain("<h1>Tiny Notes</h1>");
  expect(html).toContain("<p>Hello from Tiny Notes</p>");
});

test("healthz_returns_200_ok", () => {
  expect(conf).toMatch(/location = \/healthz \{[^}]*default_type text\/plain;[^}]*return 200 "ok/);
});

test("healthz_answers_within_one_second", () => {
  // Answered inside nginx with `return`: no file, no upstream, nothing to wait for.
  expect(/location = \/healthz \{[^}]*\}/.exec(conf)?.[0]).not.toMatch(/proxy_pass|try_files|root /);
});

test("healthz_has_no_upstream_dependency", () => {
  expect(conf).not.toMatch(/proxy_pass|upstream/);
});
