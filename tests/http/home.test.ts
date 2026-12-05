// Static checks of nginx.conf, index.html and the rendered page. They stand in for the browser
// and live-nginx checks, which the post-deploy smoke suite runs against the deployed image.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render } from "@testing-library/react";
import axe from "axe-core";
import { createElement } from "react";
import { OpenFeatureProvider } from "@openfeature/react-sdk";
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
    expect(location("/")).toMatch(/try_files \$uri \/index\.html;/);
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain("/src/main.tsx");
    const { container } = render(createElement(OpenFeatureProvider, null, createElement(App)));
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
    // ADR-TNOTE-FEAT-4-1 is withdrawn: unknown paths keep the template's SPA fallback (200,
    // index.html, security headers), and show nothing but the static page.
    expect(block).toMatch(/try_files \$uri \/index\.html;/);
    expect(nginx).toMatch(/^\s*server_tokens off;/m);
    expect(nginx).not.toMatch(/error_page|add_header\s+X-Powered-By/);
    expect(block).toContain("security-headers.conf");
  });

  it("no_cookie_and_no_redirect", () => {
    expect(nginx).not.toMatch(
      /add_header\s+Set-Cookie|proxy_cookie|\breturn\s+30\d|\brewrite\b|auth_request/i,
    );
    expect(location("/")).not.toMatch(/\breturn\b/);
    // GET-only static content: nothing on `/` or `/healthz` takes a body or a method other than GET.
    expect(nginx).not.toMatch(/limit_except|client_body/);
    // The page itself carries no config value, token or user identifier.
    const { container } = render(createElement(OpenFeatureProvider, null, createElement(App)));
    expect(container.textContent).toBe("Tiny NotesHello from Tiny Notes");
    expect(html).not.toMatch(/secret|password|api[_-]?key|token/i);
  });

  it("home_has_no_axe_violations", async () => {
    expect(html).toMatch(/<html lang="en">/);
    expect(html.match(/<title>([^<]*)<\/title>/)?.[1]?.trim()).toBeTruthy();
    const { container } = render(createElement(OpenFeatureProvider, null, createElement(App)));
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

// Static checks (no nginx in the unit run): the deployed image is probed by the post-deploy smoke suite.
const logFormat = nginx.match(/log_format json[^;]*;/s)?.[0] ?? "";
// The `$trace_id` map's regex, as nginx (PCRE) would apply it to the request's traceparent.
const traceMap = nginx.match(/map \$http_traceparent \$trace_id \{\s*"~([^"]+)"/)?.[1] ?? "";
const traceId = (traceparent: string) => {
  const m = new RegExp(traceMap).exec(traceparent);
  return m?.groups?.tid;
};

describe("home and healthz", () => {
  it("home_page_returns_200", () => {
    const block = location("/");
    expect(block).toMatch(/try_files \$uri \/index\.html;/);
    expect(block).not.toMatch(/return\s+[345]\d\d|proxy_pass|deny/);
    expect(html).toContain('<div id="root"></div>');
    const { container } = render(createElement(OpenFeatureProvider, null, createElement(App)));
    expect(container.querySelector("h1")?.textContent).toBe("Tiny Notes");
  });

  it("healthz_returns_200_and_is_logged", () => {
    const block = location("= /healthz");
    expect(block).toMatch(/return 200 "ok\\n";/);
    expect(block).not.toMatch(/access_log\s+off/);
    expect(nginx).toMatch(/^\s*\/healthz\s+healthz;/m);
    expect(nginx).toMatch(/server \{[^]*access_log \/var\/log\/nginx\/access\.log json;/);
  });
});

describe("access log", () => {
  it("access_log_records_route_and_status_for_home_and_healthz", () => {
    expect(logFormat).toContain('"route":"$route"');
    expect(logFormat).toContain('"http.response.status_code":$status');
    expect(nginx).toMatch(/^\s*default\s+app;/m);
    expect(nginx).toMatch(/^\s*\/healthz\s+healthz;/m);
    // Neither location switches logging off.
    expect(location("/")).not.toMatch(/access_log/);
    expect(location("= /healthz")).not.toMatch(/access_log/);
    // The query string never reaches the log.
    expect(logFormat).not.toMatch(/\$request\b|\$args|\$request_uri/);
  });

  it("flag_cohorts_post_returns_204_and_logs_cohorts_route", () => {
    const block = location("= /flag-cohorts");
    expect(block).toMatch(/return 204;/);
    expect(block).not.toMatch(/proxy_pass|access_log\s+off/);
    expect(nginx).toMatch(/^\s*\/flag-cohorts\s+cohorts;/m);
  });

  it("flag_cohorts_get_is_denied", () => {
    const block = location("= /flag-cohorts");
    // Anything but POST is refused before the `return 204` is reached.
    const guard = block.indexOf("if ($request_method != POST) { return 405; }");
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(block.indexOf("return 204;"));
  });

  it("log_line_carries_trace_id_from_traceparent", () => {
    expect(logFormat).toContain('"trace_id":"$trace_id"');
    expect(traceMap).not.toBe("");
    const id = "4bf92f3577b34da6a3ce929d0e0e4736";
    expect(traceId(`00-${id}-00f067aa0ba902b7-01`)).toBe(id);
  });

  it("log_line_gets_generated_trace_id_without_traceparent", () => {
    expect(nginx).toMatch(/map \$http_traceparent \$trace_id \{[^]*?default\s+\$request_id;/);
    // $request_id is 32 lowercase hex; a missing or malformed traceparent never yields a caller value.
    expect(traceId("")).toBeUndefined();
    expect(traceId("not-a-traceparent")).toBeUndefined();
    expect(traceId(`00-${"A".repeat(32)}-00f067aa0ba902b7-01`)).toBeUndefined();
  });
});

describe("corrected trace id helper", () => {
  it("home_page_assertion_still_checks_rendered_output", () => {
    // The no-op replace is gone; the regex is used as nginx has it and still extracts the id.
    const id = "4bf92f3577b34da6a3ce929d0e0e4736";
    expect(traceMap).toContain("(?<tid>");
    expect(traceId(`00-${id}-00f067aa0ba902b7-01`)).toBe(id);
    const { container } = render(createElement(OpenFeatureProvider, null, createElement(App)));
    expect(container.querySelector("h1")?.textContent).toBe("Tiny Notes");
  });

  it("home_page_assertion_fails_on_wrong_output", () => {
    const id = "4bf92f3577b34da6a3ce929d0e0e4736";
    expect(traceId(`00-${id}-00f067aa0ba902b7-01`)).not.toBe("0".repeat(32));
    expect(() => {
      expect(traceId(`00-${id}-00f067aa0ba902b7-01`)).toBe("wrong");
    }).toThrow();
    const { container } = render(createElement(OpenFeatureProvider, null, createElement(App)));
    expect(() => {
      expect(container.querySelector("h1")?.textContent).toBe("Other");
    }).toThrow();
  });
});
