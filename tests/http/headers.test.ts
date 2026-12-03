import { handle, loadConfig } from "../helpers/nginx";

const cfg = loadConfig();
const requests = [{ url: "/" }, { url: "/healthz" }, { url: "/nope" }, { method: "POST", url: "/" }];

// AC-12
test("no_set_cookie_on_any_response", () => {
  for (const r of requests) {
    const res = handle(cfg, r);
    expect(res.headers["set-cookie"], r.url).toBeUndefined();
    expect(JSON.stringify(res)).not.toMatch(/token|session/i);
  }
  expect(cfg.text).not.toMatch(/add_header\s+Set-Cookie|userid\b|sticky/i);
});

test("request_cookie_does_not_create_cookie", () => {
  for (const r of requests) {
    expect(
      handle(cfg, { ...r, headers: { Cookie: "a=b; session=1" } }).headers["set-cookie"],
    ).toBeUndefined();
  }
});
