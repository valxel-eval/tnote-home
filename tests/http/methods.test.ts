import { handle, loadConfig } from "../helpers/nginx";

const cfg = loadConfig();

// AC-7
test("post_root_returns_405_with_allow", () => {
  const res = handle(cfg, { method: "POST", url: "/", body: "x" });
  expect(res.status).toBe(405);
  expect(res.headers["allow"]).toBe("GET, HEAD");
});

test("other_methods_on_healthz_return_405", () => {
  for (const method of ["PUT", "DELETE", "POST"]) {
    const res = handle(cfg, { method, url: "/healthz", body: "secret-body" });
    expect(res.status, method).toBe(405);
    expect(res.headers["allow"], method).toBe("GET, HEAD");
    expect(res.body).not.toContain("secret-body");
  }
  // nothing in the configuration writes request bodies anywhere
  expect(cfg.text).not.toMatch(/client_body_in_file_only|dav_methods|proxy_store/);
});
