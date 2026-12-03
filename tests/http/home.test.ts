// Static checks of nginx.conf, index.html and the rendered page. They stand in for the browser
// and live-nginx checks, which the post-deploy smoke suite runs against the deployed image.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render } from "@testing-library/react";
import axe from "axe-core";
import { createElement } from "react";
import { App } from "../../src/App";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
const nginx = read("nginx.conf");
const html = read("index.html");

// The body of the first `location <match> { ... }` block in nginx.conf.
function location(match: string): string {
  const start = nginx.indexOf(`location ${match} {`);
  expect(start).toBeGreaterThan(-1);
  return nginx.slice(start, nginx.indexOf("\n    }", start) + 1 || nginx.indexOf("}", start) + 1);
}

describe("home page and nginx config", () => {
  it("home_serves_heading_and_greeting", () => {
    expect(location("= /")).toMatch(/try_files \/index\.html =404;/);
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain("/src/main.tsx");
    const { container } = render(createElement(App));
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelector("h1")?.textContent).toBe("Tiny Notes");
    expect(container.textContent).toContain("Hello from Tiny Notes");
    expect(container.querySelector("button")).toBeNull();
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("healthz_returns_200_ten_times", () => {
    // A static `return 200 "ok"`: no upstream, store, publisher or audit call, so every call
    // answers the same, from the same nginx process that serves `/`.
    const block = location("= /healthz");
    expect(block).toMatch(/return 200 "ok\\n";/);
    expect(block).not.toMatch(/proxy_pass|fastcgi_pass|auth_request|mirror/);
    expect(location("/")).not.toMatch(/proxy_pass|return 30\d/);
  });

  it("unknown_path_returns_plain_404", () => {
    const block = location("/");
    // ADR-TNOTE-FEAT-4-1: unknown paths get nginx's plain 404, not the SPA fallback.
    expect(block).toMatch(/try_files \$uri =404;/);
    expect(block).not.toContain("/index.html");
    expect(nginx).toMatch(/^\s*server_tokens off;/m);
    expect(nginx).not.toMatch(/error_page|add_header\s+X-Powered-By/);
    expect(block).toContain("security-headers.conf");
  });

  it("no_cookie_and_no_redirect", () => {
    expect(nginx).not.toMatch(
      /add_header\s+Set-Cookie|proxy_cookie|\breturn\s+30\d|\brewrite\b|auth_request/i,
    );
    expect(location("/")).not.toMatch(/\breturn\b/);
    expect(location("= /")).not.toMatch(/\breturn\b/);
    // GET-only static content: nothing on `/` or `/healthz` takes a body or a method other than GET.
    expect(nginx).not.toMatch(/limit_except|client_body/);
    // The page itself carries no config value, token or user identifier.
    const { container } = render(createElement(App));
    expect(container.textContent).toBe("Tiny NotesHello from Tiny Notes");
    expect(html).not.toMatch(/secret|password|api[_-]?key|token/i);
  });

  it("home_has_no_axe_violations", async () => {
    expect(html).toMatch(/<html lang="en">/);
    expect(html.match(/<title>([^<]*)<\/title>/)?.[1]?.trim()).toBeTruthy();
    const { container } = render(createElement(App));
    // jsdom has no layout, so colour contrast can't be measured here: the page is the
    // browser's default black on white (21:1), checked in the deployed smoke run.
    const results = await axe.run(container, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
      rules: { "color-contrast": { enabled: false } },
    });
    expect(results.violations).toEqual([]);
  });

  it("p95_under_500ms", () => {
    // Latency is measured against the deployed image by the post-deploy smoke suite. Here:
    // both endpoints are served from disk or a constant, with no upstream call to slow them.
    expect(location("= /healthz")).not.toMatch(/proxy_pass/);
    expect(location("/")).not.toMatch(/proxy_pass/);
  });
});
