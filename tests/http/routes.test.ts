import { handle, loadConfig, read } from "../helpers/nginx";

const cfg = loadConfig();

// AC-1
test("root_returns_200_html", () => {
  const res = handle(cfg, { url: "/" });
  expect(res.status).toBe(200);
  expect(res.headers["content-type"]).toBe("text/html; charset=utf-8");
});

test("head_root_returns_200_without_body", () => {
  const res = handle(cfg, { method: "HEAD", url: "/" });
  expect(res.status).toBe(200);
  expect(res.headers["content-type"]).toBe("text/html; charset=utf-8");
  expect(res.body).toBe("");
});

// AC-2
test("root_body_has_heading_and_greeting", () => {
  const doc = new DOMParser().parseFromString(handle(cfg, { url: "/" }).body, "text/html");
  const h1 = doc.querySelectorAll("h1");
  expect(h1).toHaveLength(1);
  expect(h1[0]?.textContent).toBe("Tiny Notes");
  expect(doc.body.textContent).toContain("Hello from Tiny Notes");
});

test("root_content_needs_no_javascript", () => {
  const body = handle(cfg, { url: "/" }).body;
  expect(body).not.toMatch(/<script/i);
  expect(body).toContain("<h1>Tiny Notes</h1>");
  expect(body).toContain("<p>Hello from Tiny Notes</p>");
});

// AC-3
test("healthz_returns_200_ok", () => {
  const res = handle(cfg, { url: "/healthz" });
  expect(res.status).toBe(200);
  expect(res.headers["content-type"]).toMatch(/^text\/plain/);
  expect(res.body.trim()).toBe("ok");
});

// NFR-2
test("healthz_answers_within_one_second", () => {
  const started = performance.now();
  const res = handle(cfg, { url: "/healthz" });
  expect(res.status).toBe(200);
  expect(performance.now() - started).toBeLessThan(1000);
});

test("healthz_has_no_upstream_dependency", () => {
  expect(cfg.text).not.toMatch(/proxy_pass|fastcgi_pass|grpc_pass|\bupstream\b/);
  // healthz is answered by `return`, never by a file or another server.
  const loc = cfg.server.find((n) => n.name === "location" && n.args[1] === "/healthz");
  expect(loc?.children?.some((c) => c.name === "return" && c.args[0] === "200")).toBe(true);
  expect(read("docker/31-otel.sh")).not.toMatch(/proxy_pass/);
});
