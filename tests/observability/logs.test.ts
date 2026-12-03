import { handle, loadConfig } from "../helpers/nginx";

const cfg = loadConfig();
const TRACE = "0af7651916cd43dd8448eb211c80319c";
const valid = `00-${TRACE}-b7ad6b7169203331-01`;
const logOf = (r: Parameters<typeof handle>[1]): Record<string, unknown> =>
  JSON.parse(handle(cfg, r).log) as Record<string, unknown>;

// AC-9
test("log_carries_callers_trace_id", () => {
  expect(logOf({ url: "/", headers: { traceparent: valid } })["trace_id"]).toBe(TRACE);
});

test("malformed_traceparent_not_logged", () => {
  const bad = [
    `00-${TRACE.slice(1)}-b7ad6b7169203331-01`, // bad length
    `00-${TRACE.toUpperCase()}-B7AD6B7169203331-01`, // uppercase
    `00-${TRACE}-b7ad6b7169203331-01"},"x":{"`, // injected quote
    `00-${TRACE}-b7ad6b7169203331-01\n{"forged":1}`, // injected newline
    `00-${"0".repeat(32)}-b7ad6b7169203331-01`, // all-zero trace id
  ];
  for (const traceparent of bad) {
    const res = handle(cfg, { url: "/", headers: { traceparent } });
    expect(res.log).not.toContain("forged");
    const line = JSON.parse(res.log) as Record<string, unknown>;
    expect(Object.keys(line)).not.toContain("x");
    expect(line["trace_id"]).toMatch(/^[0-9a-f]{32}$/);
    expect(line["trace_id"]).not.toBe(TRACE.toUpperCase());
    expect(res.log).not.toContain("\n");
  }
});

// AC-10
test("missing_traceparent_gets_generated_trace_id", () => {
  expect(logOf({ url: "/" })["trace_id"]).toMatch(/^[0-9a-f]{32}$/);
});

test("generated_trace_ids_are_unique", () => {
  expect(logOf({ url: "/" })["trace_id"]).not.toBe(logOf({ url: "/" })["trace_id"]);
});

// NFR-3
test("one_json_line_per_request_with_required_fields", () => {
  const res = handle(cfg, { url: "/", requestTime: "0.012" });
  expect(res.log).not.toContain("\n");
  const line = JSON.parse(res.log) as Record<string, unknown>;
  expect(Object.keys(line).sort()).toEqual(["duration_ms", "method", "path", "status", "time", "trace_id"]);
  expect(line).toMatchObject({ method: "GET", path: "/", status: 200, duration_ms: 12 });
  expect(typeof line["time"]).toBe("string");
  expect(cfg.text).toMatch(/access_log\s+\S+\s+json;/);
  expect(cfg.text).not.toMatch(/access_log\s+off/);
});

test("error_responses_are_logged", () => {
  expect(logOf({ url: "/nope" })["status"]).toBe(404);
  expect(logOf({ method: "POST", url: "/" })["status"]).toBe(405);
  expect(logOf({ url: "/", requestTime: "1.234" })["duration_ms"]).toBe(1234);
  expect(logOf({ url: "/", requestTime: "0.000" })["duration_ms"]).toBe(0);
});

// NFR-4
test("log_excludes_personal_fields", () => {
  expect(cfg.logFormat).not.toMatch(
    /remote_addr|http_cookie|http_user_agent|http_referer|request_body|\$args|\$request\b|query_string|http_x_forwarded/,
  );
  const res = handle(cfg, {
    url: "/",
    headers: { "User-Agent": "UA-SECRET", Referer: "https://ref.example/x", Cookie: "c=COOKIE-SECRET" },
  });
  expect(res.log).not.toMatch(/UA-SECRET|ref\.example|COOKIE-SECRET/);
});

test("secret_in_request_never_logged", () => {
  const res = handle(cfg, {
    method: "POST",
    url: "/?token=QUERY-SECRET",
    headers: { Cookie: "s=COOKIE-SECRET" },
    body: "BODY-SECRET",
  });
  expect(res.log).not.toMatch(/QUERY-SECRET|COOKIE-SECRET|BODY-SECRET|token/);
  expect((JSON.parse(res.log) as Record<string, unknown>)["path"]).toBe("/");
});
